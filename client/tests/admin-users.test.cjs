const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const code = ts.transpileModule(readFileSync(join(__dirname, '../src/pages/AdminUsersPage.tsx'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const accountStatus = {};
runInNewContext(ts.transpileModule(readFileSync(join(__dirname, '../src/lib/accountStatus.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports: accountStatus });
const badge = {};
runInNewContext(ts.transpileModule(readFileSync(join(__dirname, '../src/components/admin/AccountStatusBadge.tsx'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText, { exports: badge, require: (name) => name === '../../lib/accountStatus' ? accountStatus : require(name) });
const account = (id, overrides = {}) => ({ userId: id, name: `User ${id}`, email: `user${id}@example.com`, avatarUrl: null, createdAt: new Date(Date.UTC(2026, 10, id)).toISOString(), roles: ['BUYER'], status: 'ACTIVE', hasProfile: true, ...overrides });
function harness({ data = [account(1), account(2)], loading = false, loadError = false, missingData = false, authUser = { sub: '1' } } = {}) {
    const state = [];
    let locationState;
    let cursor = 0, buttons, inputs, selects, reason, moderation;
    const calls = [], refreshes = [];
    const mutation = { isPending: false, error: null, reset() { this.error = null; }, mutate(value, options) { calls.push({ value, options }); } };
    const modules = {
        react: { ...React, useState: (initial) => { const index = cursor++; if (!(index in state)) state[index] = initial; return [state[index], (value) => { state[index] = typeof value === 'function' ? value(state[index]) : value; }]; }, useRef: (value) => { const index = cursor++; return state[index] ??= { current: value }; } },
        'react/jsx-runtime': require('react/jsx-runtime'),
        'react-router-dom': {
            Link: ({ to, state, children, ...props }) => React.createElement('a', { href: to, ...props }, children),
            useLocation: () => ({ pathname: '/admin/users', state: locationState }),
            useNavigate: () => (_, { state }) => { locationState = state; },
        },
        'lucide-react': new Proxy({}, { get: () => () => null }),
        '../components/ui/button': { Button: ({ asChild, children, variant, size, ...props }) => { buttons.push({ children, ...props }); return asChild ? React.cloneElement(children, props) : React.createElement('button', props, children); } },
        '../components/ui/input': { Input: (props) => { inputs.push(props); return React.createElement('input', props); } },
        '../components/ui/select': { Select: (props) => { selects.push(props); return React.createElement('div', null, props.children); }, SelectContent: 'div', SelectItem: 'span', SelectTrigger: 'button', SelectValue: 'span' },
        '../components/ui/avatar': { Avatar: 'span', AvatarFallback: 'span', AvatarImage: 'img' },
        '../components/admin/AccountStatusBadge': badge,
        '../components/admin/AccountSuspensionDialog': { AccountSuspensionDialog: (props) => { moderation = props; return null; } },
        '../components/ui/dialog': { Dialog: ({ open, children }) => open ? React.createElement('div', null, children) : null, DialogContent: ({ children }) => React.createElement('div', null, children), DialogDescription: 'p', DialogFooter: 'div', DialogHeader: 'header', DialogTitle: 'h2' },
        '../components/ReasonPicker': { __esModule: true, default: (props) => { reason = props; return null; } },
        '../lib/adminReasons': { USER_DELETE_REASONS: ['Spam or scam activity', 'User requested account deletion'] },
        '../lib/accountStatus': accountStatus,
        '../lib/errors': { getErrorMessage: (_, fallback) => fallback },
        '../hooks/useUsers': { useUsers: () => ({ data: missingData ? undefined : data, isLoading: loading, error: loadError ? new Error('failed') : null, refetch: () => refreshes.push('users') }), useDeleteUser: () => mutation },
        '../hooks/useAuth': { useAuth: () => ({ user: authUser }) },
    };
    const exports = {};
    modules['../components/ui/Pagination'] = require('./helpers/pagination.cjs')(modules['../components/ui/button']);
    runInNewContext(code, { exports, require: (name) => { assert.ok(name in modules, name); return modules[name]; } });
    const render = () => { cursor = 0; buttons = []; inputs = []; selects = []; reason = null; return renderToStaticMarkup(React.createElement(exports.default)); };
    return { render, calls, refreshes, mutation, moderation: () => moderation,
        button: (label) => { const button = buttons.findLast((item) => item['aria-label'] === label || React.Children.toArray(item.children).filter((child) => typeof child === 'string').join('') === label); assert.ok(button, label); return button; },
        open: (label) => buttons.find((item) => item['aria-label'] === label).onClick({ currentTarget: { isConnected: true, focus() {} } }),
        search: (value) => inputs[0].onChange({ target: { value } }),
        select: (label, value) => {
            const select = selects.find(({ children }) => React.Children.toArray(children).some((child) => child.props['aria-label'] === label));
            assert.ok(select, label);
            select.onValueChange(value);
        },
        reason: (value) => reason.onChange(value),
        setAuth: (value) => { authUser = value; },
    };
}

test('users can be found by name, email and ID, and empty search can be cleared', () => {
    const view = harness();
    assert.match(view.render(), /User 2/);
    for (const query of ['USER 2', 'user2@EXAMPLE.com', '2']) {
        view.search(query);
        const html = view.render();
        assert.match(html, /User 2/);
        assert.doesNotMatch(html, /User 1/);
    }
    view.search('not found');
    assert.match(view.render(), /No users found/);
    view.button('Clear search').onClick();
    assert.match(view.render(), /User 1/);
});

test('pagination, newest/oldest/name sorting and result shrinkage keep pages valid', () => {
    const data = Array.from({ length: 12 }, (_, i) => account(i + 1));
    const view = harness({ data });
    const newest = view.render();
    assert.match(newest, /1–10 of 12/);
    assert.ok(newest.indexOf('User 12<') < newest.indexOf('User 11<'));
    view.button('Next page').onClick();
    assert.match(view.render(), /11–12 of 12/);
    data.splice(0, 2);
    assert.match(view.render(), /1–10 of 10/);
    view.search('user12@');
    assert.match(view.render(), /1–1 of 1/);
    view.search('');
    view.render();
    view.select('Sort users', 'oldest');
    const oldest = view.render();
    assert.ok(oldest.indexOf('User 3<') < oldest.indexOf('User 4<'));
    view.select('Sort users', 'name');
    const byName = view.render();
    assert.ok(byName.indexOf('User 10<') < byName.indexOf('User 11<'));
});

test('role and account status narrow the full list before pagination and combine with search', () => {
    const data = Array.from({ length: 15 }, (_, i) => account(i + 1));
    data[1] = account(2, { roles: ['BUYER', 'SELLER'], status: 'TWO_FACTOR_LOCKED' });
    data[3] = account(4, { roles: ['SELLER'] });
    data[4] = account(5, { status: 'TWO_FACTOR_LOCKED' });
    const view = harness({ data });
    view.render();
    view.button('Next page').onClick();
    view.render();
    view.select('Filter by role', 'BUYER');
    assert.match(view.render(), /1–10 of 14/);
    view.select('Filter by role', 'SELLER');
    assert.match(view.render(), /1–2 of 2/);
    view.select('Filter by account status', 'TWO_FACTOR_LOCKED');
    const lockedSeller = view.render();
    assert.match(lockedSeller, /Delete user 2: User 2/);
    assert.match(lockedSeller, /1–1 of 1/);
    assert.match(lockedSeller, /Buyer, Seller/);
    view.search('USER4@');
    assert.match(view.render(), /No users found/);
    view.button('Clear search and filters').onClick();
    assert.match(view.render(), /1–10 of 15/);
});

test('the signed-in account is labeled and has no delete action', () => {
    const view = harness();
    const html = view.render();
    assert.match(html, />You</);
    assert.doesNotMatch(html, /aria-label="Delete user 1:/);
    assert.doesNotMatch(html, /aria-label="Suspend user 1:/);
    assert.match(html, /aria-label="Delete user 2:/);
    const unknown = harness({ authUser: null }); unknown.render();
    assert.equal(unknown.button('Delete user 2: User 2').disabled, true);
});

test('suspension switches the row action and moves the account between status filters', () => {
    const data = [account(1), account(2, { hasProfile: false })];
    const view = harness({ data });
    view.render();
    view.select('Filter by account status', 'SUSPENDED');
    assert.match(view.render(), /No users found/);
    data[1].status = 'SUSPENDED';
    assert.match(view.render(), />Suspended</);
    view.open('Unsuspend user 2: User 2');
    view.render();
    assert.equal(view.moderation().target.userId, 2);
    assert.equal(view.moderation().target.status, 'SUSPENDED');
    data[1].status = 'ACTIVE';
    view.moderation().onClose();
    assert.match(view.render(), /No users found/);
    view.select('Filter by account status', 'ACTIVE');
    assert.match(view.render(), /aria-label="Suspend user 2: User 2"/);
    assert.equal(view.button('Suspend user 2: User 2').disabled, false);
});

test('other admins are viewable but have no deletion or suspension actions', () => {
    const view = harness({ data: [
        account(1, { roles: ['ADMIN'] }),
        account(2, { roles: ['BUYER', 'ADMIN'] }),
        account(3, { roles: ['ADMIN'], status: 'SUSPENDED' }),
        account(4),
    ] });
    const html = view.render();
    assert.match(html, /href="\/admin\/users\/2"/);
    assert.match(html, /Protected account/);
    assert.doesNotMatch(html, /aria-label="(?:Delete|Suspend|Unsuspend) user [23]:/);
    assert.match(html, /aria-label="Delete user 4:/);
    assert.match(html, /aria-label="Suspend user 4:/);
});

test('account names open the dedicated detail route even before a profile is created', () => {
    const view = harness({ data: [account(1), account(2, { hasProfile: false })] });
    const html = view.render();
    assert.match(html, /href="\/admin\/users\/1" aria-label="View details for User 1, user 1"/);
    assert.match(html, /href="\/admin\/users\/2" aria-label="View details for User 2, user 2"/);
    assert.equal(view.button('Delete user 2: User 2').disabled, true);
});

test('deleting requires confirmation, sends the user ID and allows Cancel', () => {
    const view = harness();
    view.render(); view.open('Delete user 2: User 2');
    const html = view.render();
    assert.equal(view.calls.length, 0);
    assert.match(html, /This cannot be undone/);
    assert.match(html, /user2@example.com/);
    assert.match(html, /User #2/);
    view.button('Cancel').onClick();
    assert.doesNotMatch(view.render(), /Delete user\?/);
    assert.equal(view.calls.length, 0);
    view.open('Delete user 2: User 2'); view.render();
    view.reason('  Spam or scam activity  '); view.render();
    view.button('Delete user').onClick();
    assert.equal(view.calls[0].value.userId, 2);
    assert.equal(view.calls[0].value.reason, 'Spam or scam activity');
});

test('failed deletion retains the selected account and closes only on success', () => {
    const view = harness();
    view.render(); view.open('Delete user 2: User 2'); view.render();
    view.reason('  Spam or scam activity  '); view.render();
    view.button('Delete user').onClick();
    view.mutation.error = new Error('failed');
    const failed = view.render();
    assert.match(failed, /Unable to delete this user/);
    assert.match(failed, /Delete user\?/);
    assert.match(failed, /User #2/);
    view.calls[0].options.onSuccess();
    const success = view.render();
    assert.doesNotMatch(success, /Delete user\?/);
    assert.match(success, /User 2: account deleted/);
    assert.doesNotMatch(success, /Delete user 2: User 2/);
});

test('pending deletion blocks repeated requests and live auth changes protect the current user', () => {
    const view = harness();
    view.render(); view.open('Delete user 2: User 2'); view.render();
    view.reason('Spam or scam activity');
    view.mutation.isPending = true; view.render();
    assert.equal(view.button('Cancel').disabled, true);
    assert.equal(view.button('Deleting…').disabled, true);
    view.button('Deleting…').onClick();
    assert.equal(view.calls.length, 0);
    view.mutation.isPending = false;
    view.setAuth({ sub: '2' }); view.render();
    assert.equal(view.button('Delete user').disabled, true);
    view.button('Delete user').onClick();
    assert.equal(view.calls.length, 0);
});

test('loading, failed loading and an empty user list show separate states', () => {
    const view = harness({ loadError: true, missingData: true });
    assert.match(view.render(), /Unable to load users/);
    view.button('Try again').onClick();
    assert.deepEqual(view.refreshes, ['users']);
    assert.match(harness({ loading: true }).render(), /Loading users/);
    assert.match(harness({ missingData: true }).render(), /Unable to load users/);
    assert.match(harness({ data: [] }).render(), /No users yet/);
    const unnamed = account(2); unnamed.name = ''; unnamed.email = null;
    const fallback = harness({ data: [unnamed] }).render();
    assert.match(fallback, /Unnamed user/);
    assert.match(fallback, /No email/);
    assert.doesNotMatch(fallback, /undefined/);
});

test('delete requires a non-blank reason and reopening clears the previous choice', () => {
    const view = harness();
    view.render(); view.open('Delete user 2: User 2'); view.render();
    assert.equal(view.button('Delete user').disabled, true);
    view.button('Delete user').onClick();
    assert.equal(view.calls.length, 0);
    view.reason('   '); view.render();
    assert.equal(view.button('Delete user').disabled, true);
    view.reason('User requested account deletion'); view.render();
    assert.equal(view.button('Delete user').disabled, false);
    view.button('Cancel').onClick(); view.render();
    view.open('Delete user 2: User 2'); view.render();
    assert.equal(view.button('Delete user').disabled, true);
});

test('a custom reason survives a failed deletion and is submitted when retrying', () => {
    const view = harness();
    view.render(); view.open('Delete user 2: User 2'); view.render();
    view.reason('  Duplicate account confirmed by the owner  '); view.render();
    view.button('Delete user').onClick();
    view.mutation.error = new Error('failed'); view.render();
    assert.equal(view.button('Delete user').disabled, false);
    view.button('Delete user').onClick();
    assert.equal(view.calls[1].value.reason, 'Duplicate account confirmed by the owner');
});

test('numbered buttons jump to the last page and disappear for a single search page', () => {
    const view = harness({ data: Array.from({ length: 72 }, (_, i) => account(i + 1)) });
    view.render();
    view.button('Page 8').onClick();
    assert.match(view.render(), /71–72 of 72/);
    assert.equal(view.button('Page 8')['aria-current'], 'page');
    assert.equal(view.button('Next page').disabled, true);
    view.button('Page 1').onClick();
    assert.match(view.render(), /1–10 of 72/);
    view.search('user12@');
    assert.doesNotMatch(view.render(), /aria-label="User pages"/);
});
