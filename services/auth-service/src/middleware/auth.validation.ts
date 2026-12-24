import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { ACCOUNT_MODERATION_REASON_LIMIT } from "../../../../shared/types/adminAccount";
import { validInternalToken } from "../../../../shared/utils/internalAuth";
import { readAccessToken, type AuthedRequest } from "./requireAuth";

export function validateGetAdminAccount(req: AuthedRequest, res: Response, next: NextFunction) {
    const rawId = req.params.userId;
    const userId = Number(rawId);
    if (typeof rawId !== "string" || !/^[1-9][0-9]*$/.test(rawId) || userId > 2_147_483_647) {
        res.status(400).json({ error: "Invalid user ID" });
        return;
    }
    res.locals.input = { userId };
    next();
}

export function validateUpdateAccountSuspension(req: AuthedRequest, res: Response, next: NextFunction) {
    const adminId = req.userId!;

    const rawId = req.params.userId;
    const userId = Number(rawId);
    if (typeof rawId !== "string" || !/^[1-9][0-9]*$/.test(rawId) || userId > 2_147_483_647) {
        res.status(400).json({ error: "Invalid user ID" });
        return;
    }
    if (userId === adminId) {
        res.status(400).json({ error: "You cannot change the suspension of your own account" });
        return;
    }

    const { suspended } = req.body ?? {};
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
    if (typeof suspended !== "boolean" || !reason || reason.length > ACCOUNT_MODERATION_REASON_LIMIT) {
        res.status(400).json({ error: `Choose Suspend or Unsuspend and provide a reason of 1–${ACCOUNT_MODERATION_REASON_LIMIT} characters.` });
        return;
    }
    res.locals.input = { adminId, userId, suspended, reason };
    next();
}

export function validateChangePassword(req: AuthedRequest, res: Response, next: NextFunction) {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== "string" || !currentPassword || typeof newPassword !== "string") {
        res.status(400).json({ error: "Current and new passwords are required" });
        return;
    }
    if (newPassword.length < 8 || Buffer.byteLength(newPassword, "utf8") > 72) {
        res.status(400).json({ error: "New password must be at least 8 characters and at most 72 bytes" });
        return;
    }
    res.locals.input = { currentPassword, newPassword };
    next();
}

export function validateRegister(req: Request, res: Response, next: NextFunction) {
    const { email, password } = req.body;

    if (!email || !password) {
        res.status(400).json({ error: "Email and password are required" });
        return;
    }
    res.locals.input = { email, password };
    next();
}

export function validateLogin(req: Request, res: Response, next: NextFunction) {
    const { email, password, rememberMe = false } = req.body;

    if (typeof rememberMe !== "boolean") {
        res.status(400).json({ error: "Remember me must be a boolean" });
        return;
    }

    if (!email || !password) {
        res.status(400).json({ error: "Email and password are required" });
        return;
    }
    res.locals.input = { email, password, rememberMe };
    next();
}

export function validateVerifyLogin(req: Request, res: Response, next: NextFunction) {
    const { tempToken, code } = req.body ?? {};

    if (typeof tempToken !== "string" || !tempToken || typeof code !== "string" || !code) {
        res.status(400).json({ error: "Temp token and code are required" });
        return;
    }

    // The temp token must be valid, unexpired, and carry our 2fa marker —
    // a normal access token must not be accepted here.
    let userId: number;
    let sessionVersion: number;
    let rememberMe = false;
    try {
        const payload = jwt.verify(tempToken, process.env.JWT_SECRET!) as unknown as {
            sub: number;
            purpose?: string;
            rememberMe?: boolean;
            sessionVersion?: number;
        };
        if (payload.purpose !== "2fa" || !Number.isSafeInteger(payload.sub) || payload.sub <= 0) {
            res.status(401).json({ error: "Invalid token" });
            return;
        }
        userId = payload.sub;
        sessionVersion = payload.sessionVersion ?? 0;
        rememberMe = payload.rememberMe === true;
    } catch {
        res.status(401).json({
            error: "Your sign-in session has expired. Please sign in again.",
            code: "TWO_FACTOR_CHALLENGE_EXPIRED",
        });
        return;
    }
    res.locals.input = { userId, sessionVersion, rememberMe, code };
    next();
}

export function validateRefreshToken(req: Request, res: Response, next: NextFunction) {
    const { refreshToken } = req.body ?? {};

    if (typeof refreshToken !== "string" || !refreshToken) {
        res.status(400).json({ error: "Refresh token is required" });
        return;
    }
    res.locals.input = { refreshToken };
    next();
}

export const validateLogout = validateRefreshToken;

export function validateForgotPassword(req: Request, res: Response, next: NextFunction) {
    const { email } = req.body;

    if (!email) {
        res.status(400).json({ error: "Email is required" });
        return;
    }
    res.locals.input = { email };
    next();
}

export function validateResetPassword(req: Request, res: Response, next: NextFunction) {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
        res.status(400).json({ error: "Token and new password are required" });
        return;
    }
    res.locals.input = { token, newPassword };
    next();
}

export function validateMe(req: Request, res: Response, next: NextFunction) {
    const claims = readAccessToken(req, res);
    if (!claims) return;
    res.locals.input = claims;
    next();
}

export function validateInternalAccount(req: Request, res: Response, next: NextFunction) {
    if (!validInternalToken(req.headers["x-internal-token"])) { res.status(401).end(); return; }
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) { res.status(400).end(); return; }
    res.locals.input = { id };
    next();
}
