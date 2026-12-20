import { Router } from "express";
import { addToCart, getCart, removeFromCart, updateCartItemLicense } from "../controllers/cart.controller";
import { authenticate, requireRole } from "../middleware/auth.middleware";
import {
    validateAddToCart,
    validateRemoveFromCart,
    validateUpdateCartItemLicense,
} from "../middleware/cart.validation";

const router = Router();

router.use(authenticate, requireRole("BUYER"));

router.get("/", getCart);
router.post("/", validateAddToCart, addToCart);
router.patch("/:id", validateUpdateCartItemLicense, updateCartItemLicense);
router.delete("/:id", validateRemoveFromCart, removeFromCart);

export default router;
