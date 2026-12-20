import type { Request, Response } from "express";
import { sellerStripeService } from "../services/sellerStripe.service";

const service = sellerStripeService();

export async function getSellerStripeStatus(req: Request, res: Response) {
    res.set("Cache-Control", "no-store");
    const result = await service.getSellerStripeStatus(req.user!.userId);
    res.json(result);
}

export async function startSellerStripeOnboarding(req: Request, res: Response) {
    res.set("Cache-Control", "no-store");
    const result = await service.startSellerStripeOnboarding(req.user!.userId);
    res.json(result);
}
