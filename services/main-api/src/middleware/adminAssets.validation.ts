import { AssetStatus } from "@pasarpixel/main-client";
import type { NextFunction, Request, Response } from "express";

export function validateListAdminAssets(req: Request, res: Response, next: NextFunction) {
    const status = req.query.status;
    const search = req.query.search;
    const page = Number(req.query.page ?? 1);
    if (!Number.isSafeInteger(page) || page < 1 || page > 1_000_000
        || (status !== undefined && (typeof status !== "string" || !Object.values(AssetStatus).includes(status as AssetStatus)))
        || (search !== undefined && (typeof search !== "string" || search.length > 200))) {
        res.status(400).json({ error: "Invalid asset filters" });
        return;
    }
    res.locals.input = { status, search, page };
    next();
}

export function validateTakeDownAdminAsset(req: Request, res: Response, next: NextFunction) {
    const assetId = Number(req.params.id);
    const reason = req.body?.reason;
    if (typeof req.params.id !== "string" || !/^[1-9]\d*$/.test(req.params.id) || assetId > 2_147_483_647) {
        res.status(400).json({ error: "Invalid asset id" });
        return;
    }
    if (typeof reason !== "string" || !reason.trim() || reason.trim().length > 2000) {
        res.status(400).json({ error: "A takedown reason of 1–2000 characters is required" });
        return;
    }
    res.locals.input = { assetId, reason };
    next();
}
