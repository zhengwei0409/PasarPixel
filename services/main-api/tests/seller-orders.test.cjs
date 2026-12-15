const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");

const controller = ts.transpileModule(
    readFileSync(join(__dirname, "../src/controllers/seller.controller.ts"), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } },
).outputText;

async function loadOrders(params = {}, orders = [], total = orders.length) {
    const calls = {};
    const exports = {};
    const order = {
        count: async ({ where }) => { calls.where = where; return total; },
        findMany: async (query) => { calls.query = query; return orders; },
    };
    const prisma = { $transaction: async (callback) => callback({ order }) };
    runInNewContext(controller, { exports, require: () => ({ prisma }) });
    const res = {
        code: 200,
        status(code) { this.code = code; return this; },
        set(key, value) { this[key] = value; return this; },
        json(value) { this.body = value; },
    };
    await exports.getRecentOrders({ user: { userId: 7 }, query: params }, res);
    return JSON.parse(JSON.stringify({ ...calls, ...res }));
}

test("the first page counts seller checkouts and selects only that seller's lines", async () => {
    const { query, where, body } = await loadOrders();
    assert.deepEqual(where, { orderItems: { some: { asset: { sellerId: 7 } } } });
    assert.deepEqual(query.where, where);
    assert.deepEqual(query.select.orderItems.where, where.orderItems.some);
    assert.equal(query.skip, 0);
    assert.equal(query.take, 10);
    assert.deepEqual(query.orderBy, [{ createdAt: "desc" }, { id: "desc" }]);
    assert.deepEqual(query.select.orderItems.orderBy, { id: "desc" });
    assert.deepEqual(body, { items: [], total: 0, page: 1, pageSize: 10 });
    assert.deepEqual(query.select.buyer, { select: { name: true } });
    assert.equal(query.select.orderItems.select.licenseKey, undefined);
    assert.equal(query.select.stripePaymentId, undefined);
    assert.equal(query.select.totalAmount, undefined);
});

test("multiple products in one checkout share a page and preserve seller amounts without payment secrets", async () => {
    const { body } = await loadOrders({}, [{
        id: 2, createdAt: new Date("2026-10-08T10:00:00Z"), currency: "MYR",
        paymentStatus: "PENDING", buyer: { name: "Creator" }, stripePaymentId: "secret", totalAmount: "999.00",
        orderItems: [
            { id: 4, licenseType: "COMMERCIAL", price: "45.50", asset: { title: "Forest Kit" }, licenseKey: "secret-license" },
            { id: 3, licenseType: "PERSONAL", price: "12", asset: { title: "Photo" } },
        ],
    }]);
    assert.equal(body.total, 1);
    const common = { orderId: 2, buyerName: "Creator", currency: "MYR", paymentStatus: "PENDING", createdAt: "2026-10-08T10:00:00.000Z" };
    assert.deepEqual(body.items, [
        { ...common, id: 4, product: "Forest Kit", licenseType: "COMMERCIAL", amount: "45.50" },
        { ...common, id: 3, product: "Photo", licenseType: "PERSONAL", amount: "12" },
    ]);
});

test("buyer and product search combine with status before counting or paging", async () => {
    const { where, query, body } = await loadOrders({ page: "3", status: "REFUNDED", search: "  5%_off " }, [], 28);
    const text = { contains: "5\\%\\_off", mode: "insensitive" };
    const lines = { asset: { sellerId: 7 }, OR: [{ asset: { title: text } }, { order: { buyer: { name: text } } }] };
    assert.deepEqual(where, { paymentStatus: "REFUNDED", orderItems: { some: lines } });
    assert.deepEqual(query.where, where);
    assert.deepEqual(query.select.orderItems.where, lines);
    assert.equal(query.skip, 20);
    assert.equal(body.page, 3);
    assert.equal(body.total, 28);
});

test("order number lookup accepts a number, hash or displayed order label and stays seller-scoped", async () => {
    for (const search of ["53", "#53", "Order #53"]) {
        const { where } = await loadOrders({ search });
        assert.deepEqual(where.orderItems.some.asset, { sellerId: 7 });
        assert.deepEqual(where.orderItems.some.OR.at(-1), { orderId: 53 });
    }
    const { where } = await loadOrders({ search: "999999999999" });
    assert.equal(where.orderItems.some.OR.length, 2);
});

test("requests past the last matching order return the last available page", async () => {
    const { query, body } = await loadOrders({ page: "45" }, [], 128);
    assert.equal(query.skip, 120);
    assert.equal(query.take, 10);
    assert.equal(body.page, 13);
});

test("invalid page and filter inputs never reach the database", async () => {
    for (const params of [{ page: "0" }, { page: "2x" }, { page: "-1" }, { page: ["2"] },
        { status: "UNKNOWN" }, { search: "x".repeat(201) }, { search: ["a", "b"] }]) {
        const result = await loadOrders(params);
        assert.equal(result.code, 400);
        assert.equal(result.query, undefined);
        assert.equal(result.where, undefined);
    }
});
