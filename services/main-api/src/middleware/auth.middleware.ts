import { Request, Response, NextFunction } from "express";
import { verifySession, type AuthUser } from "../../../../shared/utils/verifySession";
export type { AuthUser };

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || "http://localhost:3001";

declare global {
    namespace Express {
        interface Request {
            user?: AuthUser;
        }
    }
}

export async function authenticate(req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        res.status(401).json({ error: "Missing or invalid Authorization header" });
        return;
    }

    const result = await verifySession(AUTH_SERVICE_URL, authHeader);
    if ("status" in result) {
        res.status(result.status).json({ error: result.error });
        return;
    }
    req.user = result.user;
    next();
}

export function requireRole(...roles: string[]) {
    return (req: Request, res: Response, next: NextFunction) => {
        const user = req.user;

        if (!user) {
            res.status(401).json({ error: "Not authenticated" });
            return;
        }

        const hasRole = roles.some((role) => user.roles.includes(role));
        if (!hasRole) {
            res.status(403).json({ error: "Forbidden: insufficient role" });
            return;
        }

        next();
    };
}
