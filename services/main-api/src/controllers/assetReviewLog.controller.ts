import type { Request, Response } from "express";
import { assetReviewLogService } from "../services/assetReviewLog.service";

const service = assetReviewLogService();

export async function listAssetReviewLogs(_req: Request, res: Response) {
    const result = await service.listAssetReviewLogs();
    res.json(result);
}
