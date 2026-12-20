import type { NextFunction, Request, Response } from "express";

export function validateDeleteUser(req: Request, res: Response, next: NextFunction) {
    const targetUserId = Number(req.params.userId);
    const requester = req.user!;
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";

    if (typeof req.params.userId !== "string" || !/^[1-9]\d*$/.test(req.params.userId) || targetUserId > 2_147_483_647) {
        res.status(400).json({ error: "Invalid user ID" });
        return;
    }

    if (requester.userId === targetUserId) {
        res.status(400).json({ error: "You cannot delete your own account" });
        return;
    }

    if (!reason) {
        res.status(400).json({ error: "A reason is required to delete a user" });
        return;
    }
    res.locals.input = { targetUserId, requester, reason };
    next();
}
