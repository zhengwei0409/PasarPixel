import { Router } from "express";
import {
    approveAsset,
    browseAssets,
    cancelSubmission,
    createAsset,
    deleteFile,
    deleteOrTakeDownAsset,
    getAssetById,
    getAssetFileDownloadUrl,
    getAssetForReview,
    getMyAssets,
    getPendingReviewAssets,
    getPublicAssetById,
    getRelatedAssets,
    getUploadUrl,
    registerFile,
    rejectAsset,
    reopenRejected,
    reuseGlbPreview,
    submitForReview,
    updateAsset,
} from "../controllers/asset.controller";
import { purchaseSource } from "../controllers/blockchainCheckout.controller";
import { getMintEligibility, getMintSnapshot, getNftContent } from "../controllers/nftSnapshot.controller";
import {
    deleteReview,
    getAssetReviews,
    getReviewEligibility,
    upsertReview,
    upsertSellerReply,
} from "../controllers/review.controller";
import {
    validateCreateAsset,
    validateGetPublicAssetById,
    validateGetRelatedAssets,
    validateGetUploadUrl,
    validateRegisterFile,
    validateRejectAsset,
    validateReuseGlbPreview,
} from "../middleware/asset.validation";
import { authenticate, requireRole } from "../middleware/auth.middleware";
import { validatePurchaseSource } from "../middleware/blockchainCheckout.validation";
import {
    validateGetMintEligibility,
    validateGetMintSnapshot,
    validateGetNftContent,
} from "../middleware/nftSnapshot.validation";
import {
    validateDeleteReview,
    validateGetAssetReviews,
    validateGetReviewEligibility,
    validateUpsertReview,
    validateUpsertSellerReply,
} from "../middleware/review.validation";
import { validateIdParams } from "../middleware/validateIdParams";

const router = Router();
router.get("/:id/purchase-source", validatePurchaseSource, purchaseSource);

router.get("/nft-content/:hash", validateGetNftContent, getNftContent);
router.get("/:id/mint-eligibility", validateGetMintEligibility, getMintEligibility);
router.post("/:id/mint-snapshot", authenticate, requireRole("SELLER"), validateGetMintSnapshot, getMintSnapshot);

router.get("/browse", browseAssets);
router.get("/browse/:id", validateGetPublicAssetById, getPublicAssetById);
router.get("/browse/:id/related", validateGetRelatedAssets, getRelatedAssets);
router.get("/:id/reviews", validateGetAssetReviews, getAssetReviews);
router.get("/:id/reviews/eligibility", authenticate, validateGetReviewEligibility, getReviewEligibility);
router.put("/:id/reviews/:reviewId/reply", authenticate, requireRole("SELLER"), validateUpsertSellerReply, upsertSellerReply);
router.post("/:id/reviews", authenticate, validateUpsertReview, upsertReview);
router.delete("/:id/reviews", authenticate, validateDeleteReview, deleteReview);
router.post("/", authenticate, requireRole("SELLER"), validateCreateAsset, createAsset);
router.patch("/:id", authenticate, requireRole("SELLER"), updateAsset);
router.get("/mine", authenticate, requireRole("SELLER"), getMyAssets);
router.get("/pending-review", authenticate, requireRole("ADMIN"), getPendingReviewAssets);
router.get("/:id/review", authenticate, requireRole("ADMIN"), validateIdParams, getAssetForReview);
router.get("/:id/files/:fileId/download-url", authenticate, requireRole("ADMIN"), validateIdParams, getAssetFileDownloadUrl);
router.get("/:id", authenticate, getAssetById);
router.post("/:id/upload-url", authenticate, requireRole("SELLER"), validateGetUploadUrl, getUploadUrl);
router.post("/:id/files", authenticate, requireRole("SELLER"), validateRegisterFile, registerFile);
router.post("/:id/files/:fileId/glb-preview", authenticate, requireRole("SELLER"), validateReuseGlbPreview, reuseGlbPreview);
router.delete("/:id/files/:fileId", authenticate, requireRole("SELLER"), deleteFile);
router.post("/:id/submit", authenticate, requireRole("SELLER"), submitForReview);
router.patch("/:id/approve", authenticate, requireRole("ADMIN"), validateIdParams, approveAsset);
router.patch("/:id/reject", authenticate, requireRole("ADMIN"), validateIdParams, validateRejectAsset, rejectAsset);
router.delete("/:id", authenticate, requireRole("SELLER"), deleteOrTakeDownAsset);
router.post("/:id/cancel-submission", authenticate, requireRole("SELLER"), cancelSubmission);
router.post("/:id/reopen", authenticate, requireRole("SELLER"), reopenRejected);

export default router;
