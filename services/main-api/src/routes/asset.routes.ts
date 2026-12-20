import { validateIdParams } from "../middleware/validateIdParams";
import { Router } from "express";
import { purchaseSource } from "../controllers/blockchainCheckout.controller";
import { authenticate, requireRole } from "../middleware/auth.middleware";
import { createAsset, reuseGlbPreview, updateAsset, getUploadUrl, registerFile, deleteFile, getAssetById, getAssetForReview, getAssetFileDownloadUrl, getMyAssets, getPendingReviewAssets, submitForReview, approveAsset, rejectAsset, deleteOrTakeDownAsset, cancelSubmission, reopenRejected, browseAssets, getPublicAssetById, getRelatedAssets } from "../controllers/asset.controller";
import { getAssetReviews, upsertReview, deleteReview, getReviewEligibility, upsertSellerReply } from "../controllers/review.controller";
import { getNftContent, getMintEligibility, getMintSnapshot } from "../controllers/nftSnapshot.controller";

const router = Router();
router.get("/:id/purchase-source", purchaseSource);

router.get("/nft-content/:hash", getNftContent);
router.get("/:id/mint-eligibility", getMintEligibility);
router.post("/:id/mint-snapshot", authenticate, requireRole("SELLER"), getMintSnapshot);

router.get("/browse", browseAssets);
router.get("/browse/:id", getPublicAssetById);
router.get("/browse/:id/related", getRelatedAssets);
router.get("/:id/reviews", getAssetReviews);
router.get("/:id/reviews/eligibility", authenticate, getReviewEligibility);
router.put("/:id/reviews/:reviewId/reply", authenticate, requireRole("SELLER"), upsertSellerReply);
router.post("/:id/reviews", authenticate, upsertReview);
router.delete("/:id/reviews", authenticate, deleteReview);
router.post("/", authenticate, requireRole("SELLER"), createAsset);
router.patch("/:id", authenticate, requireRole("SELLER"), updateAsset);
router.get("/mine", authenticate, requireRole("SELLER"), getMyAssets);
router.get("/pending-review", authenticate, requireRole("ADMIN"), getPendingReviewAssets);
router.get("/:id/review", authenticate, requireRole("ADMIN"), validateIdParams, getAssetForReview);
router.get("/:id/files/:fileId/download-url", authenticate, requireRole("ADMIN"), validateIdParams, getAssetFileDownloadUrl);
router.get("/:id", authenticate, getAssetById);
router.post("/:id/upload-url", authenticate, requireRole("SELLER"), getUploadUrl);
router.post("/:id/files", authenticate, requireRole("SELLER"), registerFile);
router.post("/:id/files/:fileId/glb-preview", authenticate, requireRole("SELLER"), reuseGlbPreview);
router.delete("/:id/files/:fileId", authenticate, requireRole("SELLER"), deleteFile);
router.post("/:id/submit", authenticate, requireRole("SELLER"), submitForReview);
router.patch("/:id/approve", authenticate, requireRole("ADMIN"), validateIdParams, approveAsset);
router.patch("/:id/reject", authenticate, requireRole("ADMIN"), validateIdParams, rejectAsset);
router.delete("/:id", authenticate, requireRole("SELLER"), deleteOrTakeDownAsset);
router.post("/:id/cancel-submission", authenticate, requireRole("SELLER"), cancelSubmission);
router.post("/:id/reopen", authenticate, requireRole("SELLER"), reopenRejected);

export default router;
