import type { NextFunction, Request, Response } from "express";
import { verifyDownloadToken } from "../lib/downloadToken";

export function validateGetMyOrderById(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const orderId = parseInt(req.params.id as string);
    if (isNaN(orderId)) {
        res.status(400).json({ error: "Invalid order id" });
        return;
    }
    res.locals.input = { userId, orderId };
    next();
}

export function validateVerifyLicense(req: Request, res: Response, next: NextFunction) {
    const licenseKey = (req.params.licenseKey as string)?.trim();
    if (!licenseKey) {
        res.status(400).json({ error: "Missing licence key" });
        return;
    }
    res.locals.input = { licenseKey };
    next();
}

export function validateGetCertificate(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const orderId = parseInt(req.params.id as string);
    const itemId = parseInt(req.params.itemId as string);
    if (isNaN(orderId) || isNaN(itemId)) {
        res.status(400).json({ error: "Invalid order or item id" });
        return;
    }
    res.locals.input = { userId, orderId, itemId };
    next();
}

export function validateGetDownloadUrl(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const orderId = parseInt(req.params.id as string);
    const itemId = req.query.itemId === undefined ? undefined : Number(req.query.itemId);
    if (itemId !== undefined && (!Number.isSafeInteger(itemId) || itemId < 1)) {
        res.status(400).json({ error: "Invalid item id" });
        return;
    }
    if (isNaN(orderId)) {
        res.status(400).json({ error: "Invalid order id" });
        return;
    }
    res.locals.input = { userId, orderId, itemId };
    next();
}

export function validateDownloadOrderZip(req: Request, res: Response, next: NextFunction) {
    const orderId = parseInt(req.params.id as string);
    if (isNaN(orderId)) {
        res.status(400).json({ error: "Invalid order id" });
        return;
    }

    const token = req.query.token as string | undefined;
    if (!token) {
        res.status(401).json({ error: "Missing download token" });
        return;
    }

    const payload = verifyDownloadToken(token);
    if (!payload || payload.orderId !== orderId) {
        res.status(401).json({ error: "Invalid or expired download token" });
        return;
    }
    res.locals.input = { orderId, payload };
    next();
}

export function validateGetReceipt(req: Request, res: Response, next: NextFunction) {
    const orderId = Number(req.params.id);
    if (!Number.isSafeInteger(orderId) || orderId < 1) {
        res.status(400).json({ error: "Invalid order id" });
        return;
    }
    res.locals.input = { orderId };
    next();
}
