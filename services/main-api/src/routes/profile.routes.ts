import { Router } from "express";
import {
    deleteAvatar,
    getAvatarUploadUrl,
    getMyProfile,
    updateAvatar,
    updateMyProfile,
} from "../controllers/profile.controller";
import { authenticate } from "../middleware/auth.middleware";
import {
    validateGetAvatarUploadUrl,
    validateUpdateAvatar,
    validateUpdateMyProfile,
} from "../middleware/profile.validation";

const router = Router();

router.get("/me", authenticate, getMyProfile);
router.patch("/me", authenticate, validateUpdateMyProfile, updateMyProfile);
router.post("/avatar/upload-url", authenticate, validateGetAvatarUploadUrl, getAvatarUploadUrl);
router.patch("/avatar", authenticate, validateUpdateAvatar, updateAvatar);
router.delete("/avatar", authenticate, deleteAvatar);

export default router;
