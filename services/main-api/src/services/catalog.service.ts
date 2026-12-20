import { AssetCategory, ListingType, Prisma, type AudioType } from "@pasarpixel/main-client";
import { ServiceError } from "../../../../shared/utils/serviceError";
import { VALID_CATEGORIES, VALID_LISTING_TYPES } from "../lib/assetInput";
import { parsePositiveInt } from "../lib/pagination";
import { prisma as db } from "../lib/prisma";

export function catalogService(prisma = db) {
    const VALID_SORTS = ["newest", "best_selling", "price_asc", "price_desc"] as const;
    type SortOption = (typeof VALID_SORTS)[number];

    async function browseAssets(query: Record<string, unknown>) {
        const page = parsePositiveInt(query.page, 1);
        const pageSize = parsePositiveInt(query.pageSize, 20, 50);
        const sort: SortOption = VALID_SORTS.includes(query.sort as SortOption)
            ? (query.sort as SortOption)
            : "newest";

        const orderBy =
            sort === "price_asc"
                ? { pricePersonal: "asc" as const }
                : sort === "price_desc"
                  ? { pricePersonal: "desc" as const }
                  : { createdAt: "desc" as const };

        const where: Prisma.AssetWhereInput = {
            status: "PUBLISHED",
            isDeleted: false,
        };

        const category = query.category as string | undefined;
        if (category && VALID_CATEGORIES.includes(category as AssetCategory)) {
            where.category = category as AssetCategory;
        }

        // Image filters use the same original file, never a resized preview.
        // Scope them to IMAGE so other selected category sections stay unaffected.
        if (category === "IMAGE") {
            const orientations = String(query.imageOrientation ?? "").split(",");
            const formats = String(query.imageFormat ?? "").split(",");
            const mimeTypes: Record<string, string[]> = {
                jpeg: ["image/jpeg", "image/jpg"], png: ["image/png"],
                webp: ["image/webp"], gif: ["image/gif"],
                avif: ["image/avif"],
            };
            const imageFile: Prisma.AssetFileWhereInput = { purpose: "ORIGINAL" };
            const conditions: Prisma.AssetFileWhereInput[] = [];
            const orientationConditions: Prisma.AssetFileWhereInput[] = [];
            if (orientations.includes("landscape")) orientationConditions.push({ width: { gt: prisma.assetFile.fields.height } });
            if (orientations.includes("portrait")) orientationConditions.push({ width: { lt: prisma.assetFile.fields.height } });
            if (orientations.includes("square")) orientationConditions.push({ width: { equals: prisma.assetFile.fields.height } });
            if (orientationConditions.length) conditions.push({ OR: orientationConditions });
            const minimum = Number(query.imageMinResolution);
            if (minimum === 1920 || minimum === 3840) conditions.push({ OR: [{ width: { gte: minimum } }, { height: { gte: minimum } }] });
            const allowedTypes = formats.flatMap((format) => Object.prototype.hasOwnProperty.call(mimeTypes, format) ? mimeTypes[format] : []);
            if (allowedTypes.length) imageFile.fileType = { in: allowedTypes };
            else imageFile.fileType = { startsWith: "image/" };
            if (conditions.length || allowedTypes.length) {
                imageFile.AND = conditions;
                where.files = { some: imageFile };
            }
        }

        if (category === "VIDEO") {
            const orientations = String(query.videoOrientation ?? "").split(",");
            const formats = String(query.videoFormat ?? "").split(",");
            const mimeTypes: Record<string, string[]> = {
                mp4: ["video/mp4"], mov: ["video/quicktime"], webm: ["video/webm"],
                avi: ["video/x-msvideo", "video/avi", "video/msvideo"],
            };
            const videoFile: Prisma.AssetFileWhereInput = { purpose: "ORIGINAL", fileType: { startsWith: "video/" } };
            const conditions: Prisma.AssetFileWhereInput[] = [];
            const orientationConditions: Prisma.AssetFileWhereInput[] = [];
            if (orientations.includes("landscape")) orientationConditions.push({ width: { gt: prisma.assetFile.fields.height } });
            if (orientations.includes("portrait")) orientationConditions.push({ width: { lt: prisma.assetFile.fields.height } });
            if (orientations.includes("square")) orientationConditions.push({ width: { equals: prisma.assetFile.fields.height } });
            if (orientationConditions.length) conditions.push({ OR: orientationConditions });
            // Both axes must meet the minimum, including portrait videos.
            const minimum = Number(query.videoMinResolution);
            if ([720, 1080, 2160].includes(minimum)) conditions.push({ width: { gte: minimum }, height: { gte: minimum } });
            const allowedTypes = formats.flatMap((format) => Object.prototype.hasOwnProperty.call(mimeTypes, format) ? mimeTypes[format] : []);
            if (allowedTypes.length) videoFile.fileType = { in: allowedTypes };
            const duration: Prisma.FloatNullableFilter = {};
            for (const [key, operator] of [["videoMinDuration", "gte"], ["videoMaxDuration", "lte"]] as const) {
                const raw = query[key];
                const value = Number(raw);
                if (typeof raw === "string" && raw.trim() !== "" && Number.isFinite(value) && value >= 0) duration[operator] = value;
            }
            if (Object.keys(duration).length) conditions.push({ durationSeconds: duration });
            const frameRate = Number(query.videoMinFrameRate);
            if ([24, 30, 60].includes(frameRate)) conditions.push({ frameRate: { gte: frameRate } });
            if (conditions.length || allowedTypes.length) {
                videoFile.AND = conditions;
                where.files = { some: videoFile };
            }
        }

        if (category === "SOUND_EFFECT") {
            const audioTypes = String(query.audioType ?? "").split(",").filter((value): value is AudioType => value === "MUSIC" || value === "SOUND_EFFECT");
            if (audioTypes.length) where.audioType = { in: audioTypes };
            const formats = String(query.audioFormat ?? "").split(",");
            const mimeTypes: Record<string, string[]> = {
                mp3: ["audio/mpeg", "audio/mp3", "audio/x-mp3"],
                wav: ["audio/wav", "audio/wave", "audio/x-wav", "audio/vnd.wave"],
                flac: ["audio/flac", "audio/x-flac"],
                aac: ["audio/aac", "audio/x-aac", "audio/mp4", "audio/m4a", "audio/x-m4a"],
                ogg: ["audio/ogg", "audio/opus", "audio/vorbis"],
            };
            const allowedTypes = formats.flatMap((format) => Object.prototype.hasOwnProperty.call(mimeTypes, format) ? mimeTypes[format] : []);
            const duration: Prisma.FloatNullableFilter = {};
            for (const [key, operator] of [["audioMinDuration", "gte"], ["audioMaxDuration", "lte"]] as const) {
                const raw = query[key];
                const value = Number(raw);
                if (typeof raw === "string" && raw.trim() !== "" && Number.isFinite(value) && value >= 0) duration[operator] = value;
            }
            // Match format and full duration on the same original, never the preview.
            if (allowedTypes.length || Object.keys(duration).length) {
                where.files = { some: {
                    purpose: "ORIGINAL",
                    fileType: allowedTypes.length ? { in: allowedTypes } : { startsWith: "audio/" },
                    ...(Object.keys(duration).length ? { durationSeconds: duration } : {}),
                } };
            }
        }

        if (category === "FONT") {
            const formats = String(query.fontFormat ?? "").split(",");
            const mimeTypes: Record<string, string[]> = {
                ttf: ["font/ttf", "application/x-font-ttf", "application/x-font-truetype"],
                otf: ["font/otf", "application/x-font-otf", "application/x-font-opentype", "application/vnd.ms-opentype"],
                woff: ["font/woff", "application/font-woff", "application/x-font-woff"],
                woff2: ["font/woff2", "application/font-woff2", "application/x-font-woff2"],
            };
            const selectedFormats = [...new Set(formats)].filter((format) => Object.prototype.hasOwnProperty.call(mimeTypes, format));
            if (selectedFormats.length) {
                // Original URLs preserve file extensions even when the browser
                // uploads a font using a generic or shared MIME type.
                where.files = { some: {
                    purpose: "ORIGINAL",
                    OR: selectedFormats.flatMap((format): Prisma.AssetFileWhereInput[] => [
                        { fileType: { in: mimeTypes[format] } },
                        { fileUrl: { endsWith: `.${format}`, mode: "insensitive" } },
                    ]),
                } };
            }
        }

        if (category === "THREE_D_MODEL") {
            const supportedFormats = ["glb", "gltf", "fbx", "obj", "blend", "stl"];
            const formats = String(query.modelFormat ?? "").split(",");
            const selectedFormats = [...new Set(formats)].filter((format) => supportedFormats.includes(format));
            if (selectedFormats.length) {
                // Original URLs preserve extensions. Model MIME types are often
                // generic, and the required preview GLB is not a download format.
                where.files = { some: {
                    purpose: "ORIGINAL",
                    OR: selectedFormats.map((format) => ({
                        fileUrl: { endsWith: `.${format}`, mode: "insensitive" },
                    })),
                } };
            }
        }

        if (category === "ANIMATION") {
            const supportedFormats = ["glb", "fbx", "blend"];
            const formats = String(query.animationFormat ?? "").split(",");
            const selectedFormats = [...new Set(formats)].filter((format) => supportedFormats.includes(format));
            if (selectedFormats.length) {
                // Filter the animated model download, excluding the MP4 preview.
                where.files = { some: {
                    purpose: "ORIGINAL",
                    OR: selectedFormats.map((format) => ({
                        fileUrl: { endsWith: `.${format}`, mode: "insensitive" },
                    })),
                } };
            }
        }

        const listingType = query.listingType as string | undefined;
        if (listingType && VALID_LISTING_TYPES.includes(listingType as ListingType)) {
            where.listingType = listingType as ListingType;
        }

        const isAiGenerated = query.isAiGenerated as string | undefined;
        if (isAiGenerated === "true") {
            where.isAiGenerated = true;
        } else if (isAiGenerated === "false") {
            where.isAiGenerated = false;
        }

        const priceFilter: Prisma.DecimalFilter = {};
        const minPrice = parseFloat(String(query.minPrice ?? ""));
        const maxPrice = parseFloat(String(query.maxPrice ?? ""));
        if (!isNaN(minPrice) && minPrice >= 0) priceFilter.gte = minPrice;
        if (!isNaN(maxPrice) && maxPrice >= 0) priceFilter.lte = maxPrice;
        if (Object.keys(priceFilter).length > 0) {
            where.pricePersonal = priceFilter;
        }

        const keyword = (query.keyword as string | undefined)?.trim();
        if (keyword) {
            where.OR = [
                { title: { contains: keyword, mode: "insensitive" } },
                { description: { contains: keyword, mode: "insensitive" } },
            ];
        }

        // Rank only completed purchases. Apply the browse filters before ranking
        // and pagination so Trending and marketplace use the same sales order.
        let rankedIds: number[] | undefined;
        if (sort === "best_selling") {
            where.orderItems = { some: { order: { paymentStatus: "COMPLETED" } } };
            const sales = await prisma.orderItem.groupBy({
                by: ["assetId"],
                where: { asset: where, order: { paymentStatus: "COMPLETED" } },
                _count: { assetId: true },
                orderBy: [{ _count: { assetId: "desc" } }, { assetId: "desc" }],
                skip: (page - 1) * pageSize,
                take: pageSize,
            });
            rankedIds = sales.map((sale) => sale.assetId);
        }

        const [assets, total] = await Promise.all([
            prisma.asset.findMany({
                where: rankedIds ? { ...where, id: { in: rankedIds } } : where,
                include: {
                    files: true,
                    seller: { select: { userId: true, name: true, avatarUrl: true, store: { select: { storeName: true, logoUrl: true } } } },
                },
                orderBy,
                skip: rankedIds ? 0 : (page - 1) * pageSize,
                take: pageSize,
            }),
            prisma.asset.count({ where }),
        ]);

        // Batch the rating summary for every asset on this page in a single query,
        // then merge it back in — avoids one aggregate per asset (N+1).
        const ratings = await prisma.review.groupBy({
            by: ["assetId"],
            where: { assetId: { in: assets.map((a) => a.id) } },
            _avg: { rating: true },
            _count: true,
        });
        const ratingByAssetId = new Map(
            ratings.map((r) => [r.assetId, { averageRating: r._avg.rating ?? 0, reviewCount: r._count }]),
        );
        const rankById = new Map(rankedIds?.map((id, index) => [id, index]));
        if (rankedIds) assets.sort((a, b) => rankById.get(a.id)! - rankById.get(b.id)!);
        const items = assets.map((a) => ({
            ...a,
            averageRating: ratingByAssetId.get(a.id)?.averageRating ?? 0,
            reviewCount: ratingByAssetId.get(a.id)?.reviewCount ?? 0,
        }));

        return { items, total, page, pageSize };
    }

    async function getPublicAssetById({ assetId }: { assetId: number }) {
        const asset = await prisma.asset.findFirst({
            where: { id: assetId, status: "PUBLISHED", isDeleted: false },
            include: {
                files: true,
                seller: { select: { userId: true, name: true, avatarUrl: true, store: { select: { storeName: true, logoUrl: true } } } },
            },
        });
        if (!asset) {
            throw new ServiceError(404, { error: "Asset not found" });
        }

        const summary = await prisma.review.aggregate({
            where: { assetId },
            _avg: { rating: true },
            _count: true,
        });

        return {
            ...asset,
            averageRating: summary._avg.rating ?? 0,
            reviewCount: summary._count,
        };
    }

    const RELATED_LIMIT = 4;

    async function getRelatedAssets({ assetId }: { assetId: number }) {
        const asset = await prisma.asset.findFirst({
            where: { id: assetId, status: "PUBLISHED", isDeleted: false },
            select: { category: true },
        });
        if (!asset) {
            throw new ServiceError(404, { error: "Asset not found" });
        }

        const items = await prisma.asset.findMany({
            where: {
                status: "PUBLISHED",
                isDeleted: false,
                category: asset.category,
                id: { not: assetId },
            },
            include: {
                files: true,
                seller: { select: { userId: true, name: true, avatarUrl: true, store: { select: { storeName: true, logoUrl: true } } } },
            },
            orderBy: { createdAt: "desc" },
            take: RELATED_LIMIT,
        });

        return { items };
    }

    return { browseAssets, getPublicAssetById, getRelatedAssets };
}
