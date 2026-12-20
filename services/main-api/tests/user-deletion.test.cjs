const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');
const code = ts.transpileModule(readFileSync(join(__dirname, '../src/controllers/user.controller.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const guardCode = ts.transpileModule(readFileSync(join(__dirname, '../src/lib/adminAccountGuard.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
}).outputText;
const sellerCode = ts.transpileModule(readFileSync(join(__dirname, '../src/controllers/sellerApplication.controller.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

function fixture({ missing = false, failAudit = false, roles = ['BUYER'], authStatus } = {}) {
    const calls = [];
    const profile = { assets: [{ id: 20, files: [{ fileUrl: 'file-key' }] }], avatarUrl: 'avatar-key', store: null };
    const tx = new Proxy({}, { get: (_, model) => new Proxy({}, { get: (_, operation) => async (query) => {
        calls.push({ model, operation, query });
        if (model === 'activityLog' && operation === 'create' && failAudit) throw new Error('audit failure');
    } }) });
    const prisma = {
        userProfile: { findUnique: async (query) => { calls.push({ lookup: query }); return missing ? null : profile; } },
        sellerApplication: {
            findUnique: async () => ({ userId: 2, status: 'PENDING' }),
            findFirst: async () => ({ userId: 2 }),
        },
        $transaction: async (callback) => { calls.push({ transaction: true }); await callback(tx); },
    };
    const modules = {
        axios: {
            get: async (url, options) => {
                calls.push({ auth: { url, authorization: options.headers.authorization } });
                if (authStatus) throw { response: { status: authStatus } };
                return { data: { userId: 2, roles } };
            },
            isAxiosError: (error) => Boolean(error.response),
        },
        '../lib/prisma': { prisma },
        '../lib/s3': { extractKeyFromUrl: (url) => url, deleteObject: async (key) => calls.push({ file: key }) },
        '../lib/publisher': { publishUserDeleted: async (event) => calls.push({ published: event }) },
    };
    const exports = {};
    const guard = {};
    runInNewContext(guardCode, {
        exports: guard, process: { env: { AUTH_SERVICE_URL: 'http://auth-service:3001/' } },
        require: (name) => modules[name],
    });
    modules['../lib/adminAccountGuard'] = guard;
    runInNewContext(code, { exports, require: (name) => { assert.ok(name in modules, name); return modules[name]; } });
    const invoke = async (body, { id = '2', adminId = 9, sellerAction } = {}) => {
        const response = { statusCode: 200, status(value) { this.statusCode = value; return this; }, json(value) { this.body = value; return this; }, send() { this.sent = true; } };
        const req = { params: { id: '12', userId: id }, body, user: { userId: adminId }, headers: { authorization: 'Bearer session' } };
        if (sellerAction) {
            const sellerExports = {};
            runInNewContext(sellerCode, { exports: sellerExports, require: (name) => { assert.ok(name in modules, name); return modules[name]; } });
            await sellerExports[sellerAction](req, response);
        } else {
            await exports.deleteUser(req, response);
        }
        return response;
    };
    return { calls, invoke };
}

test('missing, blank and non-string reasons are rejected before any deletion side effect', async () => {
    for (const body of [undefined, {}, { reason: null }, { reason: 12 }, { reason: {} }, { reason: '' }, { reason: ' \n\t ' }]) {
        const view = fixture();
        const response = await view.invoke(body);
        assert.equal(response.statusCode, 400);
        assert.match(response.body.error, /reason is required/);
        assert.equal(view.calls.length, 0);
    }
});

test('self-deletion and invalid user IDs are rejected before any side effect', async () => {
    for (const id of ['9', '0', '-1', '2abc', '2e0', '0x2', '1.5', '9007199254740992']) {
        const view = fixture();
        const response = await view.invoke({ reason: 'Spam or scam activity' }, { id });
        assert.equal(response.statusCode, 400);
        assert.equal(view.calls.length, 0);
    }
});

test('valid preset and custom reasons are recorded against the admin in the deletion transaction', async () => {
    for (const reason of ['  Spam or scam activity  ', 'Duplicate account confirmed by owner']) {
        const view = fixture();
        const response = await view.invoke({ reason });
        assert.equal(response.statusCode, 204);
        const audit = view.calls.find((call) => call.model === 'activityLog' && call.operation === 'create');
        assert.equal(audit.query.data.userId, 9);
        assert.equal(audit.query.data.targetType, 'USER');
        assert.equal(audit.query.data.targetId, 2);
        assert.equal(audit.query.data.action, `DELETE_USER: ${reason.trim()}`);
        assert.ok(view.calls.findIndex((call) => call.transaction) < view.calls.indexOf(audit));
        assert.ok(view.calls.indexOf(audit) < view.calls.findIndex((call) => call.published));
        const removedActivity = view.calls.find((call) => call.model === 'activityLog' && call.operation === 'deleteMany');
        assert.equal(removedActivity.query.where.userId, 2);
        assert.equal(view.calls.find((call) => call.published).published.userId, 2);
    }
});

test('deletion stops before any cleanup for an admin or an account Auth cannot verify', async () => {
    for (const [options, status] of [
        [{ roles: ['ADMIN'] }, 403],
        [{ roles: ['BUYER', 'ADMIN', 'SELLER'] }, 403],
        [{ authStatus: 404 }, 404],
        [{ authStatus: 500 }, 503],
        [{ roles: null }, 503],
    ]) {
        const view = fixture(options);
        const response = await view.invoke({ reason: 'Policy violation' });
        assert.equal(response.statusCode, status);
        assert.deepEqual(view.calls, [{ auth: {
            url: 'http://auth-service:3001/auth/admin/accounts/2',
            authorization: 'Bearer session',
        } }]);
    }
});

test('seller-role changes cannot modify an admin account', async () => {
    for (const sellerAction of ['approveApplication', 'revokeSeller', 'reinstateSeller']) {
        const view = fixture({ roles: ['SELLER', 'ADMIN'] });
        const response = await view.invoke({ adminNote: 'Policy violation' }, { sellerAction });
        assert.equal(response.statusCode, 403);
        assert.equal(view.calls.length, 1);
        assert.match(view.calls[0].auth.url, /\/accounts\/2$/);
    }
});

test('a missing account does not delete files, create audit records or publish an event', async () => {
    const view = fixture({ missing: true });
    const response = await view.invoke({ reason: 'User requested account deletion' });
    assert.equal(response.statusCode, 404);
    assert.equal(view.calls.length, 2);
    assert.ok(view.calls[1].lookup);
});

test('an audit write failure fails the transaction and does not publish a successful deletion', async () => {
    const view = fixture({ failAudit: true });
    await assert.rejects(() => view.invoke({ reason: 'Spam or scam activity' }), /audit failure/);
    assert.equal(view.calls.some((call) => call.published), false);
});

test('the user list includes accounts without profiles and excludes profiles with no account', async () => {
    const exports = {};
    const accounts = [
        { userId: 1, email: 'current@example.com', createdAt: '2026-11-10T00:00:00.000Z', roles: ['ADMIN'], status: 'ACTIVE' },
        { userId: 2, email: 'new@example.com', createdAt: '2026-11-09T00:00:00.000Z', roles: ['BUYER'], status: 'TWO_FACTOR_LOCKED' },
    ];
    const modules = {
        axios: { get: async (url, options) => {
            assert.equal(url, 'http://auth-service:3001/auth/admin/accounts');
            assert.equal(options.headers.authorization, 'Bearer session');
            return { data: accounts };
        } },
        '../lib/prisma': { prisma: { userProfile: { findMany: async () => [
            { userId: 1, name: 'Admin name', avatarUrl: 'avatar' },
            { userId: 3, name: 'Orphan profile', avatarUrl: null },
        ] } } },
        '../lib/s3': {},
        '../lib/publisher': {},
    };
    runInNewContext(code, { exports, process: { env: { AUTH_SERVICE_URL: 'http://auth-service:3001/' } }, require: (name) => modules[name] });
    const response = { set() { return this; }, json(body) { this.body = JSON.parse(JSON.stringify(body)); } };
    await exports.listUsers({ headers: { authorization: 'Bearer session' } }, response);
    assert.deepEqual(response.body, [
        { ...accounts[0], name: 'Admin name', avatarUrl: 'avatar', hasProfile: true },
        { ...accounts[1], name: 'new@example.com', avatarUrl: null, hasProfile: false },
    ]);
});
