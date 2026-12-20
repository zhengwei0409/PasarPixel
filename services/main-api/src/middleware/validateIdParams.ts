import type { RequestHandler } from "express";

// Use on routes where every path parameter is a positive PostgreSQL Int ID.
export const validateIdParams: RequestHandler = (req, res, next) => {
    for (const [name, value] of Object.entries(req.params)) {
        if (typeof value !== "string" || !/^[1-9]\d*$/.test(value) || Number(value) > 2_147_483_647) {
            res.status(400).json({ error: `Invalid ${name}` });
            return;
        }
    }
    next();
};
