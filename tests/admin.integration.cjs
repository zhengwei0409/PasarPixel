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
        [auth, 'GET', '/auth/admin/accounts/' + buyer.id],
        [main, 'GET', '/users'],
        [main, 'GET', '/users/' + buyer.id],
        [main, 'DELETE', '/users/' + buyer.id],
        [main, 'GET', '/admin/stats'],
        [main, 'PATCH', '/admin/assets/1/take-down'],
        [main, 'GET', '/assets/1/review'],
        [main, 'GET', '/assets/1/files/1/download-url'],
        [main, 'PATCH', '/assets/1/reject'],
        [main, 'GET', '/seller-applications/1'],
        [main, 'GET', '/seller-applications/1/id-document'],
        [main, 'PATCH', '/seller-applications/1/reject'],
        [main, 'POST', '/seller-applications/sellers/1/revoke'],
        [main, 'POST', '/seller-applications/sellers/1/reinstate'],
        [main, 'GET', '/logs/activity/export'],
        [main, 'GET', '/logs/roles'],
        [main, 'GET', '/logs/asset-reviews'],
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

function adminAction(path, body, method = 'PATCH') {
    return request(stack.main, path, { token: adminToken, method, body });
}

test('application rejection validates notes and uses Auth email even without a profile email', async () => {
    const { application } = await seedSellerApplication('Rejection Applicant');
    const path = '/seller-applications/' + application.id;
    for (const body of [undefined, { adminNote: '   ' }, { adminNote: 42 }]) {
        assert.equal((await adminAction(path + '/reject', body)).status, 400);
    }
    assert.equal((await adminAction(path + '/reject', { adminNote: '  Incomplete  ' })).status, 200);
    const result = await stack.main.db.sellerApplication.findUniqueOrThrow({ where: { id: application.id } });
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.adminNote, 'Incomplete');
    assert.equal((await approveApplication(application.id)).status, 409);
});

test('seller revoke and reinstate change only live listings and log each transition once', async () => {
    const { applicant, application } = await seedSellerApplication('Role Changes');
    const db = stack.main.db;
    assert.equal((await approveApplication(application.id)).status, 200);
    const live = await stack.seedListing(applicant.id, 'Visible');
    const hidden = await stack.seedListing(applicant.id, 'Previously removed');
    await db.asset.update({ where: { id: hidden.id }, data: { status: 'TAKEN_DOWN' } });
    const path = '/seller-applications/sellers/' + applicant.id;
    const revoke = () => adminAction(path + '/revoke', { adminNote: 'Policy violation' }, 'POST');
    const status = async ({ id }) => (await db.asset.findUniqueOrThrow({ where: { id } })).status;
    await stack.auth.db.user.update({ where: { id: applicant.id }, data: { email: '' } });
    assert.equal((await revoke()).status, 409);
    assert.equal(await status(live), 'PUBLISHED');
    await stack.auth.db.user.update({ where: { id: applicant.id }, data: { email: applicant.email } });
    assert.equal((await revoke()).status, 200);
    assert.equal(await status(live), 'TAKEN_DOWN');
    assert.equal((await revoke()).status, 404);
    assert.equal((await adminAction(path + '/reinstate', undefined, 'POST')).status, 200);
    assert.equal(await status(live), 'PUBLISHED');
    assert.equal(await status(hidden), 'TAKEN_DOWN');
    assert.equal(await db.roleChangeLog.count({ where: { targetUserId: applicant.id } }), 3);
});

async function pendingAsset() {
    const asset = await stack.seedListing(seller.id, 'Review fixture');
    return stack.main.db.asset.update({ where: { id: asset.id }, data: { status: 'PENDING_REVIEW' } });
}

test('malformed IDs, filters and missing rejection reasons return 400 without changing data', async () => {
    const { id } = await pendingAsset();
    for (const path of ['/assets/' + id + 'bad/approve', '/assets/' + id + '/reject',
        '/seller-applications/2147483648/approve', '/seller-applications/1x/reject']) {
        assert.equal((await adminAction(path)).status, 400, path);
    }
    assert.equal((await request(stack.main, '/seller-applications?status=invalid', { token: adminToken })).status, 400);
    assert.equal((await stack.main.db.asset.findUniqueOrThrow({ where: { id } })).status, 'PENDING_REVIEW');
});

test('simultaneous asset decisions commit exactly one matching review log', async () => {
    const { id } = await pendingAsset();
    const path = '/assets/' + id;
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) => i % 2
        ? adminAction(path + '/approve') : adminAction(path + '/reject', { reason: '  Missing files  ' })));
    assert.deepEqual(results.map(r => r.status).sort(), [200, ...Array(7).fill(409)]);
    const asset = await stack.main.db.asset.findUniqueOrThrow({ where: { id } });
    const logs = await stack.main.db.assetReviewLog.findMany({ where: { assetId: id } });
    assert.equal(logs.length, 1);
    const approved = results.findIndex(r => r.ok) % 2 === 1;
    assert.equal(logs[0].action, approved ? 'APPROVE' : 'REJECT');
    assert.equal(asset.status, approved ? 'PUBLISHED' : 'REJECTED');
    assert.equal(asset.rejectionReason, approved ? null : 'Missing files');
});

test('removing a test profile preserves the audit entry and filtered CSV export', async () => {
    const target = await stack.seedAccount('Delete Fixture', 'BUYER');
    const path = '/users/' + target.id;
    const reason = 'Closed duplicate profile';
    assert.equal((await adminAction(path, { reason }, 'DELETE')).status, 204);
    assert.equal(await stack.main.db.userProfile.findUnique({ where: { userId: target.id } }), null);
    const filters = '?search=' + encodeURIComponent(reason);
    const read = path => request(stack.main, path, { token: adminToken });
    const activity = await read('/logs/activity' + filters);
    assert.equal(activity.status, 200);
    const { items } = await activity.json();
    assert.equal(items.length, 1);
    assert.equal(items[0].actorId, admin.id);
    assert.equal(items[0].targetId, target.id);
    assert.equal(items[0].reason, reason);
    const csv = await read('/logs/activity/export' + filters);
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get('content-type'), /text\/csv/);
    const contents = await csv.text();
    assert.ok(contents.includes(reason));
    assert.ok(!contents.includes('Asset approved'));
    assert.equal((await read('/logs/activity/export?from=2025-02-29')).status, 400);
    assert.equal((await read('/logs/activity?from=2025-03-01&to=2025-02-28')).status, 400);
});

test('approval and rejection of the same application cannot both succeed', async () => {
    const { application, applicant } = await seedSellerApplication('Concurrent Applicant');
    const results = await Promise.all([
        approveApplication(application.id),
        adminAction('/seller-applications/' + application.id + '/reject', { adminNote: 'Missing portfolio' }),
    ]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
    const db = stack.main.db;
    const approved = results[0].ok;
    const current = await db.sellerApplication.findUniqueOrThrow({ where: { id: application.id } });
    assert.equal(current.status, approved ? 'APPROVED' : 'REJECTED');
    assert.equal(await db.store.count({ where: { sellerId: applicant.id } }), Number(approved));
    assert.equal(await db.roleChangeLog.count({ where: { targetUserId: applicant.id } }), Number(approved));
});

test('a previous revocation cannot reinstate a seller who has reapplied', async () => {
    const { applicant, application } = await seedSellerApplication('Returning Seller');
    const db = stack.main.db;
    await db.sellerApplication.update({ where: { id: application.id }, data: { status: 'REVOKED' } });
    const next = await db.sellerApplication.create({
        data: { userId: applicant.id, storeName: 'Second shop', reason: 'New application' },
    });
    for (const status of ['PENDING', 'APPROVED']) {
        await db.sellerApplication.update({ where: { id: next.id }, data: { status } });
        const list = await request(stack.main, '/seller-applications?status=REVOKED', { token: adminToken });
        assert.equal(list.status, 200);
        assert.ok(!(await list.json()).some(row => row.userId === applicant.id));
        const result = await adminAction('/seller-applications/sellers/' + applicant.id + '/reinstate', undefined, 'POST');
        assert.equal(result.status, 404);
    }
    assert.equal(await db.roleChangeLog.count({ where: { targetUserId: applicant.id } }), 0);
});

test('seller cancellation and admin review cannot overwrite each other', async () => {
    const { id } = await pendingAsset();
    const [cancel, approve] = await Promise.all([
        request(stack.main, '/assets/' + id + '/cancel-submission', { token: sellerToken, method: 'POST' }),
        adminAction('/assets/' + id + '/approve'),
    ]);
    assert.deepEqual([cancel.status, approve.status].sort(), [200, 409]);
    const asset = await stack.main.db.asset.findUniqueOrThrow({ where: { id } });
    assert.equal(asset.status, cancel.ok ? 'DRAFT' : 'PUBLISHED');
    assert.equal(await stack.main.db.assetReviewLog.count({ where: { assetId: id } }), Number(approve.ok));
});
