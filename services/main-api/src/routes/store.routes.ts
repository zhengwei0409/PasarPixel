import { Router } from "express";
import {
    getMyStore,
    getStore,
    getStoreAssets,
    getStoreImageUploadUrl,
    updateMyStore,
    updateStoreImage,
} from "../controllers/store.controller";
import { authenticate, requireRole } from "../middleware/auth.middleware";
import {
    validateGetStore,
    validateGetStoreAssets,
    validateGetStoreImageUploadUrl,
    validateUpdateMyStore,
    validateUpdateStoreImage,
} from "../middleware/store.validation";

const router = Router();

// Seller-owned routes first so "me" isn't captured by the :sellerId param.
router.get("/me", authenticate, requireRole("SELLER"), getMyStore);
router.patch("/me", authenticate, requireRole("SELLER"), validateUpdateMyStore, updateMyStore);
router.post("/me/:kind/upload-url", authenticate, requireRole("SELLER"), validateGetStoreImageUploadUrl, getStoreImageUploadUrl);
router.patch("/me/:kind", authenticate, requireRole("SELLER"), validateUpdateStoreImage, updateStoreImage);

// Public shop profile.
router.get("/:sellerId", validateGetStore, getStore);
router.get("/:sellerId/assets", validateGetStoreAssets, getStoreAssets);

export default router;
