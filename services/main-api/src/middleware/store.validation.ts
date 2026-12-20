import type { NextFunction, Request, Response } from "express";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

// Which shop image a presigned upload / apply targets. Keeps logo and banner
// on the same code path since they only differ by S3 prefix and DB column.
type ImageKind = "logo" | "banner";
const IMAGE_KINDS: ImageKind[] = ["logo", "banner"];

export function validateGetStore(req: Request, res: Response, next: NextFunction) {
    const sellerId = parseInt(req.params.sellerId as string);
    if (isNaN(sellerId)) {
        res.status(400).json({ error: "Invalid seller id" });
        return;
    }
    res.locals.input = { sellerId };
    next();
}

export const validateGetStoreAssets = validateGetStore;

export function validateUpdateMyStore(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const { storeName, description } = req.body;

    if (storeName !== undefined && (typeof storeName !== "string" || storeName.trim() === "")) {
        res.status(400).json({ error: "storeName must be a non-empty string" });
        return;
    }
    res.locals.input = { userId, storeName, description };
    next();
}

export function validateGetStoreImageUploadUrl(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const kind = req.params.kind as ImageKind;
    const { fileName, fileType, fileSize } = req.body;

    if (!IMAGE_KINDS.includes(kind)) {
        res.status(400).json({ error: "kind must be 'logo' or 'banner'" });
        return;
    }
    if (!fileName || !fileType || typeof fileSize !== "number") {
        res.status(400).json({ error: "fileName, fileType, and fileSize are required" });
        return;
    }
    if (!fileType.startsWith("image/")) {
        res.status(400).json({ error: `${kind} must be an image` });
        return;
    }
    if (fileSize <= 0 || fileSize > MAX_IMAGE_SIZE) {
        res.status(400).json({
            error: `fileSize must be between 1 and ${MAX_IMAGE_SIZE} bytes (5 MB)`,
        });
        return;
    }
    res.locals.input = { userId, kind, fileName, fileType, fileSize };
    next();
}

export function validateUpdateStoreImage(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const kind = req.params.kind as ImageKind;
    const { key } = req.body;

    if (!IMAGE_KINDS.includes(kind)) {
        res.status(400).json({ error: "kind must be 'logo' or 'banner'" });
        return;
    }
    if (!key || typeof key !== "string") {
        res.status(400).json({ error: "key is required" });
        return;
    }

    const expectedPrefix = `stores/${userId}/${kind}/`;
    if (!key.startsWith(expectedPrefix)) {
        res.status(403).json({ error: "Key does not belong to this store" });
        return;
    }
    res.locals.input = { userId, kind, key };
    next();
}
