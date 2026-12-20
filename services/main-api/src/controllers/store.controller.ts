import type { Request, Response } from "express";
import { storeService } from "../services/store.service";

const service = storeService();

export async function getStore(_req: Request, res: Response) {
    const result = await service.getStore(res.locals.input);
    res.json(result);
}

export async function getStoreAssets(_req: Request, res: Response) {
    const result = await service.getStoreAssets(res.locals.input);
    res.json(result);
}

export async function getMyStore(req: Request, res: Response) {
    const result = await service.getMyStore(req.user!.userId);
    res.json(result);
}

export async function updateMyStore(_req: Request, res: Response) {
    const result = await service.updateMyStore(res.locals.input);
    res.json(result);
}

export async function getStoreImageUploadUrl(_req: Request, res: Response) {
    const result = await service.getStoreImageUploadUrl(res.locals.input);
    res.json(result);
}

export async function updateStoreImage(_req: Request, res: Response) {
    const result = await service.updateStoreImage(res.locals.input);
    res.json(result);
}
