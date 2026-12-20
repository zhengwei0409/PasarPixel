import { Router } from "express";
import { createCheckoutSession, verifyCheckout } from "../controllers/checkout.controller";
import { authenticate, requireRole } from "../middleware/auth.middleware";
import { validateCreateCheckoutSession, validateVerifyCheckout } from "../middleware/checkout.validation";

const router = Router();

router.use(authenticate, requireRole("BUYER"));

router.post("/", validateCreateCheckoutSession, createCheckoutSession);
router.get("/verify/:orderId", validateVerifyCheckout, verifyCheckout);

export default router;
