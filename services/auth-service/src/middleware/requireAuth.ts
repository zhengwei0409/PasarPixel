import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { accountService } from "../services/account.service";

const accounts = accountService();

// Adds `userId` to the request object so downstream handlers can read it.
export interface AuthedRequest extends Request {
    userId?: number;
}

export function readAccessToken(req: Request, res: Response) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        res.status(401).json({ error: "Missing or invalid Authorization header" });
        return null;
    }

    const token = authHeader.split(" ")[1];

    let payload: { sub: number; purpose?: unknown; sessionVersion?: number };
    try {
        payload = jwt.verify(token, process.env.JWT_SECRET!) as unknown as typeof payload;
        if (payload.purpose !== undefined || !Number.isSafeInteger(payload.sub) || payload.sub <= 0) {
            res.status(401).json({ error: "Invalid access token" });
            return null;
        }
    } catch {
        res.status(401).json({ error: "Invalid or expired token" });
        return null;
    }

    return { userId: payload.sub, sessionVersion: payload.sessionVersion ?? 0 };
}

// Gatekeeper middleware: verifies the Bearer access token, extracts the user id,
// and attaches it to the request. Blocks the request if the token is missing or invalid.
export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    const claims = readAccessToken(req, res);
    if (!claims) return;
    if (!await accounts.isActive(claims.userId, claims.sessionVersion)) {
        res.status(401).json({ error: "Invalid or expired token" });
        return;
    }
    req.userId = claims.userId;
    next();
}

export async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
    if (!await accounts.isAccountAdmin(req.userId!)) {
        res.status(403).json({ error: "Forbidden: insufficient role" });
        return;
    }
    next();
}
