import { AssetStatus, Prisma } from "@pasarpixel/main-client";
import { ServiceError } from "../../../../shared/utils/serviceError";
import { prisma as db } from "../lib/prisma";
import { publishAssetRemoved } from "../lib/publisher";

export function adminAssetsService(prisma = db) {
    // Admin inventory includes every lifecycle status, but excludes deleted listings.
    async function listAdminAssets(input: {
        status: string | undefined;
        search: string | undefined;
        page: number;
    }) {
        const { status, search, page } = input;
        const pageSize = 20;
        const where: Prisma.AssetWhereInput = {
            isDeleted: false,
            ...(status ? { status: status as AssetStatus } : {}),
            ...(typeof search === "string" && search.trim() ? {
                OR: [
                    { title: { contains: search.trim(), mode: "insensitive" } },
                    { seller: { name: { contains: search.trim(), mode: "insensitive" } } },
                ],
            } : {}),
        };
        const [items, total] = await Promise.all([
            prisma.asset.findMany({
                where,
                select: { id: true, title: true, status: true, category: true, listingType: true, createdAt: true, updatedAt: true, seller: { select: { userId: true, name: true } } },
                orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
                skip: (page - 1) * pageSize,
                take: pageSize,
            }),
            prisma.asset.count({ where }),
        ]);
        return { items, total, page, pageSize };
    }

    // Hide a published listing while retaining its admin record and moderation reason.
    async function takeDownAdminAsset({ assetId, reason }: { assetId: number; reason: string }) {
        const asset = await prisma.asset.findUnique({ where: { id: assetId } });
        if (!asset || asset.isDeleted) {
            throw new ServiceError(404, { error: "Asset not found" });
        }
        if (asset.status !== "PUBLISHED") {
            throw new ServiceError(409, { error: "Only published assets can be taken down" });
        }
        const updated = await prisma.asset.updateMany({
            where: { id: assetId, status: "PUBLISHED", isDeleted: false },
            data: { status: "TAKEN_DOWN", rejectionReason: reason.trim() },
        });
        if (updated.count !== 1) {
            throw new ServiceError(409, { error: "The asset status has changed. Refresh and try again." });
        }
        await publishAssetRemoved({ sellerId: asset.sellerId, assetId, assetTitle: asset.title, reason: reason.trim() });
        return { id: assetId, status: "TAKEN_DOWN", rejectionReason: reason.trim() };
    }

    return {
        listAdminAssets,
        takeDownAdminAsset,
    };
}
