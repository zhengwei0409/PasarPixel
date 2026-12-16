const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const source = ts.transpileModule(readFileSync(join(__dirname, '../src/components/AdminDashboardSection.tsx'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

function renderDashboard(data, { displayCurrency = 'USD', download = {}, stats = {}, activity = {} } = {}) {
    const exports = {};
    const icon = () => null;
    const modules = {
        react: React, 'react/jsx-runtime': require('react/jsx-runtime'),
        'react-router-dom': { Link: ({ to, children, ...props }) => React.createElement('a', { href: to, ...props }, children) },
        'lucide-react': new Proxy({}, { get: () => icon }),
        recharts: new Proxy({}, { get: () => () => null }),
        './ui/button': { Button: ({ asChild, ...props }) => {
            if (React.Children.toArray(props.children).includes('Export CSV')) download.click = props.onClick;
            return asChild ? props.children : React.createElement('button', props);
        } },
        './ui/card': { Card: 'section', CardContent: 'div', CardHeader: 'header' },
        './ui/chart': { ChartContainer: 'div', ChartTooltip: 'div', ChartTooltipContent: 'div' },
        '../hooks/useDashboardStats': { useDashboardStats: () => ({ data, isLoading: false, isError: false, ...stats }) },
        '../../../shared/types/adminActivityLog': { ADMIN_ACTIVITY_PAGE_SIZE: 25 },
        '../hooks/useAdminActivity': { useAdminActivity: () => ({ data: { items: [] }, ...activity }) },
        '../stores/currencyStore': { useCurrencyStore: (selector) => selector({ displayCurrency }) },
        '../lib/price': { convertFiat: (value, from, to) => from === to ? value : from === 'USD' ? value * 4.7 : value / 4.7, formatPrice: (value) => `$${value}`, formatLamportsSol: (value) => value == null ? "—" : `${value} SOL` },
    };
    modules['./ui/Pagination'] = require('./helpers/pagination.cjs')(modules['./ui/button']);
    runInNewContext(source, { exports, Blob, window: { setTimeout: (callback) => callback() },
        URL: { createObjectURL: (blob) => { download.blob = blob; return 'blob:test'; }, revokeObjectURL: () => {} },
        document: { createElement: () => {
            download.anchor = { click: () => { download.clicked = true; } };
            return download.anchor;
        } },
        require: (name) => {
        if (!(name in modules)) throw new Error(`Unexpected import: ${name}`);
        return modules[name];
    } });
    return renderToStaticMarkup(React.createElement(exports.default));
}

const legacy = { totalUsers: 20, totalAssets: 12, totalRevenue: 100, revenueCurrency: 'USD', pendingItems: 9 };

test('admin dashboard renders with the older API response instead of crashing', () => {
    const html = renderDashboard(legacy);
    assert.match(html, /Admin dashboard/);
    assert.match(html, /aria-label="Seller applications, count unavailable"/);
    assert.match(html, /aria-label="Assets, count unavailable"/);
    assert.match(html, /—/);
    assert.doesNotMatch(html, /undefined/);
});

for (const [displayCurrency, total, monthly] of [['USD', '1.48', '0.74'], ['MYR', '6.96', '3.48']]) {
    test(`CSV export keeps SOL columns aligned and converts fiat revenue to ${displayCurrency}`, async () => {
        const download = {};
        renderDashboard({ ...legacy, totalRevenue: 1.48, solVolumeLamports: '100000', solCommissionLamports: '5000',
            monthlyTrends: [{ month: '2026-10', users: 2, revenue: 0.74 }],
        }, { displayCurrency, download });
        download.click();
        assert.equal(download.clicked, true);
        assert.match(download.anchor.download, /^pasarpixel-report-\d{4}-\d{2}-\d{2}\.csv$/);
        const rows = (await download.blob.text()).split('\r\n');
        assert.ok(rows.includes(`Total sales (${displayCurrency}),${total},${displayCurrency}`));
        assert.ok(rows.includes('Total SOL sales (lamports),100000,SOL lamports'));
        assert.ok(rows.includes('Platform fees from SOL sales (lamports),5000,SOL lamports'));
        assert.ok(rows.includes(`Month (UTC),New users,Sales (${displayCurrency})`));
        assert.ok(rows.includes(`2026-10,2,${monthly}`));
    });
}

test('admin dashboard renders queue counts and charts with the updated API response', () => {
    const html = renderDashboard({ ...legacy, pendingApplications: 2, pendingAssets: 3, pendingReports: 4, monthlyTrends: [{ month: '2026-10', users: 5, revenue: 100 }] });
    assert.match(html, /Admin dashboard/);
    assert.match(html, /aria-label="Reports, 4 pending"/);
    assert.match(html, /New users per month/);
    assert.match(html, /Monthly sales \(USD\)/);
});

 test('dashboard management cards appear above metrics and user and asset cards link to admin pages', () => {
    const html = renderDashboard(legacy);
    assert.ok(html.indexOf('Manage marketplace') < html.indexOf('Total users'));
    assert.match(html, /href="\/admin\/transactions"/);
    assert.match(html, /href="\/admin\/activity-log"/);
    assert.equal((html.match(/href="\/admin\/users"/g) ?? []).length, 1);
    assert.match(html, /href="\/admin\/assets"/);
    assert.match(html, /View all assets/);
    assert.match(html, /href="\/admin\/sellers"/);
    assert.match(html, /href="\/admin\/reports"/);
    assert.doesNotMatch(html, /Your profile|href="\/profile"/);
});

test('AWS stats failure keeps all admin routes available and leaves CSV disabled', () => {
    const html = renderDashboard(undefined, { stats: { isError: true } });
    assert.match(html, /Marketplace statistics couldn’t load/);
    assert.match(html, /aria-label="Retry marketplace statistics"/);
    for (const path of ['applications', 'assets/pending', 'reports', 'users', 'sellers', 'assets', 'transactions']) {
        assert.ok(html.includes(`href="/admin/${path}"`));
    }
    assert.match(html, /<button[^>]*disabled=""[^>]*>Export CSV<\/button>/);
});

test('sales gaps remain unavailable and never become zero in the accessible table or CSV', async () => {
    const download = {};
    const html = renderDashboard({
        ...legacy, totalRevenue: null, monthlyTrends: [{ month: '2026-10', users: 5, revenue: null }],
    }, { download });
    assert.match(html, /View monthly data/);
    assert.match(html, /October 2026/);
    assert.match(html, /No sales figures are available for this period/);
    assert.match(html, /<td[^>]*>Unavailable<\/td>/);
    download.click();
    assert.ok((await download.blob.text()).split('\r\n').includes('2026-10,5,'));
});

test('recent admin activity shows five entries and only offers pages when more exist', () => {
    const items = Array.from({ length: 6 }, (_, i) => ({ id: String(i), action: 'Event ' + i, createdAt: '2026-01-01T12:00:00Z' }));
    const html = renderDashboard(legacy, { activity: { data: { items, hasNextPage: false } } });
    assert.match(html, /Event 4/);
    assert.doesNotMatch(html, /Event 5/);
    assert.match(html, /aria-label="Page 2"/);
    assert.doesNotMatch(html, /aria-label="Page 3"/);
    const single = renderDashboard(legacy, { activity: { data: { items: items.slice(0, 5), hasNextPage: false } } });
    assert.doesNotMatch(single, /Recent admin activity pages/);
});
