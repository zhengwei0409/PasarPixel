import type { NextFunction, Request, Response } from "express";

export function validateCreateReport(req: Request, res: Response, next: NextFunction) {
    if (req.user!.roles.includes("ADMIN")) {
        res.status(403).json({ error: "Admins cannot report assets." });
        return;
    }
    const userId = req.user!.userId;

    const { assetId, reason } = req.body;
    if (!Number.isInteger(assetId)) {
        res.status(400).json({ error: "assetId must be an integer" });
        return;
    }
    if (typeof reason !== "string" || reason.trim().length === 0) {
        res.status(400).json({ error: "reason is required" });
        return;
    }
    res.locals.input = { userId, assetId, reason };
    next();
}

export function validateResolveReport(req: Request, res: Response, next: NextFunction) {
    const rawId = req.params.id;
    const reportId = Number(rawId);
    if (typeof rawId !== "string" || !/^[1-9][0-9]*$/.test(rawId) || reportId > 2_147_483_647) {
        res.status(400).json({ error: "Invalid report id" });
        return;
    }

    const { action, reason } = req.body ?? {};
    if (action !== "take_down" && action !== "dismiss") {
        res.status(400).json({ error: "action must be 'take_down' or 'dismiss'" });
        return;
    }
    // A takedown must explain itself: the reason is shown to the seller.
    if (action === "take_down" && (typeof reason !== "string" || reason.trim().length === 0)) {
        res.status(400).json({ error: "reason is required to take down a listing" });
        return;
    }
    res.locals.input = { reportId, action, reason };
    next();
}
