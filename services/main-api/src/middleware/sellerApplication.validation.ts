import type { NextFunction, Request, Response } from "express";

const MAX_ID_DOCUMENT_SIZE = 10 * 1024 * 1024;
const ALLOWED_ID_DOCUMENT_TYPES = ["image/jpeg", "image/png", "application/pdf"];

export function validateGetIdDocumentUploadUrl(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const { fileName, fileType, fileSize } = req.body;

    if (!fileName || !fileType || typeof fileSize !== "number") {
        res.status(400).json({ error: "fileName, fileType, and fileSize are required" });
        return;
    }

    if (!ALLOWED_ID_DOCUMENT_TYPES.includes(fileType)) {
        res.status(400).json({ error: "ID document must be a JPG, PNG, or PDF" });
        return;
    }

    if (fileSize <= 0 || fileSize > MAX_ID_DOCUMENT_SIZE) {
        res.status(400).json({
            error: `fileSize must be between 1 and ${MAX_ID_DOCUMENT_SIZE} bytes (10 MB)`,
        });
        return;
    }
    res.locals.input = { userId, fileName, fileType, fileSize };
    next();
}

export function validateSubmitApplication(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const { storeName, reason, portfolioLink, fullName, dateOfBirth, address, idDocumentKey } = req.body;

    if (req.user!.roles.includes("ADMIN")) {
        res.status(403).json({ error: "Admins cannot apply as sellers" });
        return;
    }

    if (!storeName || !reason || !fullName || !dateOfBirth || !address || !idDocumentKey) {
        res.status(400).json({
            error: "storeName, reason, fullName, dateOfBirth, address, and idDocumentKey are required",
        });
        return;
    }

    const dob = new Date(dateOfBirth);
    if (Number.isNaN(dob.getTime())) {
        res.status(400).json({ error: "dateOfBirth must be a valid date" });
        return;
    }

    const expectedPrefix = `seller-ids/${userId}/`;
    if (!idDocumentKey.startsWith(expectedPrefix)) {
        res.status(403).json({ error: "idDocumentKey does not belong to this user" });
        return;
    }
    res.locals.input = { userId, storeName, reason, portfolioLink, fullName, address, idDocumentKey, dob };
    next();
}

export function validateListApplications(req: Request, res: Response, next: NextFunction) {
    const { status } = req.query;
    if (status !== undefined && status !== "PENDING" && status !== "APPROVED" &&
        status !== "REJECTED" && status !== "REVOKED") {
        res.status(400).json({ error: "Invalid application status" });
        return;
    }
    res.locals.input = { status };
    next();
}

export function validateGetApplication(req: Request, res: Response, next: NextFunction) {
    const id = parseInt(req.params.id as string);
    if (Number.isNaN(id)) {
        res.status(400).json({ error: "Invalid application id" });
        return;
    }
    res.locals.input = { id };
    next();
}

export const validateGetIdDocumentDownloadUrl = validateGetApplication;

export function validateRejectApplication(req: Request, res: Response, next: NextFunction) {
    const id = parseInt(req.params.id as string);
    const adminNote = typeof req.body?.adminNote === "string" ? req.body.adminNote.trim() : "";

    if (!adminNote) {
        res.status(400).json({ error: "adminNote is required when rejecting" });
        return;
    }
    res.locals.input = { id, adminNote };
    next();
}

export function validateRevokeSeller(req: Request, res: Response, next: NextFunction) {
    const adminNote = typeof req.body?.adminNote === "string" ? req.body.adminNote.trim() : "";
    if (!adminNote) {
        res.status(400).json({ error: "adminNote is required when revoking" });
        return;
    }
    res.locals.input = { adminNote };
    next();
}
