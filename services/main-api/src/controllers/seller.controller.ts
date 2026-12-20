import type { Request, Response } from "express";
import { sellerService } from "../services/seller.service";

const service = sellerService();

export async function getDashboard(req: Request, res: Response) {
    const result = await service.getDashboard(req.user!.userId);
    res.json(result);
}

export async function getRecentOrders(req: Request, res: Response) {
    const result = await service.getRecentOrders(res.locals.input, req.user!.userId);
    res.set("Cache-Control", "no-store");
    res.json(result);
}
