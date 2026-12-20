import { Router } from "express";
import {
    approveApplication,
    getApplication,
    getIdDocumentDownloadUrl,
    getIdDocumentUploadUrl,
    getMyApplication,
    listApplications,
    reinstateSeller,
    rejectApplication,
    revokeSeller,
    submitApplication,
} from "../controllers/sellerApplication.controller";
import { authenticate, requireRole } from "../middleware/auth.middleware";
import {
    validateGetApplication,
    validateGetIdDocumentDownloadUrl,
    validateGetIdDocumentUploadUrl,
    validateListApplications,
    validateRejectApplication,
    validateRevokeSeller,
    validateSubmitApplication,
} from "../middleware/sellerApplication.validation";
import { validateIdParams } from "../middleware/validateIdParams";

const router = Router();

router.post("/", authenticate, validateSubmitApplication, submitApplication);
router.post("/id-document/upload-url", authenticate, validateGetIdDocumentUploadUrl, getIdDocumentUploadUrl);
router.get("/me", authenticate, getMyApplication);

router.get("/", authenticate, requireRole("ADMIN"), validateListApplications, listApplications);
router.get("/:id", authenticate, requireRole("ADMIN"), validateIdParams, validateGetApplication, getApplication);
router.get("/:id/id-document", authenticate, requireRole("ADMIN"), validateIdParams, validateGetIdDocumentDownloadUrl, getIdDocumentDownloadUrl);
router.patch("/:id/approve", authenticate, requireRole("ADMIN"), validateIdParams, approveApplication);
router.patch("/:id/reject", authenticate, requireRole("ADMIN"), validateIdParams, validateRejectApplication, rejectApplication);
router.post("/sellers/:userId/revoke", authenticate, requireRole("ADMIN"), validateIdParams, validateRevokeSeller, revokeSeller);
router.post("/sellers/:userId/reinstate", authenticate, requireRole("ADMIN"), validateIdParams, reinstateSeller);

export default router;
