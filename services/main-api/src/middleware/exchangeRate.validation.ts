import type { NextFunction, Request, Response } from "express";

const SUPPORTED = ["USD", "MYR"];

export function validateGetExchangeRate(req: Request, res: Response, next: NextFunction) {
    const from = String(req.query.from ?? "").toUpperCase();
    const to = String(req.query.to ?? "").toUpperCase();

    if (!SUPPORTED.includes(from) || !SUPPORTED.includes(to)) {
        res.status(400).json({ error: `from/to must be one of ${SUPPORTED.join(", ")}` });
        return;
    }
    res.locals.input = { from, to };
    next();
}
