const test = require("node:test");
const assert = require("node:assert/strict");

module.exports = function checkSession(authenticate) {
    const user = { userId: 42, email: "seller@example.test", roles: ["SELLER"] };
    for (const [name, replies, expected] of [
        ["valid", [user], 200],
        ["expired", [401], 401],
        ["forbidden", [403], 403],
        ["temporary outage", [503, user], 200],
        ["database down", [503, 503], 503],
        ["network down", [null, null], 503],
        ["unexpected response", [{}], 503],
    ]) {
        test("session lookup: " + name, async t => {
            let calls = 0;
            const lookup = t.mock.method(globalThis, "fetch", async () => {
                const reply = replies[calls++];
                if (!reply) throw new Error("offline");
                return typeof reply === "number" ? new Response(null, { status: reply }) : Response.json(reply);
            });
            const req = { headers: { authorization: "Bearer example" } };
            const res = { status(code) { this.code = code; return this; }, json() {} };
            const next = t.mock.fn();
            await authenticate(req, res, next);
            assert.equal(calls, replies.length);
            assert.equal(lookup.mock.calls[0].arguments[1].headers.authorization, req.headers.authorization);
            assert.equal(next.mock.callCount(), expected === 200 ? 1 : 0);
            assert.equal(res.code, expected === 200 ? undefined : expected);
            assert.deepEqual(req.user, expected === 200 ? user : undefined);
        });
    }
};
