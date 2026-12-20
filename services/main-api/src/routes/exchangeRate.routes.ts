import { Router } from "express";
import { getExchangeRate } from "../controllers/exchangeRate.controller";
import { validateGetExchangeRate } from "../middleware/exchangeRate.validation";

const router = Router();

// Public — no auth. Prices are shown to anonymous visitors too.
router.get("/", validateGetExchangeRate, getExchangeRate);

export default router;
