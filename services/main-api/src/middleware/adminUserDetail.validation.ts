import type { NextFunction, Request, Response } from "express";

export function validateGetAdminUserDetail(req: Request, res: Response, next: NextFunction) {
    const rawId = req.params.userId;
    const userId = Number(rawId);
    if (typeof rawId !== "string" || !/^[1-9][0-9]*$/.test(rawId) || userId > 2_147_483_647) {
        res.status(400).json({ error: "Invalid user ID" });
        return;
    }
    const rawPage = req.query.activityPage;
    const activityPage = rawPage === undefined ? 1 : Number(rawPage);
    if (rawPage !== undefined && (
        typeof rawPage !== "string" || !/^[1-9][0-9]*$/.test(rawPage) || !Number.isSafeInteger(activityPage)
    )) {
        res.status(400).json({ error: "Invalid activity page" });
        return;
    }
    res.locals.input = { userId, activityPage };
    next();
}
