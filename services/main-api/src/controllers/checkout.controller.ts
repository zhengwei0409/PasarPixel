import type { Request, Response } from "express";
import { checkoutService } from "../services/checkout.service";

const service = checkoutService();

export async function createCheckoutSession(_req: Request, res: Response) {
    const result = await service.createCheckoutSession(res.locals.input);
    res.json(result);
}

export async function handleWebhook(_req: Request, res: Response) {
    const result = await service.handleWebhook(res.locals.input);
    res.json(result);
}

export async function verifyCheckout(_req: Request, res: Response) {
    const result = await service.verifyCheckout(res.locals.input);
    res.json(result);
}
