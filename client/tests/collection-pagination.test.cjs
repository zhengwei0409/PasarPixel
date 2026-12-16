const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');

function load(path, modules) {
    const exports = {};
    const { outputText } = ts.transpileModule(readFileSync(join(__dirname, '../src', path), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    runInNewContext(outputText, { exports, require: name => modules[name] });
    return exports;
}

test('collections page filtered results, clamp after removals and reset for a new search', () => {
    let requested = 1;
    const { useCollectionPage } = load('hooks/useCollectionPage.ts', {
        react: { useState: () => [requested, value => { requested = value; }], useRef: () => ({ current: null }) },
    });
    const items = Array.from({ length: 33 }, (_, i) => i + 1);
    const page = (rows = items) => useCollectionPage(rows, 16);
    assert.equal(page().pageItems.length, 16);
    page().pagination.setPage(3);
    assert.deepEqual(page().pageItems, [33]);
    const smaller = page(items.slice(0, 32));
    assert.equal(smaller.pagination.page, 2);
    assert.equal(smaller.pageItems.at(-1), 32);
    smaller.resetPage();
    const filtered = page(items.filter(id => id % 2 === 1));
    assert.equal(filtered.pagination.total, 17);
    assert.equal(filtered.pageItems[0], 1);
    assert.equal(filtered.pageItems.at(-1), 31);
    assert.equal(page([]).pagination.page, 1);
    assert.deepEqual(page([]).pageItems, []);
});

function notifications(items) {
    const api = { get: async (url, { params: { limit, offset } }) => {
        assert.equal(url, '/notifications');
        return { data: items.slice(offset, offset + limit) };
    } };
    const service = load('services/notificationService.ts', { '../lib/apiClient': { __esModule: true, default: api } });
    const { useNotifications } = load('hooks/useNotifications.ts', {
        '@tanstack/react-query': { useInfiniteQuery: options => options },
        '../services/notificationService': service,
    });
    return useNotifications();
}

test('notification lookahead preserves the next entry and stops exactly at a full final page', async () => {
    const items = Array.from({ length: 40 }, (_, id) => ({ id }));
    const query = notifications(items);
    const first = await query.queryFn({ pageParam: query.initialPageParam });
    assert.equal(first.items.length, 20);
    const second = await query.queryFn({ pageParam: query.getNextPageParam(first) });
    assert.equal(second.items[0].id, 20);
    assert.equal(query.getNextPageParam(second), undefined);
    assert.deepEqual(Array.from(query.select({ pages: [first, second] })), items);
});

test('a notification arriving between requests does not repeat the last visible item', async () => {
    const items = Array.from({ length: 23 }, (_, id) => ({ id }));
    const query = notifications(items);
    const first = await query.queryFn({ pageParam: 0 });
    items.unshift({ id: 24 });
    const second = await query.queryFn({ pageParam: query.getNextPageParam(first) });
    assert.deepEqual(Array.from(query.select({ pages: [first, second] })), items.slice(1));
    assert.equal(query.getNextPageParam(second), undefined);
});
