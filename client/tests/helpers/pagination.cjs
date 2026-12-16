const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');
const React = require('react');

const source = ts.transpileModule(readFileSync(join(__dirname, '../../src/components/ui/Pagination.tsx'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React },
}).outputText;

// Render the real controls through the same button recorder as the rest of each page.
module.exports = ({ Button }) => {
    const exports = {};
    const createElement = (type, ...args) => React.createElement(type === 'button' ? Button : type, ...args);
    runInNewContext(source, { exports, require, React: { createElement } });
    return exports;
};
