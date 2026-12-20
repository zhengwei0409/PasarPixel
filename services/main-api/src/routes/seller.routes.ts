import { Router } from "express";
import { getDashboard, getRecentOrders } from "../controllers/seller.controller";
import { getSellerStripeStatus, startSellerStripeOnboarding } from "../controllers/sellerStripe.controller";
import { authenticate, requireRole } from "../middleware/auth.middleware";
import { validateGetRecentOrders } from "../middleware/seller.validation";

const router = Router();

router.use(authenticate, requireRole("SELLER"));

router.get("/dashboard", getDashboard);
router.get("/orders", validateGetRecentOrders, getRecentOrders);
router.get("/stripe/status", getSellerStripeStatus);
router.post("/stripe/onboarding", startSellerStripeOnboarding);

export default router;
