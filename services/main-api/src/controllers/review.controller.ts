import type { Request, Response } from "express";
import { reviewService } from "../services/review.service";

const service = reviewService();

export async function getAssetReviews(_req: Request, res: Response) {
    const result = await service.getAssetReviews(res.locals.input);
    res.json(result);
}

export async function upsertReview(_req: Request, res: Response) {
    const result = await service.upsertReview(res.locals.input);
    res.status(201).json(result);
}

export async function deleteReview(_req: Request, res: Response) {
    await service.deleteReview(res.locals.input);
    res.status(204).send();
}

export async function getReviewEligibility(req: Request, res: Response) {
    const result = await service.getReviewEligibility(res.locals.input, req.user!.userId);
    res.json(result);
}

export async function upsertSellerReply(req: Request, res: Response) {
    const result = await service.upsertSellerReply(res.locals.input, req.user!.userId);
    res.json(result);
}
