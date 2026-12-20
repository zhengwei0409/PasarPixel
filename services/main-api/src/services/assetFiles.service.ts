import { AssetFilePurpose } from "@pasarpixel/main-client";
import { ServiceError } from "../../../../shared/utils/serviceError";
import { MAX_TOTAL_SIZE } from "../lib/assetInput";
import { assetFileError } from "../lib/assetSpecifications";
import { audioMetadata } from "../lib/audioMetadata";
import { generateAudioPreview } from "../lib/audioPreview";
import { buildPublicFileUrl, sanitizeFileName } from "../lib/files";
import { generateFontPreview } from "../lib/fontPreview";
import { imageDimensions } from "../lib/imageDimensions";
import { prisma as db } from "../lib/prisma";
import {
    copyObjectForPreview,
    deleteObject,
    extractKeyFromUrl,
    getObjectBuffer,
    getPresignedUploadUrl,
    putObjectBuffer,
} from "../lib/s3";
import { videoMetadata, type VideoMetadata } from "../lib/videoMetadata";
import { generateVideoPreview } from "../lib/videoPreview";
import { watermarkImage } from "../lib/watermark";

export function assetFilesService(prisma = db) {
    async function checkUpload(
        userId: number, assetId: number, fileName: string, fileType: string, fileSize: number, purpose?: AssetFilePurpose,
    ) {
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
        if (asset.status !== "DRAFT") {
            throw new ServiceError(409, { error: "Files can only be added to draft assets" });
        }

        const formatError = assetFileError(asset.category, fileName, fileType, purpose === "PREVIEW" ? "PREVIEW" : "ORIGINAL");
        if (formatError) { throw new ServiceError(400, { error: formatError }); }

        const currentTotal = asset.files.reduce((sum, f) => sum + f.fileSize, 0);
        if (currentTotal + fileSize > MAX_TOTAL_SIZE) {
            throw new ServiceError(400, {
                error: `Total listing size would exceed ${MAX_TOTAL_SIZE} bytes (500 MB)`,
            });
        }
        return asset;
    }

    async function getUploadUrl(input: {
        userId: number;
        assetId: number;
        fileName: string;
        fileType: string;
        fileSize: number;
        purpose: AssetFilePurpose | undefined;
    }) {
        const { userId, assetId, fileName, fileType, fileSize, purpose } = input;
        await checkUpload(userId, assetId, fileName, fileType, fileSize, purpose);

        // PREVIEW files (e.g. a low-poly glb) live under the public previews/ prefix
        // so they can be shown to anyone. ORIGINAL paid files stay under assets/,
        // which is private and only served through the authenticated download.
        const prefix = purpose === "PREVIEW" ? "previews" : "assets";
        const safeName = sanitizeFileName(fileName);
        const key = `${prefix}/${userId}/${assetId}/${Date.now()}-${safeName}`;

        const result = await getPresignedUploadUrl({
            key,
            contentType: fileType,
            contentLength: fileSize,
        });

        return { uploadUrl: result.url, key: result.key, expiresIn: result.expiresIn };
    }

    async function registerFile(input: {
        userId: number;
        assetId: number;
        key: string;
        fileType: string;
        fileSize: number;
        filePurpose: AssetFilePurpose;
    }) {
        const { userId, assetId, key, fileType, fileSize, filePurpose } = input;
        const asset = await checkUpload(userId, assetId, key, fileType, fileSize, filePurpose);
        const fileUrl = buildPublicFileUrl(key);
        let previewUrl: string | null = null;
        let dimensions: { width: number; height: number } | VideoMetadata | { durationSeconds: number } | undefined;

        // Auto-generated previews (watermark, clip, etc.) must be publicly readable,
        // so derive their key under previews/ — the original may now live under the
        // private assets/ prefix. A PREVIEW file is already a preview, so skip this.
        const previewBaseKey = `previews/${userId}/${assetId}/${key.split("/").pop()}`.replace(/(\.[^.]+)?$/, "");

        if (filePurpose === "PREVIEW") {
            // No derived preview needed; the uploaded file itself is the preview.
        } else if (fileType.startsWith("image/")) {
            try {
                const original = await getObjectBuffer(key);
                dimensions = await imageDimensions(original);
                const watermarked = await watermarkImage(original);
                previewUrl = await putObjectBuffer({
                    key: previewBaseKey + ".preview.jpg",
                    body: watermarked,
                    contentType: "image/jpeg",
                });
            } catch (err) {
                console.error("Watermark generation failed", { key, err });
            }
        } else if (asset.category === "ANIMATION" && fileType.startsWith("video/")) {
            try {
                const original = await getObjectBuffer(key);
                try {
                    dimensions = await videoMetadata(original);
                } catch {
                    console.error("Video metadata could not be read", { assetId });
                }
                const preview = await generateVideoPreview(original, { fullLength: true });
                previewUrl = await putObjectBuffer({
                    key: previewBaseKey + ".preview.mp4",
                    body: preview,
                    contentType: "video/mp4",
                });
            } catch (err) {
                console.error("Animation video preview generation failed", { key, err });
            }
        } else if (fileType.startsWith("video/")) {
            try {
                const original = await getObjectBuffer(key);
                try {
                    dimensions = await videoMetadata(original);
                } catch {
                    console.error("Video metadata could not be read", { assetId });
                }
                const preview = await generateVideoPreview(original);
                previewUrl = await putObjectBuffer({
                    key: previewBaseKey + ".preview.mp4",
                    body: preview,
                    contentType: "video/mp4",
                });
            } catch (err) {
                console.error("Video preview generation failed", { key, err });
            }
        } else if (fileType.startsWith("audio/")) {
            try {
                const original = await getObjectBuffer(key);
                try {
                    dimensions = await audioMetadata(original);
                } catch {
                    console.error("Audio metadata could not be read", { assetId });
                }
                const preview = await generateAudioPreview(original);
                previewUrl = await putObjectBuffer({
                    key: previewBaseKey + ".preview.m4a",
                    body: preview,
                    contentType: "audio/mp4",
                });
            } catch (err) {
                console.error("Audio preview generation failed", { key, err });
            }
        } else if (
            fileType.startsWith("font/") ||
            fileType.includes("font") ||
            /\.(ttf|otf|woff2?|eot)$/i.test(key)
        ) {
            try {
                const original = await getObjectBuffer(key);
                const preview = await generateFontPreview(original);
                previewUrl = await putObjectBuffer({
                    key: previewBaseKey + ".preview.png",
                    body: preview,
                    contentType: "image/png",
                });
            } catch (err) {
                console.error("Font preview generation failed", { key, err });
            }
        }

        let file = await prisma.assetFile.create({
            data: {
                assetId,
                fileType,
                fileSize,
                fileUrl,
                previewUrl,
                purpose: filePurpose,
                ...dimensions,
            },
        });

        if (asset.category === "THREE_D_MODEL" && filePurpose === "ORIGINAL" && /\.glb$/i.test(key)) {
            try { file = await createGlbPreview(file, userId); }
            catch (err) { console.error("GLB preview copy failed", { assetId, fileId: file.id, err }); }
        }

        return file;
    }

    async function createGlbPreview(file: { id: number; assetId: number; fileUrl: string; previewUrl: string | null }, sellerId: number) {
        const previewUrl = await copyObjectForPreview(
            extractKeyFromUrl(file.fileUrl),
            `previews/${sellerId}/${file.assetId}/source-${file.id}.glb`,
        );
        return prisma.assetFile.update({ where: { id: file.id }, data: { previewUrl } });
    }

    // Existing drafts can reuse an already uploaded GLB without another browser upload.
    async function reuseGlbPreview({ assetId, fileId }: { assetId: number; fileId: number }, actorId: number) {
        const asset = await prisma.asset.findUnique({ where: { id: assetId }, include: { files: true } });
        if (!asset || asset.isDeleted) { throw new ServiceError(404, { error: "Asset not found" }); }
        if (asset.sellerId !== actorId) { throw new ServiceError(403, { error: "You do not own this asset" }); }
        if (asset.status !== "DRAFT") { throw new ServiceError(409, { error: "Previews can only be prepared for drafts" }); }
        const file = asset.files.find(file => file.id === fileId);
        if (asset.category !== "THREE_D_MODEL" || !file || file.purpose !== "ORIGINAL" || !/\.glb$/i.test(file.fileUrl)) {
            throw new ServiceError(400, { error: "Choose an original GLB from this 3D asset" });
        }
        if (file.previewUrl) { return file; }
        try { return await createGlbPreview(file, asset.sellerId); }
        catch { throw new ServiceError(502, { error: "Could not prepare the GLB preview. Please retry." }); }
    }

    async function deleteFile(userId: number, assetId: number, fileId: number) {
        const asset = await prisma.asset.findUnique({ where: { id: assetId } });
        if (!asset) {
            throw new ServiceError(404, { error: "Asset not found" });
        }
        if (asset.sellerId !== userId) {
            throw new ServiceError(403, { error: "You do not own this asset" });
        }
        if (asset.status !== "DRAFT") {
            throw new ServiceError(409, { error: "Files can only be deleted from draft assets" });
        }

        const file = await prisma.assetFile.findUnique({ where: { id: fileId } });
        if (!file || file.assetId !== assetId) {
            throw new ServiceError(404, { error: "File not found" });
        }

        const key = extractKeyFromUrl(file.fileUrl);
        await deleteObject(key);
        if (file.previewUrl) await deleteObject(extractKeyFromUrl(file.previewUrl));
        await prisma.assetFile.delete({ where: { id: fileId } });
    }

    return { getUploadUrl, registerFile, reuseGlbPreview, deleteFile };
}
