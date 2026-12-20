import type { Request, Response } from "express";
import { cartService } from "../services/cart.service";

const service = cartService();

export async function getCart(req: Request, res: Response) {
    const result = await service.getCart(req.user!.userId);
    res.json(result);
}

export async function addToCart(_req: Request, res: Response) {
    const result = await service.addToCart(res.locals.input);
    res.status(201).json(result);
}

export async function updateCartItemLicense(_req: Request, res: Response) {
    const result = await service.updateCartItemLicense(res.locals.input);
    res.json(result);
}

export async function removeFromCart(_req: Request, res: Response) {
    await service.removeFromCart(res.locals.input);
    res.status(204).send();
}
