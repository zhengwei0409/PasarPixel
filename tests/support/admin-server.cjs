const { createRequire } = require('node:module');
const { resolve } = require('node:path');

const serviceRequire = createRequire(resolve('package.json'));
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
