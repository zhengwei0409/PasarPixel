import { ServiceError } from "../../../../shared/utils/serviceError";
import { buildPublicFileUrl, sanitizeFileName } from "../lib/files";
import { prisma as db } from "../lib/prisma";
import { deleteObject, extractKeyFromUrl, getPresignedUploadUrl } from "../lib/s3";

export function storeService(prisma = db) {
    // GET /stores/:sellerId — public shop profile (anyone can view).
    async function getStore({ sellerId }: { sellerId: number }) {
        const store = await prisma.store.findUnique({ where: { sellerId } });
        if (!store) {
            throw new ServiceError(404, { error: "Store not found" });
        }

        return store;
    }

    // GET /stores/:sellerId/assets — published assets that belong to this shop's
    // seller, with the same rating summary shape the marketplace cards expect.
    async function getStoreAssets({ sellerId }: { sellerId: number }) {
        const assets = await prisma.asset.findMany({
            where: { sellerId, status: "PUBLISHED", isDeleted: false },
            include: {
                files: true,
                seller: { select: { userId: true, name: true, avatarUrl: true, store: { select: { storeName: true, logoUrl: true } } } },
            },
            orderBy: { createdAt: "desc" },
        });

        const ratings = await prisma.review.groupBy({
            by: ["assetId"],
            where: { assetId: { in: assets.map((a) => a.id) } },
            _avg: { rating: true },
            _count: true,
        });
        const ratingByAssetId = new Map(
            ratings.map((r) => [r.assetId, { averageRating: r._avg.rating ?? 0, reviewCount: r._count }]),
        );
        const items = assets.map((a) => ({
            ...a,
            averageRating: ratingByAssetId.get(a.id)?.averageRating ?? 0,
            reviewCount: ratingByAssetId.get(a.id)?.reviewCount ?? 0,
        }));

        return { items };
    }

    // GET /stores/me — the logged-in seller's own shop.
    async function getMyStore(userId: number) {
        const store = await prisma.store.findUnique({ where: { sellerId: userId } });
        if (!store) {
            throw new ServiceError(404, { error: "Store not found" });
        }

        return store;
    }

    // PATCH /stores/me — edit shop name / description.
    async function updateMyStore(input: {
        userId: number;
        storeName?: string;
        description?: string | null;
    }) {
        const { userId, storeName, description } = input;
        const store = await prisma.store.findUnique({ where: { sellerId: userId } });
        if (!store) {
            throw new ServiceError(404, { error: "Store not found" });
        }

        const updated = await prisma.store.update({
            where: { sellerId: userId },
            data: {
                ...(storeName !== undefined && { storeName: storeName.trim() }),
                ...(description !== undefined && { description }),
            },
        });

        return updated;
    }

    // POST /stores/me/:kind/upload-url — presigned URL for logo or banner.
    async function getStoreImageUploadUrl(input: {
        userId: number;
        kind: "logo" | "banner";
        fileName: string;
        fileType: string;
        fileSize: number;
    }) {
        const { userId, kind, fileName, fileType, fileSize } = input;
        const safeName = sanitizeFileName(fileName);
        const key = `stores/${userId}/${kind}/${Date.now()}-${safeName}`;

        const result = await getPresignedUploadUrl({
            key,
            contentType: fileType,
            contentLength: fileSize,
        });

        return { uploadUrl: result.url, key: result.key, expiresIn: result.expiresIn };
    }

    // PATCH /stores/me/:kind — apply an uploaded logo/banner to the shop, deleting
    // the old object if one existed.
    async function updateStoreImage({ userId, kind, key }: { userId: number; kind: "logo" | "banner"; key: string }) {
        const store = await prisma.store.findUnique({ where: { sellerId: userId } });
        if (!store) {
            throw new ServiceError(404, { error: "Store not found" });
        }

        const column = kind === "logo" ? "logoUrl" : "bannerUrl";
        const existingUrl = store[column];
        if (existingUrl) {
            try {
                await deleteObject(extractKeyFromUrl(existingUrl));
            } catch {
                // ignore — old object may already be gone
            }
        }

        const updated = await prisma.store.update({
            where: { sellerId: userId },
            data: { [column]: buildPublicFileUrl(key) },
        });

        return updated;
    }

    return {
        getStore,
        getStoreAssets,
        getMyStore,
        updateMyStore,
        getStoreImageUploadUrl,
        updateStoreImage,
    };
}
