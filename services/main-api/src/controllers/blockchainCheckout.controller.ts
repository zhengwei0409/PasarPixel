import type { Request, Response } from "express";
import { blockchainCheckoutService } from "../services/blockchainCheckout.service";

const service = blockchainCheckoutService();

export async function purchaseSource(_req: Request, res: Response) {
    res.set("Cache-Control", "no-store");
    const result = await service.purchaseSource(res.locals.input);
    res.json(result);
}

export async function fulfillBlockchainPurchase(req: Request, res: Response) {
    const result = await service.fulfillBlockchainPurchase(String(req.params.reference));
    res.json(result);
}
