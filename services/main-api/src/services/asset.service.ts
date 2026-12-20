import { AssetCategory, ListingType, Prisma, type AudioType } from "@pasarpixel/main-client";
import { ServiceError } from "../../../../shared/utils/serviceError";
import {
    VALID_CATEGORIES,
    VALID_LISTING_TYPES,
    audioTypeError,
    validatePricing,
    type PricingFields,
} from "../lib/assetInput";
import { assetFileError, specificationsError } from "../lib/assetSpecifications";
import { prisma as db } from "../lib/prisma";
import { publishAssetApproved, publishAssetRejected, publishAssetRemoved } from "../lib/publisher";
import { deleteObject, extractKeyFromUrl, getPresignedDownloadUrl } from "../lib/s3";

type AssetChanges = Partial<PricingFields> & {
    title?: string;
    description?: string | null;
    category?: AssetCategory;
    audioType?: AudioType | null;
    listingType?: ListingType;
    isAiGenerated?: boolean;
    technicalSpecifications?: Prisma.InputJsonObject;
};

export function assetService(prisma = db) {
    async function createAsset(input: {
        userId: number;
        title: string;
        description?: string | null;
        category: AssetCategory;
        listingType: ListingType;
        isAiGenerated?: boolean;
        audioType?: AudioType | null;
        pricing: { data: PricingFields };
    }) {
        const { userId, title, description, category, listingType, isAiGenerated, audioType, pricing } = input;
        const profile = await prisma.userProfile.findUnique({ where: { userId } });
        if (!profile) {
            throw new ServiceError(404, { error: "User profile not found" });
        }

        const asset = await prisma.asset.create({
            data: {
                sellerId: userId,
                title,
                description,
                category,
                audioType: category === "SOUND_EFFECT" ? audioType ?? null : null,
                listingType,
                isAiGenerated: Boolean(isAiGenerated),
                pricePersonal: pricing.data.pricePersonal,
                priceCommercial: pricing.data.priceCommercial,
                priceSol: pricing.data.priceSol,
                priceSolPersonal: pricing.data.priceSolPersonal,
                priceSolCommercial: pricing.data.priceSolCommercial,
                currency: pricing.data.currency,
            },
        });

        return asset;
    }

    async function getMyAssets(userId: number) {
        const assets = await prisma.asset.findMany({
            where: { sellerId: userId },
            include: { _count: { select: { files: true } } },
            orderBy: { createdAt: "desc" },
        });

        return assets;
    }

    async function deleteOrTakeDownAsset(userId: number, assetId: number) {
        const asset = await prisma.asset.findUnique({
            where: { id: assetId },
            include: { files: true },
        });
        if (!asset) {
            throw new ServiceError(404, { error: "Asset not found" });
        }
        if (asset.sellerId !== userId) {
            throw new ServiceError(403, { error: "You do not own this asset" });
        }

        if (asset.status === "DRAFT") {
            for (const file of asset.files) {
                const key = extractKeyFromUrl(file.fileUrl);
                await deleteObject(key);
                if (file.previewUrl) await deleteObject(extractKeyFromUrl(file.previewUrl));
            }
            await prisma.assetFile.deleteMany({ where: { assetId } });
            await prisma.asset.delete({ where: { id: assetId } });
            return;
        }

        if (asset.status === "PUBLISHED") {
            const updated = await prisma.asset.update({
                where: { id: assetId },
                data: { status: "TAKEN_DOWN", isDeleted: true },
            });

            await publishAssetRemoved({
                sellerId: asset.sellerId,
                assetId: asset.id,
                assetTitle: asset.title,
            });

            return updated;
        }

        throw new ServiceError(409, {
            error: `Cannot delete asset in ${asset.status} status. Use cancel-submission for PENDING_REVIEW.`,
        });
    }

    async function updateAsset(userId: number, assetId: number, changes: AssetChanges) {
        const { title, description, category, listingType, isAiGenerated, audioType } = changes;

        const asset = await prisma.asset.findUnique({ where: { id: assetId }, include: { files: true } });
        if (!asset || asset.isDeleted) {
            throw new ServiceError(404, { error: "Asset not found" });
        }
        if (asset.sellerId !== userId) {
            throw new ServiceError(403, { error: "You do not own this asset" });
        }
        if (asset.status === "PUBLISHED") {
            if (Object.keys(changes).length !== 1 || !Object.prototype.hasOwnProperty.call(changes, "description")) {
                throw new ServiceError(409, { error: "Only the description of a published asset can be edited" });
            }
            if (typeof description !== "string") {
                throw new ServiceError(400, { error: "description must be a string" });
            }
            const updated = await prisma.asset.update({
                where: { id: assetId, sellerId: userId, status: "PUBLISHED", isDeleted: false },
                data: { description: description.trim() || null },
            });
            return updated;
        }
        if (asset.status !== "DRAFT") {
            throw new ServiceError(409, { error: "Only draft assets or published descriptions can be edited" });
        }

        if (title !== undefined && (typeof title !== "string" || title.trim().length === 0)) {
            throw new ServiceError(400, { error: "title must be a non-empty string" });
        }
        if (category !== undefined && !VALID_CATEGORIES.includes(category)) {
            throw new ServiceError(400, { error: `category must be one of: ${VALID_CATEGORIES.join(", ")}` });
        }
        if (listingType !== undefined && !VALID_LISTING_TYPES.includes(listingType)) {
            throw new ServiceError(400, { error: `listingType must be one of: ${VALID_LISTING_TYPES.join(", ")}` });
        }

        const effectiveCategory = category ?? asset.category;
        if (category !== undefined && category !== asset.category) {
            const files = asset.files ?? [];
            const invalid = files.map(file => assetFileError(effectiveCategory, file.fileUrl, file.fileType, file.purpose)).find(Boolean);
            if (invalid) { throw new ServiceError(400, { error: `${invalid} Remove incompatible files before changing category.` }); }
        }
        if (changes.technicalSpecifications !== undefined) {
            const error = specificationsError(effectiveCategory, changes.technicalSpecifications);
            if (error) { throw new ServiceError(400, { error }); }
        }
        const effectiveAudioType = audioType !== undefined ? audioType : asset.category === "SOUND_EFFECT" ? asset.audioType : null;
        const typeError = audioTypeError(effectiveCategory, effectiveCategory === "SOUND_EFFECT" ? effectiveAudioType : audioType);
        if (typeError) {
            throw new ServiceError(400, { error: typeError });
        }

        const data: AssetChanges = {};
        if (title !== undefined) data.title = title.trim();
        if (description !== undefined) data.description = description || null;
        if (category !== undefined) data.category = category;
        if (changes.technicalSpecifications !== undefined) data.technicalSpecifications = changes.technicalSpecifications;
        else if (category !== undefined && category !== asset.category) data.technicalSpecifications = {};
        if ((category ?? asset.category) !== "SOUND_EFFECT") data.audioType = null;
        else if (audioType !== undefined) data.audioType = audioType;
        if (listingType !== undefined) data.listingType = listingType;
        if (isAiGenerated !== undefined) data.isAiGenerated = Boolean(isAiGenerated);

        const pricingTouched =
            changes.pricePersonal !== undefined ||
            changes.priceCommercial !== undefined ||
            changes.priceSol !== undefined ||
            changes.priceSolPersonal !== undefined ||
            changes.priceSolCommercial !== undefined ||
            changes.currency !== undefined;

        if (pricingTouched) {
            const effectiveListingType = (listingType ?? asset.listingType) as ListingType;
            const pricing = validatePricing({ ...asset, priceSolPersonal: asset.priceSolPersonal?.toFixed(9),
                priceSolCommercial: asset.priceSolCommercial?.toFixed(9), ...changes }, effectiveListingType);
            if (!pricing.ok) {
                throw new ServiceError(400, { error: pricing.error });
            }
            if (changes.pricePersonal !== undefined) data.pricePersonal = pricing.data.pricePersonal;
            if (changes.priceCommercial !== undefined) data.priceCommercial = pricing.data.priceCommercial;
            if (changes.priceSol !== undefined || changes.priceSolPersonal !== undefined || changes.priceSolCommercial !== undefined) data.priceSol = pricing.data.priceSol;
            if (changes.priceSolPersonal !== undefined) data.priceSolPersonal = pricing.data.priceSolPersonal;
            if (changes.priceSolCommercial !== undefined) data.priceSolCommercial = pricing.data.priceSolCommercial;
            if (changes.currency !== undefined) data.currency = pricing.data.currency;
        }

        const updated = await prisma.asset.update({
            where: { id: assetId },
            data,
        });

        return updated;
    }

    async function cancelSubmission(userId: number, assetId: number) {
        const asset = await prisma.asset.findUnique({ where: { id: assetId } });
        if (!asset || asset.isDeleted) {
            throw new ServiceError(404, { error: "Asset not found" });
        }
        if (asset.sellerId !== userId) {
            throw new ServiceError(403, { error: "You do not own this asset" });
        }
        if (asset.status !== "PENDING_REVIEW") {
            throw new ServiceError(409, { error: "Only assets pending review can have their submission cancelled" });
        }

        const updated = await prisma.asset.updateManyAndReturn({
            where: { id: assetId, sellerId: userId, status: "PENDING_REVIEW", isDeleted: false },
            data: { status: "DRAFT" },
        });
        if (!updated.length) {
            throw new ServiceError(409, { error: "This submission is no longer pending review" });
        }
        return updated[0];
    }

    // Move a REJECTED asset back to DRAFT so the seller can fix what was flagged
    // and re-submit. Existing files are kept; the old rejection reason is cleared.
    async function reopenRejected(userId: number, assetId: number) {
        const asset = await prisma.asset.findUnique({ where: { id: assetId } });
        if (!asset || asset.isDeleted) {
            throw new ServiceError(404, { error: "Asset not found" });
        }
        if (asset.sellerId !== userId) {
            throw new ServiceError(403, { error: "You do not own this asset" });
        }
        if (asset.status !== "REJECTED") {
            throw new ServiceError(409, { error: "Only rejected assets can be reopened" });
        }

        const updated = await prisma.asset.update({
            where: { id: assetId },
            data: { status: "DRAFT", rejectionReason: null },
        });

        return updated;
    }

    async function getPendingReviewAssets() {
        const assets = await prisma.asset.findMany({
            where: { status: "PENDING_REVIEW", isDeleted: false },
            include: {
                _count: { select: { files: true } },
                seller: { select: { userId: true, name: true, email: true } },
            },
            orderBy: { createdAt: "asc" },
        });

        return assets;
    }

    async function getAssetById(userId: number, assetId: number) {
        const asset = await prisma.asset.findUnique({
            where: { id: assetId },
            include: { files: true },
        });
        if (!asset || asset.isDeleted) {
            throw new ServiceError(404, { error: "Asset not found" });
        }

        if (asset.status === "DRAFT" && asset.sellerId !== userId) {
            throw new ServiceError(403, { error: "You do not have access to this asset" });
        }

        return asset;
    }

    // GET /assets/:id/review — full detail for an admin reviewing an asset.
    // Returns the asset, all its files, the seller's profile, and their approved
    // store application so the admin can vet store + files before approving.
    async function getAssetForReview(assetId: number) {
        const asset = await prisma.asset.findUnique({
            where: { id: assetId },
            include: {
                files: true,
                seller: {
                    select: { userId: true, name: true, email: true, bio: true, avatarUrl: true },
                },
            },
        });
        if (!asset || asset.isDeleted) {
            throw new ServiceError(404, { error: "Asset not found" });
        }

        // Store details (storeName, etc.) live on the seller's approved application,
        // not the user profile. Fetch the latest approved one for context.
        const application = await prisma.sellerApplication.findFirst({
            where: { userId: asset.sellerId, status: "APPROVED" },
            orderBy: { reviewedAt: "desc" },
            select: { storeName: true, reason: true, portfolioLink: true },
        });

        return { ...asset, store: application };
    }

    // GET /assets/:id/files/:fileId/download-url — short-lived signed link so an
    // admin can open/download an asset file (incl. the private ORIGINAL) while
    // reviewing it, without going through a purchase.
    async function getAssetFileDownloadUrl(assetId: number, fileId: number) {
        const file = await prisma.assetFile.findUnique({ where: { id: fileId } });
        if (!file || file.assetId !== assetId) {
            throw new ServiceError(404, { error: "File not found" });
        }

        const key = extractKeyFromUrl(file.fileUrl);
        const { url, expiresIn } = await getPresignedDownloadUrl(key);
        return { downloadUrl: url, expiresIn };
    }

    async function submitForReview(userId: number, assetId: number) {
        const asset = await prisma.asset.findUnique({
            where: { id: assetId },
            include: { files: true },
        });
        if (!asset || asset.isDeleted) {
            throw new ServiceError(404, { error: "Asset not found" });
        }
        if (asset.sellerId !== userId) {
            throw new ServiceError(403, { error: "You do not own this asset" });
        }
        if (asset.status !== "DRAFT") {
            throw new ServiceError(409, { error: "Only draft assets can be submitted for review" });
        }
        if (asset.files.length === 0) {
            throw new ServiceError(400, { error: "Asset must have at least one file before submission" });
        }

        const invalid = asset.files.map(file => assetFileError(asset.category, file.fileUrl, file.fileType, file.purpose)).find(Boolean);
        if (invalid) { throw new ServiceError(400, { error: invalid }); }
        if (!asset.files.some(file => file.purpose === "ORIGINAL")) {
            throw new ServiceError(400, { error: "Upload at least one original source file before submission" });
        }

        if (asset.category === "ANIMATION") {
            const has3d = asset.files.some(
                (f) => f.purpose === "ORIGINAL" && /\.(glb|fbx|blend)$/i.test(f.fileUrl),
            );
            const hasVideo = asset.files.some((f) => f.purpose === "PREVIEW" && /\.mp4$/i.test(f.fileUrl));
            if (!has3d) {
                throw new ServiceError(400, { error: "Animation assets must include a 3D file (.glb, .fbx, or .blend)" });
            }
            if (!hasVideo) {
                throw new ServiceError(400, { error: "Animation assets must include an MP4 preview video" });
            }
        }

        if (asset.category === "THREE_D_MODEL") {
            const hasPreviewGlb = asset.files.some(
                (f) => /\.glb$/i.test(f.fileUrl) && (f.purpose === "PREVIEW" || !!f.previewUrl),
            );
            const hasOriginal = asset.files.some((f) => f.purpose === "ORIGINAL");
            if (!hasPreviewGlb) {
                throw new ServiceError(400, {
                    error: "3D Model assets must include a preview .glb file for the interactive 3D viewer",
                });
            }
            if (!hasOriginal) {
                throw new ServiceError(400, {
                    error: "3D Model assets must include the original file for buyers to download",
                });
            }
        }

        // These categories require a public cover uploaded during review.
        const COVER_REQUIRED: AssetCategory[] = [
            "THREE_D_MODEL",
            "VIDEO",
            "ANIMATION",
        ];
        if (COVER_REQUIRED.includes(asset.category)) {
            const hasImage = asset.files.some((f) => f.purpose === "PREVIEW" && f.fileType.startsWith("image/"));
            if (!hasImage) {
                throw new ServiceError(400, {
                    error: "This asset must include a cover image (shown as the marketplace thumbnail)",
                });
            }
        }

        if (asset.listingType === "BLOCKCHAIN") {
            if (asset.priceSolPersonal == null && asset.priceSolCommercial == null) {
                throw new ServiceError(400, { error: "Set a Personal or Commercial SOL price before submission" });
            }
        } else {
            if (asset.pricePersonal === null && asset.priceCommercial === null) {
                throw new ServiceError(400, {
                    error: "At least one license tier (Personal or Commercial) must have a price before submission",
                });
            }
        }

        const updated = await prisma.asset.update({
            where: { id: assetId },
            data: { status: "PENDING_REVIEW" },
        });

        return updated;
    }

    async function approveAsset(actorId: number, targetId: number) {
        return reviewAsset(actorId, targetId, null);
    }

    async function rejectAsset({ reason }: { reason: string }, actorId: number, targetId: number) {
        return reviewAsset(actorId, targetId, reason.trim());
    }

    async function reviewAsset(actorId: number, assetId: number, rejectionReason: string | null) {
        const approving = rejectionReason === null;
        const updated = await prisma.$transaction(async (tx) => {
            const result = await tx.asset.updateMany({
                where: { id: assetId, status: "PENDING_REVIEW", isDeleted: false },
                data: { status: approving ? "PUBLISHED" : "REJECTED", rejectionReason },
            });
            if (!result.count) return null;
            await tx.assetReviewLog.create({
                data: {
                    assetId,
                    adminUserId: actorId,
                    action: approving ? "APPROVE" : "REJECT",
                    reason: rejectionReason,
                },
            });
            return tx.asset.findUniqueOrThrow({ where: { id: assetId } });
        });

        if (!updated) {
            const asset = await prisma.asset.findUnique({ where: { id: assetId }, select: { isDeleted: true } });
            if (!asset || asset.isDeleted) {
                throw new ServiceError(404, { error: "Asset not found" });
            }
            throw new ServiceError(409, { error: "Only assets pending review can be " + (approving ? "approved" : "rejected") });
        }

        const event = { sellerId: updated.sellerId, assetId, assetTitle: updated.title };
        if (approving) {
            await publishAssetApproved(event);
        } else {
            await publishAssetRejected({ ...event, rejectionReason });
        }
        return updated;
    }

    return {
        createAsset,
        getMyAssets,
        deleteOrTakeDownAsset,
        updateAsset,
        cancelSubmission,
        reopenRejected,
        getPendingReviewAssets,
        getAssetById,
        getAssetForReview,
        getAssetFileDownloadUrl,
        submitForReview,
        approveAsset,
        rejectAsset,
    };
}
