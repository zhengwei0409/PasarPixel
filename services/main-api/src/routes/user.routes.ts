import { Router } from "express";
import { getAdminUserDetail } from "../controllers/adminUserDetail.controller";
import { deleteUser, listUsers } from "../controllers/user.controller";
import { validateGetAdminUserDetail } from "../middleware/adminUserDetail.validation";
import { authenticate, requireRole } from "../middleware/auth.middleware";
import { validateDeleteUser } from "../middleware/user.validation";

const router = Router();

router.get("/", authenticate, requireRole("ADMIN"), listUsers);
router.get("/:userId", authenticate, requireRole("ADMIN"), validateGetAdminUserDetail, getAdminUserDetail);
router.delete("/:userId", authenticate, requireRole("ADMIN"), validateDeleteUser, deleteUser);

export default router;
