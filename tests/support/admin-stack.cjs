const { execFileSync, fork } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { join } = require('node:path');

const root = join(__dirname, '../..');
const fixturePassword = 'Admin-suite-fixture-password';

async function startAdminStack() {
    const database = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://invalid');
    if (!['postgresql:', 'postgres:'].includes(database.protocol) ||
        !['localhost', '127.0.0.1'].includes(database.hostname)) {
        throw new Error('Set TEST_DATABASE_URL to a disposable local PostgreSQL database');
    }

    const cleanup = [];
    async function close() {
        const errors = [];
        for (const dispose of cleanup.reverse()) {
            try { await dispose(); } catch (error) { errors.push(error); }
        }
        if (errors.length) throw new AggregateError(errors, 'Admin fixture cleanup failed');
    }

    async function startService(service, extraEnv) {
        const directory = join(root, 'services', service);
        const serviceRequire = createRequire(join(directory, 'package.json'));
        const schema = 'admin_test_' + randomBytes(8).toString('hex');
        const url = new URL(database);
        url.searchParams.set('schema', schema);
        const temporary = mkdtempSync(join(directory, 'node_modules', '.admin-prisma-'));
        cleanup.push(() => rmSync(temporary, { recursive: true, force: true }));

        const source = readFileSync(join(directory, 'prisma/schema.prisma'), 'utf8');
        const schemaFile = join(temporary, 'schema.prisma');
        writeFileSync(schemaFile, source.replace('generator client {', 'generator client {\n  output = "./client"'));
        const env = { ...process.env, DATABASE_URL: url.href, PRISMA_GENERATE_SKIP_AUTOINSTALL: '1' };
        const prisma = serviceRequire.resolve('prisma/build/index.js');
        function runPrisma(...args) {
            execFileSync(process.execPath, [prisma, ...args], {
                cwd: directory, env, stdio: 'pipe', timeout: 60_000,
            });
        }
        runPrisma('generate', '--schema', schemaFile);
        const generatedClient = join(temporary, 'client');
        const { PrismaClient } = require(generatedClient);
        const db = new PrismaClient({ datasourceUrl: url.href });
        cleanup.push(async () => {
            try {
                await db.$executeRawUnsafe('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
            } finally {
                await db.$disconnect();
            }
        });
        runPrisma('migrate', 'deploy');

        const child = fork(join(__dirname, 'admin-server.cjs'), [service], {
            cwd: directory,
            env: { ...env, ...extraEnv, NODE_ENV: 'test', TEST_PRISMA_CLIENT: generatedClient },
        });
        const exited = once(child, 'exit');
        cleanup.push(async () => {
            child.kill();
            await exited;
        });
        const [{ port }] = await Promise.race([
            once(child, 'message', { signal: AbortSignal.timeout(20_000) }),
            exited.then(([code]) => { throw new Error(service + ' stopped during startup (' + code + ')'); }),
        ]);
        return { db, url: 'http://127.0.0.1:' + port, require: serviceRequire };
    }

    try {
        const auth = await startService('auth-service', {
            JWT_SECRET: randomBytes(32).toString('hex'),
            GOOGLE_CLIENT_ID: 'admin-test-google-client',
            GOOGLE_CLIENT_SECRET: 'admin-test-google-secret',
        });
        const main = await startService('main-api', {
            AUTH_SERVICE_URL: auth.url,
            STRIPE_SECRET_KEY: 'sk_test_admin_suite',
        });
        const passwordHash = await auth.require('bcryptjs').hash(fixturePassword, 4);
        async function seedAccount(name, role) {
            const email = name.toLowerCase().replaceAll(' ', '.') + '@example.test';
            const user = await auth.db.user.create({
                data: {
                    email, passwordHash, isVerified: true,
                    roles: { create: { role: { connectOrCreate: { where: { name: role }, create: { name: role } } } } },
                },
            });
            await main.db.userProfile.create({ data: { userId: user.id, name, email } });
            return { id: user.id, email };
        }
        async function seedListing(sellerId, title) {
            return main.db.asset.create({
                data: { sellerId, title, category: 'IMAGE', listingType: 'TRADITIONAL', status: 'PUBLISHED' },
            });
        }
        return { auth, main, seedAccount, seedListing, close };
    } catch (error) {
        try { await close(); } catch (cleanupError) {
            throw new AggregateError([error, cleanupError], 'Admin fixture setup and cleanup failed');
        }
        throw error;
    }
}

module.exports = { fixturePassword, startAdminStack };
