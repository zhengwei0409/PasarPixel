const { test } = require('node:test');
const assert = require('node:assert/strict');
process.env.RESEND_API_KEY = 'test-only';
require('ts-node/register/transpile-only');
const { notificationEventsService } = require('../src/services/notificationEvents.service');
const { notificationService } = require('../src/services/notification.service');

test('email failure still records in-app notifications and does not acknowledge an email-only reset', async t => {
    t.mock.method(console, 'error', () => {});
    const records = [];
    const db = { notification: { create: async ({ data }) => records.push(data) } };
    const events = notificationEventsService(db, async () => { throw new Error('Email unavailable'); });
    const user = { userId: 7, name: 'Buyer', email: 'test@example.test', storeName: 'Shop' };
    await events.userRegistered(user);
    await events.sellerApproved(user);
    await events.sellerRejected(user);
    await events.sellerRevoked({ ...user, adminNote: 'Policy' });
    await events.sellerReinstated(user);
    await assert.rejects(events.passwordReset({ ...user, resetToken: 'reset' }), /Email unavailable/);
    assert.deepEqual(records.map(row => row.type), [
        'WELCOME', 'SELLER_APPROVED', 'SELLER_REJECTED', 'SELLER_REVOKED', 'SELLER_REINSTATED',
    ]);
    assert.ok(records.every(row => row.userId === 7 && row.title && row.body));
});

test('notification reads remain scoped to the signed-in user and limited to 100 rows', async () => {
    const service = notificationService({ notification: {
        findMany: async query => query,
        findUnique: async () => ({ userId: 8 }),
        update: async () => assert.fail('Cannot mark another user’s notification as read'),
        updateMany: async ({ where }) => {
            assert.deepEqual(where, { userId: 7, readAt: null });
            return { count: 2 };
        },
    } });
    assert.deepEqual(await service.list(7, true, 200, 5), {
        where: { userId: 7, readAt: null },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 100, skip: 5,
    });
    assert.equal(await service.markRead(7, 99), null);
    assert.equal(await service.markAllRead(7), 2);
});
