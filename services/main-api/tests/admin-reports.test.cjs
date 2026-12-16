const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');

const { outputText } = ts.transpileModule(
    readFileSync(join(__dirname, '../src/controllers/report.controller.ts'), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS } },
);

async function resolve({ id = '42', body, prisma = {}, publishAssetRemoved = async () => assert.fail('Unexpected notification') }) {
    const exports = {};
    runInNewContext(outputText, {
        exports,
        require(name) {
            if (name === '../lib/prisma') return { prisma };
            if (name === '../lib/publisher') return { publishAssetRemoved };
            throw new Error('Unexpected dependency ' + name);
        },
    });
    const res = {
        code: 200,
        status(code) { this.code = code; return this; },
        json(data) { this.data = data; },
    };
    await exports.resolveReport({ params: { id }, body }, res);
    return res;
}

test('report resolution rejects malformed and out-of-range IDs before accessing Prisma', async () => {
    for (const id of ['42oops', '0', '-1', '42.5', '4e2', '2147483648']) {
        assert.equal((await resolve({ id, body: { action: 'dismiss' } })).code, 400, id);
    }
});

test('report resolution validates the action and requires a takedown reason before accessing Prisma', async () => {
    for (const body of [undefined, {}, { action: 'remove' }, { action: 'take_down', reason: '  ' }, { action: 'take_down', reason: 9 }]) {
        assert.equal((await resolve({ body })).code, 400);
    }
});

test('missing and already resolved reports return 404 and 409 without opening a transaction', async () => {
    for (const [report, status] of [[null, 404], [{ status: 'DISMISSED' }, 409]]) {
        const prisma = { report: { findUnique: async () => report } };
        assert.equal((await resolve({ body: { action: 'dismiss' }, prisma })).code, status);
    }
});

test('takedown publishes one event with the trimmed reason after the transaction finishes', async () => {
    const report = { id: 42, assetId: 9, status: 'TAKEN_DOWN' };
    const asset = { id: 9, sellerId: 7, title: 'Listing' };
    const events = [];
    let committed = false;
    const prisma = {
        report: { findUnique: async () => ({ ...report, status: 'PENDING' }) },
        $transaction: async (transaction) => {
            const result = await transaction({
                report: { updateMany: async () => ({ count: 1 }), findUniqueOrThrow: async () => report },
                asset: { update: async () => asset },
            });
            committed = true;
            return result;
        },
    };
    const response = await resolve({
        body: { action: 'take_down', reason: '  Duplicate listing  ' },
        prisma,
        publishAssetRemoved: async (event) => {
            assert.equal(committed, true);
            events.push({ ...event });
        },
    });
    assert.equal(response.data, report);
    assert.deepEqual(events, [{ sellerId: 7, assetId: 9, assetTitle: 'Listing', reason: 'Duplicate listing' }]);
});
