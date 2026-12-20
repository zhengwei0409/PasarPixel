import { LicenseType } from "@pasarpixel/main-client";
import type { NextFunction, Request, Response } from "express";

const VALID_LICENSE_TYPES: LicenseType[] = ["PERSONAL", "COMMERCIAL"];

function parseLicenseType(value: unknown): LicenseType | null {
    return VALID_LICENSE_TYPES.includes(value as LicenseType) ? (value as LicenseType) : null;
}

export function validateAddToCart(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const { assetId, licenseType } = req.body;

    if (typeof assetId !== "number") {
        res.status(400).json({ error: "assetId (number) is required" });
        return;
    }

    const license = parseLicenseType(licenseType);
    if (!license) {
        res.status(400).json({ error: "licenseType must be PERSONAL or COMMERCIAL" });
        return;
    }
    res.locals.input = { userId, assetId, license };
    next();
}

export function validateUpdateCartItemLicense(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const cartItemId = parseInt(req.params.id as string);
    if (isNaN(cartItemId)) {
        res.status(400).json({ error: "Invalid cart item id" });
        return;
    }

    const license = parseLicenseType(req.body.licenseType);
    if (!license) {
        res.status(400).json({ error: "licenseType must be PERSONAL or COMMERCIAL" });
        return;
    }
    res.locals.input = { userId, cartItemId, license };
    next();
}

export function validateRemoveFromCart(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const cartItemId = parseInt(req.params.id as string);
    if (isNaN(cartItemId)) {
        res.status(400).json({ error: "Invalid cart item id" });
        return;
    }
    res.locals.input = { userId, cartItemId };
    next();
}
