import type { NextFunction, Request, Response } from "express";
import { validInternalToken } from "../lib/blockchain";

export function validatePurchaseSource(req: Request, res: Response, next: NextFunction) {
    if (!validInternalToken(req.headers["x-internal-token"])) { res.status(401).end(); return; }
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) { res.status(400).end(); return; }
    res.locals.input = { id };
    next();
}

export function validateFulfillBlockchainPurchase(req: Request, res: Response, next: NextFunction) {
    if (!validInternalToken(req.headers["x-internal-token"])) { res.status(401).end(); return; }
    next();
}
