import { Currency } from "@pasarpixel/main-client";
import type { NextFunction, Request, Response } from "express";
import { normalizeSocialLink } from "../../../../shared/utils/socialLinks";

const MAX_AVATAR_SIZE = 5 * 1024 * 1024;

const VALID_CURRENCIES: Currency[] = ["USD", "MYR"];

export function validateGetAvatarUploadUrl(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const { fileName, fileType, fileSize } = req.body;

    if (!fileName || !fileType || typeof fileSize !== "number") {
        res.status(400).json({ error: "fileName, fileType, and fileSize are required" });
        return;
    }

    if (!fileType.startsWith("image/")) {
        res.status(400).json({ error: "Avatar must be an image" });
        return;
    }

    if (fileSize <= 0 || fileSize > MAX_AVATAR_SIZE) {
        res.status(400).json({
            error: `fileSize must be between 1 and ${MAX_AVATAR_SIZE} bytes (5 MB)`,
        });
        return;
    }
    res.locals.input = { userId, fileName, fileType, fileSize };
    next();
}

export function validateUpdateAvatar(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const { key } = req.body;

    if (!key || typeof key !== "string") {
        res.status(400).json({ error: "key is required" });
        return;
    }

    const expectedPrefix = `avatars/${userId}/`;
    if (!key.startsWith(expectedPrefix)) {
        res.status(403).json({ error: "Key does not belong to this user" });
        return;
    }
    res.locals.input = { userId, key };
    next();
}

export function validateUpdateMyProfile(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const { name, bio, phone, country, billingAddress, preferredCurrency, socialLinks } = req.body;

    if (
        preferredCurrency !== undefined &&
        !VALID_CURRENCIES.includes(preferredCurrency as Currency)
    ) {
        res.status(400).json({ error: "preferredCurrency must be USD or MYR" });
        return;
    }

    let socialLinkUrls: string[] | undefined;
    if (socialLinks !== undefined) {
        if (!Array.isArray(socialLinks)) {
            res.status(400).json({ error: "socialLinks must be an array of URLs" });
            return;
        }

        const urls = new Set<string>();
        for (const link of socialLinks) {
            const url = normalizeSocialLink(link);
            if (!url) {
                res.status(400).json({ error: "Each social link must be a valid HTTP or HTTPS URL" });
                return;
            }
            urls.add(url);
        }
        socialLinkUrls = [...urls];
    }
    res.locals.input = { userId, name, bio, phone, country, billingAddress, preferredCurrency, socialLinkUrls };
    next();
}
