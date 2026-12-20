import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { fixturePassword, startAdminStack } from '../../tests/support/admin-stack.cjs';

let stack, vite, browser, baseUrl, admin, buyer, report, listing;

before(async () => {
    stack = await startAdminStack();
    admin = await stack.seedAccount('Browser Admin', 'ADMIN');
    buyer = await stack.seedAccount('Browser Buyer', 'BUYER');
    const seller = await stack.seedAccount('Browser Seller', 'SELLER');
    listing = await stack.seedListing(seller.id, 'Browser test listing');
    report = await stack.main.db.report.create({
        data: { userId: buyer.id, assetId: listing.id, reason: 'Listing needs review' },
    });

    process.env.VITE_API_URL = '/api';
    const stripApiPrefix = (path) => path.slice('/api'.length);
    vite = await createServer({
        root: fileURLToPath(new URL('..', import.meta.url)),
        envFile: false,
        logLevel: 'error',
        server: {
            host: '127.0.0.1',
            port: 0,
            proxy: {
                '/api/auth/': { target: stack.auth.url, rewrite: stripApiPrefix },
                '/api/': { target: stack.main.url, rewrite: stripApiPrefix },
            },
        },
    });
    await vite.listen();
    baseUrl = 'http://127.0.0.1:' + vite.httpServer.address().port;
    browser = await chromium.launch({ channel: process.env.ADMIN_TEST_BROWSER_CHANNEL });
});

after(async () => {
    const results = await Promise.allSettled([browser?.close(), vite?.close(), stack?.close()]);
    const failures = results.filter(({ status }) => status === 'rejected').map(({ reason }) => reason);
    if (failures.length) throw new AggregateError(failures, 'Admin system test cleanup failed');
});

async function newPage(t) {
    const context = await browser.newContext({ baseURL: baseUrl, viewport: { width: 1440, height: 900 } });
    t.after(() => context.close());
    const page = await context.newPage();
    page.setDefaultTimeout(12_000);
    return page;
}

async function signIn(page, account) {
    await page.goto('/login');
    await page.getByLabel('Email address').fill(account.email);
    await page.getByLabel('Password', { exact: true }).fill(fixturePassword);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

test('Admin URLs redirect signed-out visitors and show Access denied to a signed-in Buyer', async (t) => {
    const page = await newPage(t);
    await page.goto('/admin/users');
    await page.waitForURL('**/login');
    await signIn(page, buyer);
    await page.waitForURL(baseUrl + '/');
    await page.goto('/admin/users');
    await page.waitForURL('**/forbidden');
    await page.getByRole('heading', { name: 'Access denied' }).waitFor();
});

test('an Admin dismisses a report through the UI and can still see it after reload', async (t) => {
    const page = await newPage(t);
    await signIn(page, admin);
    await page.waitForURL('**/dashboard');
    await page.goto('/admin/reports');
    await page.getByRole('button', { name: 'Review report ' + report.id }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Dismiss report' }).click();
    await dialog.getByRole('heading', { name: 'Dismiss this report?' }).waitFor();
    await dialog.getByRole('button', { name: 'Dismiss report' }).click();
    await page.getByRole('heading', { name: 'No pending reports' }).waitFor();

    await page.reload();
    await page.getByRole('tab', { name: /^Resolved/ }).click();
    const row = page.getByRole('row').filter({ hasText: listing.title });
    await row.getByRole('button', { name: 'View report ' + report.id }).waitFor();
    await row.getByText('Dismissed', { exact: true }).filter({ visible: true }).waitFor();
    assert.equal((await stack.main.db.asset.findUniqueOrThrow({ where: { id: listing.id } })).status, 'PUBLISHED');
});

test('an Admin suspends a Buyer from Users and the Buyer sees the sign-in error', async (t) => {
    const target = await stack.seedAccount('Suspension Browser Buyer', 'BUYER');
    const page = await newPage(t);
    await signIn(page, admin);
    await page.waitForURL('**/dashboard');
    await page.goto('/admin/users');
    await page.getByRole('searchbox', { name: 'Search users' }).fill(target.email);
    await page.getByRole('button', { name: 'Suspend user ' + target.id + ': Suspension Browser Buyer' }).click();
    const dialog = page.getByRole('dialog', { name: 'Suspend account?' });
    const submit = dialog.getByRole('button', { name: 'Suspend account' });
    assert.equal(await submit.isDisabled(), true);
    await dialog.getByRole('combobox', { name: 'Reason' }).click();
    await page.getByRole('option', { name: 'Marketplace rule violations' }).click();
    await submit.click();
    await page.getByRole('button', { name: 'Unsuspend user ' + target.id + ': Suspension Browser Buyer' }).waitFor();

    const buyerPage = await newPage(t);
    await signIn(buyerPage, target);
    await buyerPage.getByRole('alert').getByText('Your PasarPixel account is suspended.').waitFor();
    assert.equal(new URL(buyerPage.url()).pathname, '/login');
});

test('Transactions recovers from a temporary API outage when the admin retries', async (t) => {
    const page = await newPage(t);
    await signIn(page, admin);
    await page.waitForURL('**/dashboard');
    const endpoint = '**/api/admin/transactions*';
    await page.route(endpoint, route => route.fulfill({ status: 503, json: { error: 'Unavailable' } }));
    await page.goto('/admin/transactions');
    await page.getByText('Unable to load transactions.').waitFor();
    await page.unroute(endpoint);
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.getByRole('heading', { name: 'No purchases yet' }).waitFor();
});

test('Admin approves an application and sees the new seller after reload', async (t) => {
    const applicant = await stack.seedAccount('Browser Applicant', 'BUYER');
    const application = await stack.main.db.sellerApplication.create({
        data: { userId: applicant.id, storeName: 'Browser Art Shop', reason: 'Sell art' },
    });
    const page = await newPage(t);
    await signIn(page, admin);
    await page.waitForURL('**/dashboard');
    await page.goto('/admin/applications/' + application.id);
    await page.getByRole('button', { name: 'Approve application' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Approve application' }).click();
    await page.waitForURL('**/admin/applications');
    await page.goto('/admin/sellers');
    await page.reload();
    await page.getByText(application.storeName, { exact: true }).filter({ visible: true }).first().waitFor();
});

test('Admin reviews a pending asset, confirms approval in All assets and checks activity', async (t) => {
    const asset = await stack.main.db.asset.create({
        data: { sellerId: listing.sellerId, title: 'Art for review', category: 'IMAGE',
            listingType: 'TRADITIONAL', status: 'PENDING_REVIEW' },
    });
    const page = await newPage(t);
    await signIn(page, admin);
    await page.waitForURL('**/dashboard');
    await page.goto('/admin/assets/pending');
    await page.getByRole('link', { name: 'Review ' + asset.title }).click();
    await page.getByRole('button', { name: 'Approve asset' }).click();
    await page.waitForURL('**/admin/assets/pending');
    await page.goto('/admin/assets');
    const row = page.getByRole('row').filter({ hasText: asset.title });
    await row.getByText('Published', { exact: true }).filter({ visible: true }).waitFor();
    await page.goto('/admin/activity-log');
    await page.getByRole('list', { name: 'Recorded activity, newest first' }).getByText(asset.title, { exact: false }).first().waitFor();
});
