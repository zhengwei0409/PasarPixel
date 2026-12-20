import { Router } from "express";
import { exportActivityLogs, listActivityLogs } from "../controllers/activityLog.controller";
import { validateExportActivityLogs, validateListActivityLogs } from "../middleware/activityLog.validation";
import { authenticate, requireRole } from "../middleware/auth.middleware";
import assetReviewLogRoutes from "./assetReviewLog.routes";
import roleLogRoutes from "./roleLog.routes";

// All admin log feeds live under one prefix (/logs). Add future log types here.
const router = Router();

router.use("/roles", roleLogRoutes);
router.use("/asset-reviews", assetReviewLogRoutes);
router.get("/activity", authenticate, requireRole("ADMIN"), validateListActivityLogs, listActivityLogs);
router.get("/activity/export", authenticate, requireRole("ADMIN"), validateExportActivityLogs, exportActivityLogs);

export default router;
