const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { fixturePassword, startAdminStack } = require('./support/admin-stack.cjs');

let stack, admin, buyer, seller, adminToken, buyerToken, sellerToken;

function request(service, path, { token, method = 'GET', body } = {}) {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    return fetch(service.url + path, { method, headers, body: JSON.stringify(body) });
}

async function login(account) {
    const response = await request(stack.auth, '/auth/login', {
        method: 'POST', body: { email: account.email, password: fixturePassword },
    });
    assert.equal(response.status, 200);
    return response.json();
}

before(async () => {
    stack = await startAdminStack();
    admin = await stack.seedAccount('Integration Admin', 'ADMIN');
    buyer = await stack.seedAccount('Integration Buyer', 'BUYER');
    seller = await stack.seedAccount('Integration Seller', 'SELLER');
    adminToken = (await login(admin)).accessToken;
    buyerToken = (await login(buyer)).accessToken;
    sellerToken = (await login(seller)).accessToken;
});

after(async () => { await stack?.close(); });

test('Admin reads and mutations reject anonymous, Buyer, and Seller requests', async () => {
    const { auth, main } = stack;
    const endpoints = [
        [auth, 'GET', '/auth/admin/accounts'],
        [auth, 'PATCH', '/auth/admin/accounts/' + buyer.id + '/suspension'],
        [main, 'GET', '/users'],
        [main, 'GET', '/admin/assets'],
        [main, 'GET', '/admin/transactions'],
        [main, 'GET', '/assets/pending-review'],
        [main, 'GET', '/seller-applications'],
        [main, 'GET', '/reports'],
        [main, 'GET', '/logs/activity'],
        [main, 'PATCH', '/reports/1/resolve'],
        [main, 'PATCH', '/assets/1/approve'],
        [main, 'PATCH', '/seller-applications/1/approve'],
    ];
    for (const [service, method, path] of endpoints) {
        for (const [token, expected] of [[null, 401], [buyerToken, 403], [sellerToken, 403]]) {
            const response = await request(service, path, { token, method });
            assert.equal(response.status, expected, method + ' ' + path);
        }
    }
    assert.equal((await request(main, '/users', { token: adminToken })).status, 200);
});

async function seedSellerApplication(name) {
    const applicant = await stack.seedAccount(name, 'BUYER');
    const db = stack.main.db;
    await db.userProfile.update({ where: { userId: applicant.id }, data: { email: null } });
    const application = await db.sellerApplication.create({
        data: { userId: applicant.id, storeName: name + ' Shop', reason: 'Sell original work' },
    });
    return { applicant, application };
}

function approveApplication(id) {
    return request(stack.main, '/seller-applications/' + id + '/approve', {
        token: adminToken, method: 'PATCH',
    });
}

test('seller approval uses the Auth email when the marketplace profile has no email', async () => {
    const { applicant, application } = await seedSellerApplication('Seller Applicant');
    const db = stack.main.db;
    assert.equal((await approveApplication(application.id)).status, 200);

    const approved = await db.sellerApplication.findUniqueOrThrow({ where: { id: application.id } });
    assert.equal(approved.status, 'APPROVED');
    assert.ok(approved.reviewedAt);
    const store = await db.store.findUniqueOrThrow({ where: { sellerId: applicant.id } });
    assert.equal(store.storeName, application.storeName);
    const logs = await db.roleChangeLog.findMany({ where: { targetUserId: applicant.id } });
    assert.equal(logs.length, 1);
    assert.equal(logs[0].adminUserId, admin.id);
    assert.equal(logs[0].role, 'SELLER');
    assert.equal(logs[0].action, 'GRANT');
});

test('seller approval with a missing Auth email leaves the application pending and can be retried', async () => {
    const { applicant, application } = await seedSellerApplication('Retry Applicant');
    const db = stack.main.db;
    const authUser = stack.auth.db.user;
    await authUser.update({ where: { id: applicant.id }, data: { email: '' } });
    const response = await approveApplication(application.id);

    const pending = await db.sellerApplication.findUniqueOrThrow({ where: { id: application.id } });
    assert.equal(pending.status, 'PENDING');
    assert.equal(pending.reviewedAt, null);
    assert.equal(await db.store.findUnique({ where: { sellerId: applicant.id } }), null);
    assert.equal(await db.roleChangeLog.count({ where: { targetUserId: applicant.id } }), 0);
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /email/i);

    await authUser.update({ where: { id: applicant.id }, data: { email: applicant.email } });
    const retries = await Promise.all([approveApplication(application.id), approveApplication(application.id)]);
    assert.deepEqual(retries.map(({ status }) => status).sort(), [200, 409]);
    assert.equal(await db.roleChangeLog.count({ where: { targetUserId: applicant.id, action: 'GRANT' } }), 1);
});

async function createReport(userId, assetId) {
    return stack.main.db.report.create({ data: { userId, assetId, reason: 'Duplicate imagery' } });
}

function resolveReport(id, action) {
    return request(stack.main, '/reports/' + id + '/resolve', {
        token: adminToken, method: 'PATCH', body: { action, reason: 'Policy violation' },
    });
}

test('concurrent decisions on the same report commit only one result', async () => {
    const listing = await stack.seedListing(seller.id, 'Single report listing');
    const report = await createReport(buyer.id, listing.id);
    const responses = await Promise.all([resolveReport(report.id, 'dismiss'), resolveReport(report.id, 'take_down')]);
    assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 409]);
    const result = await responses.find(({ status }) => status === 200).json();
    assert.equal((await stack.main.db.report.findUniqueOrThrow({ where: { id: report.id } })).status, result.status);
    const asset = await stack.main.db.asset.findUniqueOrThrow({ where: { id: listing.id } });
    assert.equal(asset.status, result.status === 'TAKEN_DOWN' ? 'TAKEN_DOWN' : 'PUBLISHED');
    assert.equal(asset.isDeleted, result.status === 'TAKEN_DOWN');
});

test('competing reports can take down a listing once and the other report stays pending', async () => {
    const listing = await stack.seedListing(seller.id, 'Multiple report listing');
    const reports = await Promise.all([createReport(buyer.id, listing.id), createReport(seller.id, listing.id)]);
    const responses = await Promise.all(reports.map(({ id }) => resolveReport(id, 'take_down')));
    assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 409]);
    const pending = reports[responses.findIndex(({ status }) => status === 409)];
    const db = stack.main.db;
    const asset = await db.asset.findUniqueOrThrow({ where: { id: listing.id } });
    assert.equal(asset.status, 'TAKEN_DOWN');
    assert.equal(asset.isDeleted, true);
    assert.equal((await db.report.findUniqueOrThrow({ where: { id: pending.id } })).status, 'PENDING');
    assert.equal((await resolveReport(pending.id, 'dismiss')).status, 200);
});

test('suspending a user invalidates existing access and refresh tokens even after restoration', async () => {
    const target = await stack.seedAccount('Session Buyer', 'BUYER');
    const old = await login(target);
    const auth = stack.auth;
    const suspension = (id, suspended) => request(auth, '/auth/admin/accounts/' + id + '/suspension', {
        token: adminToken, method: 'PATCH', body: { suspended, reason: '  Account review  ' },
    });
    const me = (token) => request(auth, '/auth/me', { token });
    const refresh = () => request(auth, '/auth/refresh', { method: 'POST', body: { refreshToken: old.refreshToken } });
    assert.equal((await me(old.accessToken)).status, 200);
    assert.equal((await suspension(admin.id, true)).status, 400);
    const otherAdmin = await stack.seedAccount('Protected Admin', 'ADMIN');
    assert.equal((await suspension(otherAdmin.id, true)).status, 403);
    const suspended = await suspension(target.id, true);
    assert.equal(suspended.status, 200);
    assert.equal((await suspended.json()).status, 'SUSPENDED');
    assert.equal((await suspension(target.id, true)).status, 409);
    assert.equal((await me(old.accessToken)).status, 401);
    assert.equal((await refresh()).status, 401);
    const restored = await suspension(target.id, false);
    assert.equal(restored.status, 200);
    assert.equal((await restored.json()).status, 'ACTIVE');
    assert.equal((await me(old.accessToken)).status, 401);
    assert.equal((await refresh()).status, 401);
    assert.equal((await me((await login(target)).accessToken)).status, 200);
    const audit = await auth.db.accountModeration.findMany({ where: { userId: target.id }, orderBy: { id: 'asc' } });
    assert.deepEqual(audit.map(({ adminId, reason, suspended }) => ({ adminId, reason, suspended })), [
        { adminId: admin.id, reason: 'Account review', suspended: true },
        { adminId: admin.id, reason: 'Account review', suspended: false },
    ]);
});
