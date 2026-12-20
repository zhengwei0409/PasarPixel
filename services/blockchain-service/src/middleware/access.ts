import type { RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { validInternalToken } from "../../../../shared/utils/internalAuth";
import { parseWalletAddress } from "../lib/walletSignature";
import { HttpError } from "../lib/errors";

export const noStore: RequestHandler = (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
};

export const requireInternal = (token?: string): RequestHandler => (req, res, next) => {
    if (!validInternalToken(req.headers["x-internal-token"], token || process.env.INTERNAL_SERVICE_TOKEN)) {
        res.status(401).end();
        return;
    }
    next();
};

export const requireRole = (role: "Admin" | "Buyer" | "Seller"): RequestHandler => (req, _res, next) => {
    if (!req.user!.roles.includes(role.toUpperCase())) throw new HttpError(403, role + " access is required");
    next();
};

export const validateHash: RequestHandler = (req, res, next) => {
    if (!/^[a-f0-9]{64}$/.test(String(req.params.hash))) {
        res.status(404).end();
        return;
    }
    next();
};

export const validateUserId: RequestHandler = (req, _res, next) => {
    const id = String(req.params.userId);
    if (!/^[1-9][0-9]*$/.test(id) || Number(id) > 2_147_483_647) throw new HttpError(400, "Invalid user ID");
    next();
};

export const validateAssetId: RequestHandler = (req, _res, next) => {
    const id = Number(req.params.assetId);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, "Invalid asset id");
    next();
};

export const validateWalletAddress: RequestHandler = (req, res, next) => {
    res.locals.address = parseWalletAddress(req.body?.address);
    next();
};

export const validateWalletChallenge: RequestHandler = (req, res, next) => {
    const challengeId = req.body?.challengeId;
    if (typeof challengeId !== "string" || !/^[a-z0-9]{20,40}$/.test(challengeId)) {
        throw new HttpError(400, "Invalid wallet challenge");
    }
    res.locals.challengeId = challengeId;
    next();
};

export function walletLimit() {
    return rateLimit({
        windowMs: 60_000, limit: 10,
        keyGenerator: (req) => String(req.user!.userId),
        standardHeaders: "draft-8", legacyHeaders: false,
        message: { error: "Too many wallet attempts. Please wait a minute and try again." },
    });
}
