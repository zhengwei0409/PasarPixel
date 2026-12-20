import type { NextFunction, Request, Response } from "express";

export function validateGetAssetReviews(req: Request, res: Response, next: NextFunction) {
    const assetId = parseInt(req.params.id as string);
    if (isNaN(assetId)) {
        res.status(400).json({ error: "Invalid asset id" });
        return;
    }
    res.locals.input = { assetId };
    next();
}

export function validateUpsertReview(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const assetId = parseInt(req.params.id as string);
    if (isNaN(assetId)) {
        res.status(400).json({ error: "Invalid asset id" });
        return;
    }

    const { rating, comment } = req.body;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        res.status(400).json({ error: "rating must be an integer between 1 and 5" });
        return;
    }
    if (comment !== undefined && comment !== null && typeof comment !== "string") {
        res.status(400).json({ error: "comment must be a string" });
        return;
    }
    res.locals.input = { userId, assetId, rating, comment };
    next();
}

export function validateDeleteReview(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const assetId = parseInt(req.params.id as string);
    if (isNaN(assetId)) {
        res.status(400).json({ error: "Invalid asset id" });
        return;
    }
    res.locals.input = { userId, assetId };
    next();
}

export function validateGetReviewEligibility(req: Request, res: Response, next: NextFunction) {
    const assetId = Number(req.params.id);
    if (!Number.isSafeInteger(assetId) || assetId < 1) {
        res.status(400).json({ error: "Invalid asset id" });
        return;
    }
    res.locals.input = { assetId };
    next();
}

export function validateUpsertSellerReply(req: Request, res: Response, next: NextFunction) {
    const assetId = Number(req.params.id);
    const reviewId = Number(req.params.reviewId);
    const reply = req.body.reply;
    if (!Number.isSafeInteger(assetId) || assetId < 1 || !Number.isSafeInteger(reviewId) || reviewId < 1) {
        res.status(400).json({ error: "Invalid asset or review id" });
        return;
    }
    if (typeof reply !== "string" || !reply.trim() || reply.trim().length > 2000) {
        res.status(400).json({ error: "Reply must contain between 1 and 2000 characters" });
        return;
    }
    res.locals.input = { assetId, reviewId, reply };
    next();
}
