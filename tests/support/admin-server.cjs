const { createRequire, registerHooks } = require('node:module');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const serviceRequire = createRequire(resolve('package.json'));
const clientUrl = pathToFileURL(resolve(process.env.TEST_PRISMA_CLIENT, 'index.js')).href;

// Auth and Main API can share the default generated client under pnpm.
// Each test process uses the client generated from its own service's schema.
registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier === '@prisma/client') return { url: clientUrl, format: 'commonjs', shortCircuit: true };
        return nextResolve(specifier, context);
    },
});
serviceRequire('ts-node/register/transpile-only');

if (process.argv[2] === 'main-api') {
    // Keep seller notifications in the test process instead of publishing to RabbitMQ.
    const publisher = serviceRequire('./src/lib/publisher.ts');
    publisher.publishUserDeleted = async () => {};
    publisher.publishAssetRemoved = async () => {};
    publisher.publishSellerApproved = async () => {};
    publisher.publishSellerRejected = async () => {};
    publisher.publishSellerRevoked = async () => {};
    publisher.publishSellerReinstated = async () => {};
    publisher.publishAssetApproved = async () => {};
    publisher.publishAssetRejected = async () => {};
}

const app = serviceRequire('./src/app.ts').default;
const server = app.listen(0, '127.0.0.1', () => {
    process.send({ port: server.address().port });
});

process.on('disconnect', () => server.close());
