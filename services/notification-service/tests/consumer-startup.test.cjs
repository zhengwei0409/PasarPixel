const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startWhenConnected } = require('../dist/shared/utils/startConsumers');

test('late broker startup backs off and subscribes once', async () => {
    const delays = [];
    let subscriptions = 0;
    await startWhenConnected(async () => {
        if (!delays.length) throw new Error('Socket closed abruptly during opening handshake');
        if (delays.length < 7) throw Object.assign(new Error(), { code: 'ECONNREFUSED' });
    }, async () => { subscriptions++; }, async ms => { delays.push(ms); });
    assert.deepEqual(delays, [1000, 2000, 4000, 8000, 16000, 30000, 30000]);
    assert.equal(subscriptions, 1);
});

test('configuration errors and partial subscriptions are never replayed', async () => {
    let calls = 0;
    const subscribe = async () => { calls++; throw Object.assign(new Error('partial'), { code: 'ECONNRESET' }); };
    const noRetry = async () => assert.fail('unexpected retry');
    await assert.rejects(startWhenConnected(async () => { throw Error('credentials'); }, subscribe, noRetry), /credentials/);
    assert.equal(calls, 0);
    await assert.rejects(startWhenConnected(async () => ({}), subscribe, noRetry), /partial/);
    assert.equal(calls, 1);
});
