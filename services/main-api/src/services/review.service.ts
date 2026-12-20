import { ServiceError } from "../../../../shared/utils/serviceError";
import { prisma as db } from "../lib/prisma";
import { publishReviewReceived } from "../lib/publisher";

export function reviewService(prisma = db) {
    // GET /assets/:id/reviews — public list of an asset's reviews plus its rating
    // summary (FR-2.8). No JWT: anyone browsing the detail page can read reviews.
    async function getAssetReviews({ assetId }: { assetId: number }) {
        const [items, summary] = await Promise.all([
            prisma.review.findMany({
                where: { assetId },
                include: {
                    user: { select: { userId: true, name: true, avatarUrl: true } },
                },
                orderBy: { createdAt: "desc" },
            }),
            prisma.review.aggregate({
                where: { assetId },
                _avg: { rating: true },
                _count: true,
            }),
        ]);

        return {
            items,
            averageRating: summary._avg.rating ?? 0,
            count: summary._count,
        };
    }

    // Has this user actually bought this asset? A review only counts if there's a
    // COMPLETED order of theirs containing the asset (FR-2.8 "verified buyers").
    async function hasPurchasedAsset(userId: number, assetId: number): Promise<boolean> {
        const order = await prisma.order.findFirst({
            where: {
                buyerId: userId,
                paymentStatus: "COMPLETED",
                orderItems: { some: { assetId } },
            },
            select: { id: true },
        });
        return order !== null;
    }

    // POST /assets/:id/reviews — create or update the caller's review (FR-2.8).
    // The reviews_userId_assetId unique constraint enforces one review per buyer per
    // asset, so re-posting upserts instead of duplicating.
    async function upsertReview(input: {
        userId: number;
        assetId: number;
        rating: number;
        comment: string | null | undefined;
    }) {
        const { userId, assetId, rating, comment } = input;
        const asset = await prisma.asset.findFirst({
            where: { id: assetId, status: "PUBLISHED", isDeleted: false },
            select: { sellerId: true, title: true },
        });
        if (!asset) {
            throw new ServiceError(404, { error: "Asset not found" });
        }
        if (asset.sellerId === userId) {
            throw new ServiceError(403, { error: "You cannot review your own asset" });
        }

        if (!(await hasPurchasedAsset(userId, assetId))) {
            throw new ServiceError(403, { error: "Only buyers who purchased this asset can review it" });
        }

        const trimmedComment =
            typeof comment === "string" && comment.trim().length > 0 ? comment.trim() : null;

        // Tell new reviews apart from edits: only a brand-new review should notify
        // the seller, so re-rating later doesn't spam them.
        const existingReview = await prisma.review.findUnique({
            where: { userId_assetId: { userId, assetId } },
            select: { id: true },
        });

        const review = await prisma.review.upsert({
            where: { userId_assetId: { userId, assetId } },
            create: { userId, assetId, rating, comment: trimmedComment },
            update: { rating, comment: trimmedComment },
            include: {
                user: { select: { userId: true, name: true, avatarUrl: true } },
            },
        });

        if (!existingReview) {
            await publishReviewReceived({
                sellerId: asset.sellerId,
                assetId,
                assetTitle: asset.title,
                rating,
            });
        }

        return review;
    }

    // DELETE /assets/:id/reviews — remove the caller's own review (FR-2.8).
    async function deleteReview({ userId, assetId }: { userId: number; assetId: number }) {
        const existing = await prisma.review.findUnique({
            where: { userId_assetId: { userId, assetId } },
            select: { id: true },
        });
        if (!existing) {
            throw new ServiceError(404, { error: "Review not found" });
        }

        await prisma.review.delete({ where: { userId_assetId: { userId, assetId } } });
        return;
    }

    // Authenticated eligibility keeps the review form limited to verified buyers.
    async function getReviewEligibility({ assetId }: { assetId: number }, actorId: number) {
        const asset = await prisma.asset.findFirst({
            where: { id: assetId, status: "PUBLISHED", isDeleted: false },
            select: { sellerId: true },
        });
        if (!asset) {
            throw new ServiceError(404, { error: "Asset not found" });
        }
        return { canReview: asset.sellerId !== actorId &&
            await hasPurchasedAsset(actorId, assetId) };
    }

    // One reply lives on each review. Only this asset's seller may write it.
    async function upsertSellerReply(input: {
        assetId: number;
        reviewId: number;
        reply: string;
    }, actorId: number) {
        const { assetId, reviewId, reply } = input;
        const review = await prisma.review.findFirst({
            where: { id: reviewId, assetId },
            include: { asset: { select: { sellerId: true } } },
        });
        if (!review) {
            throw new ServiceError(404, { error: "Review not found" });
        }
        if (review.asset.sellerId !== actorId) {
            throw new ServiceError(403, { error: "Only the asset seller can reply to this review" });
        }
        const updated = await prisma.review.update({
            where: { id: reviewId },
            data: { sellerReply: reply.trim(), sellerReplyUpdatedAt: new Date() },
            include: { user: { select: { userId: true, name: true, avatarUrl: true } } },
        });
        return updated;
    }

    return {
        getAssetReviews,
        upsertReview,
        deleteReview,
        getReviewEligibility,
        upsertSellerReply,
    };
}
