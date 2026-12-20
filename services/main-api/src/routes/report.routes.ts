import { Router } from "express";
import { createReport, listReports, resolveReport } from "../controllers/report.controller";
import { authenticate, requireRole } from "../middleware/auth.middleware";
import { validateCreateReport, validateResolveReport } from "../middleware/report.validation";

const router = Router();

router.post("/", authenticate, validateCreateReport, createReport);
router.get("/", authenticate, requireRole("ADMIN"), listReports);
router.patch("/:id/resolve", authenticate, requireRole("ADMIN"), validateResolveReport, resolveReport);

export default router;
