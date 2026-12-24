const { authenticate } = require('../dist/services/main-api/src/middleware/auth.middleware');
require('../../../tests/support/session-check.cjs')(authenticate);
