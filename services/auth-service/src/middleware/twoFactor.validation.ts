import type { NextFunction, Response } from "express";
import type { AuthedRequest } from "./requireAuth";

export function validateEnableTwoFactor(req: AuthedRequest, res: Response, next: NextFunction) {
    const userId = req.userId!;
    const { code } = req.body;

    // otplib throws on non-6-digit input, so reject the wrong shape up front.
    if (!code || !/^\d{6}$/.test(code)) {
        res.status(400).json({ error: "Enter the 6-digit code from your app" });
        return;
    }
    res.locals.input = { userId, code };
    next();
}
