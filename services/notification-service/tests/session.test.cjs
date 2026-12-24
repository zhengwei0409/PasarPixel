const { authenticate } = require('../dist/services/notification-service/src/middleware/auth.middleware');
require('../../../tests/support/session-check.cjs')(authenticate);
