import { Router } from "express";
import {
    downloadOrderZip,
    getCertificate,
    getDownloadUrl,
    getMyOrderById,
    getMyOrders,
    getReceipt,
    verifyLicense,
} from "../controllers/orders.controller";
import { authenticate, requireRole } from "../middleware/auth.middleware";
import {
    validateDownloadOrderZip,
    validateGetCertificate,
    validateGetDownloadUrl,
    validateGetMyOrderById,
    validateGetReceipt,
    validateVerifyLicense,
} from "../middleware/orders.validation";

const router = Router();

// Public: anyone can verify a licence key on the /verify page — no JWT (FR-3.5).
// Kept above the authenticate middleware and on its own /verify/ path so it
// doesn't collide with the GET /:id route below.
router.get("/verify/:licenseKey", validateVerifyLicense, verifyLicense);

// Public: authorised by a signed token in the query string, not JWT, because the
// browser hits this as a plain download link that can't carry an auth header.
router.get("/:id/download", validateDownloadOrderZip, downloadOrderZip);

router.use(authenticate, requireRole("BUYER"));

router.get("/", getMyOrders);
router.get("/:id", validateGetMyOrderById, getMyOrderById);
router.get("/:id/download-url", validateGetDownloadUrl, getDownloadUrl);
router.get("/:id/items/:itemId/certificate", validateGetCertificate, getCertificate);
router.get("/:id/receipt", validateGetReceipt, getReceipt);

export default router;
