import type { NextFunction, Request, Response } from "express";

export function validateGetNftContent(req: Request, res: Response, next: NextFunction) {
    const hash = String(req.params.hash);
    if (!/^[a-f0-9]{64}$/.test(hash)) { res.status(404).end(); return; }
    res.locals.input = { hash };
    next();
}

export function validateGetMintEligibility(req: Request, res: Response, next: NextFunction) {
    const assetId = Number(req.params.id);
    if (!Number.isSafeInteger(assetId) || assetId <= 0) { res.status(400).json({ error: "Invalid asset id" }); return; }
    res.locals.input = { assetId };
    next();
}

export const validateGetMintSnapshot = validateGetMintEligibility;
