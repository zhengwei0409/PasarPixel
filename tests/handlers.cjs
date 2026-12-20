// Exercise validation, controllers and services with the same VM fixtures.
// Cache transpilation only. Dependencies and module state belong to each fixture.
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const { createRequire } = require('node:module');
const { runInNewContext } = require('node:vm');
const compiled = new Map();

function loadHandlers(directory, domain, context) {
    const src = join(directory, '../src');
    const ts = createRequire(join(directory, 'test.cjs'))('typescript');
    const modules = new Map();
    function load(path) {
        const file = join(src, path + '.ts');
        if (modules.has(file)) return modules.get(file);
        if (!compiled.has(file)) {
            const compilerOptions = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true };
            compiled.set(file, ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions }).outputText);
        }
        const exports = {};
        runInNewContext(compiled.get(file), { ...context, exports, require(name) {
            if (name === './requireAuth') return load('middleware/requireAuth');
            if (name === 'node:crypto') return require(name);
            if (name.startsWith('../services/') || ['../lib/assetInput', '../lib/files', '../lib/pagination', '../lib/adminAccountGuard'].includes(name)) {
                return load(name.slice(3));
            }
            if (name === '../../../../shared/utils/serviceError') return load('../../../shared/utils/serviceError');
            if (name === '../../../../shared/utils/internalAuth') return load('../../../shared/utils/internalAuth');
            return context.require(name);
        } }, { filename: file });
        modules.set(file, exports);
        return exports;
    }

    if (domain.startsWith('middleware/')) {
        Object.assign(context.exports, load(domain));
        return;
    }
    const controllers = load('controllers/' + domain + '.controller');
    const validation = 'middleware/' + domain + '.validation';
    const validators = existsSync(join(src, validation + '.ts')) ? load(validation) : {};
    const { handleServiceError } = load('middleware/serviceError');
    for (const [name, handler] of Object.entries(controllers)) {
        const validate = validators['validate' + name[0].toUpperCase() + name.slice(1)];
        context.exports[name] = async (req, res) => {
            res.locals = {};
            try {
                const steps = [];
                if (domain === 'auth' && ['listAdminAccounts', 'getAdminAccount', 'updateAccountSuspension'].includes(name)) {
                    steps.push(load('middleware/requireAuth').requireAdmin);
                }
                if (validate) steps.push(validate);
                for (const step of steps) {
                    let passed = false;
                    await step(req, res, () => { passed = true; });
                    if (!passed) return;
                }
                await handler(req, res);
            } catch (error) {
                handleServiceError(error, req, res, () => { throw error; });
            }
        };
    }
}

module.exports = { loadHandlers };
