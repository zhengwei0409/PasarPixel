import type { Request, Response } from "express";
import { adminAssetsService } from "../services/adminAssets.service";

const service = adminAssetsService();

export async function listAdminAssets(_req: Request, res: Response) {
    const result = await service.listAdminAssets(res.locals.input);
    res.json(result);
}

export async function takeDownAdminAsset(_req: Request, res: Response) {
    const result = await service.takeDownAdminAsset(res.locals.input);
    res.json(result);
}
