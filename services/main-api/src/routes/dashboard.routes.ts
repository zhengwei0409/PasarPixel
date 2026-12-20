import { Router } from "express";
import { listAdminTransactions } from "../controllers/adminTransactions.controller";
import { getDashboardStats } from "../controllers/dashboard.controller";
import { validateListAdminAssets, validateTakeDownAdminAsset } from "../middleware/adminAssets.validation";
import { validateListAdminTransactions } from "../middleware/adminTransactions.validation";
import { authenticate, requireRole } from "../middleware/auth.middleware";

import { listAdminAssets, takeDownAdminAsset } from "../controllers/adminAssets.controller";

const router = Router();

router.patch("/assets/:id/take-down", authenticate, requireRole("ADMIN"), validateTakeDownAdminAsset, takeDownAdminAsset);

router.get("/assets", authenticate, requireRole("ADMIN"), validateListAdminAssets, listAdminAssets);

router.get("/stats", authenticate, requireRole("ADMIN"), getDashboardStats);
router.get("/transactions", authenticate, requireRole("ADMIN"), validateListAdminTransactions, listAdminTransactions);

export default router;
