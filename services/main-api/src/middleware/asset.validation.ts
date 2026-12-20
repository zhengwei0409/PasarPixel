import { AssetFilePurpose } from "@pasarpixel/main-client";
import type { NextFunction, Request, Response } from "express";
import {
    MAX_FILE_SIZE,
    VALID_CATEGORIES,
    VALID_LISTING_TYPES,
    audioTypeError,
    validatePricing,
} from "../lib/assetInput";

export function validateCreateAsset(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const { title, description, category, listingType, isAiGenerated, audioType } = req.body;

    if (!title || !category || !listingType) {
        res.status(400).json({ error: "title, category, and listingType are required" });
        return;
    }

    if (!VALID_CATEGORIES.includes(category)) {
        res.status(400).json({ error: `category must be one of: ${VALID_CATEGORIES.join(", ")}` });
        return;
    }

    if (!VALID_LISTING_TYPES.includes(listingType)) {
        res.status(400).json({ error: `listingType must be one of: ${VALID_LISTING_TYPES.join(", ")}` });
        return;
    }

    const typeError = audioTypeError(category, audioType);
    if (typeError) {
        res.status(400).json({ error: typeError });
        return;
    }
    const pricing = validatePricing(req.body, listingType);
    if (!pricing.ok) {
        res.status(400).json({ error: pricing.error });
        return;
    }
    res.locals.input = { userId, title, description, category, listingType, isAiGenerated, audioType, pricing };
    next();
}

export function validateGetUploadUrl(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const assetId = parseInt(req.params.id as string);
    const { fileName, fileType, fileSize, purpose } = req.body;

    if (typeof fileName !== "string" || !fileName || typeof fileType !== "string" || !fileType || typeof fileSize !== "number") {
        res.status(400).json({ error: "fileName, fileType, and fileSize are required" });
        return;
    }

    if (purpose !== undefined && purpose !== "ORIGINAL" && purpose !== "PREVIEW") {
        res.status(400).json({ error: "purpose must be ORIGINAL or PREVIEW" });
        return;
    }

    if (fileSize <= 0 || fileSize > MAX_FILE_SIZE) {
        res.status(400).json({ error: `fileSize must be between 1 and ${MAX_FILE_SIZE} bytes (100 MB)` });
        return;
    }
    res.locals.input = { userId, assetId, fileName, fileType, fileSize, purpose };
    next();
}

export function validateRegisterFile(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const assetId = parseInt(req.params.id as string);
    const { key, fileType, fileSize, purpose } = req.body;

    if (typeof key !== "string" || !key || typeof fileType !== "string" || !fileType || typeof fileSize !== "number") {
        res.status(400).json({ error: "key, fileType, and fileSize are required" });
        return;
    }

    if (purpose !== undefined && purpose !== "ORIGINAL" && purpose !== "PREVIEW") {
        res.status(400).json({ error: "purpose must be ORIGINAL or PREVIEW" });
        return;
    }
    const filePurpose: AssetFilePurpose = purpose === "PREVIEW" ? "PREVIEW" : "ORIGINAL";

    if (fileSize <= 0 || fileSize > MAX_FILE_SIZE) {
        res.status(400).json({ error: `fileSize must be between 1 and ${MAX_FILE_SIZE} bytes (100 MB)` });
        return;
    }

    // The prefix must match what getUploadUrl handed out for this purpose, so a
    // seller can't smuggle a paid original into the public previews/ prefix.
    const prefix = filePurpose === "PREVIEW" ? "previews" : "assets";
    const expectedPrefix = `${prefix}/${userId}/${assetId}/`;
    if (!key.startsWith(expectedPrefix)) {
        res.status(403).json({ error: "Key does not belong to this asset" });
        return;
    }
    res.locals.input = { userId, assetId, key, fileType, fileSize, filePurpose };
    next();
}

export function validateReuseGlbPreview(req: Request, res: Response, next: NextFunction) {
    const assetId = Number(req.params.id);
    const fileId = Number(req.params.fileId);
    if (!Number.isSafeInteger(assetId) || !Number.isSafeInteger(fileId)) {
        res.status(400).json({ error: "Invalid asset or file ID" }); return;
    }
    res.locals.input = { assetId, fileId };
    next();
}

export function validateGetPublicAssetById(req: Request, res: Response, next: NextFunction) {
    const assetId = parseInt(req.params.id as string);
    if (isNaN(assetId)) {
        res.status(400).json({ error: "Invalid asset id" });
        return;
    }
    res.locals.input = { assetId };
    next();
}

export const validateGetRelatedAssets = validateGetPublicAssetById;

export function validateRejectAsset(req: Request, res: Response, next: NextFunction) {
    const reason = req.body?.reason;
    if (typeof reason !== "string" || !reason.trim()) {
        res.status(400).json({ error: "reason is required" });
        return;
    }
    res.locals.input = { reason };
    next();
}
