import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { ServiceError } from "../../../../shared/utils/serviceError";
import { nftDownloadName } from "../lib/nftDownloadName";
import { buildManifest, publicObjectUrl, sha256 } from "../lib/nftSnapshot";
import { prisma as db } from "../lib/prisma";
import { extractKeyFromUrl, getObjectBuffer, putNftOriginalSnapshot } from "../lib/s3";

export function nftSnapshotService(prisma = db) {
    async function publicObject(body: Buffer, contentType: string) {
        const hash = sha256(body);
        await prisma.nftPublicObject.upsert({ where: { hash }, create: { hash, body: Uint8Array.from(body), contentType }, update: {} });
        return hash;
    }

    async function logoHash() {
        const source = await readFile(join(process.cwd(), "assets/pasarpixel-logo.jpeg"));
        const bytes = await sharp(source, { limitInputPixels: 40_000_000 }).rotate()
            .resize(1024, 1024, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
        return publicObject(bytes, "image/png");
    }

    async function publicLogoUri() {
        return publicObjectUrl(await logoHash());
    }

    async function getNftContent({ hash }: { hash: string }) {
        const object = await prisma.nftPublicObject.findUnique({ where: { hash } });
        if (!object) { throw new ServiceError(404); }
        return object;
    }

    async function getMintEligibility({ assetId }: { assetId: number }) {
        const asset = await prisma.asset.findFirst({ where: { id: assetId, status: "PUBLISHED", listingType: "BLOCKCHAIN", isDeleted: false, hiddenByRevoke: false }, select: { id: true, sellerId: true } });
        if (!asset) { throw new ServiceError(404, { error: "Listing is not available for minting" }); }
        return asset;
    }

    async function getMintSnapshot({ assetId }: { assetId: number }, actorId: number) {
        const asset = await prisma.asset.findUnique({ where: { id: assetId }, include: { files: true } });
        if (!asset || asset.sellerId !== actorId) { throw new ServiceError(404, { error: "Listing not found" }); }
        if (asset.listingType !== "BLOCKCHAIN" || asset.status !== "PUBLISHED" || asset.isDeleted || asset.hiddenByRevoke) {
            throw new ServiceError(409, { error: "Only approved, available blockchain listings can be minted" });
        }
        let snapshot = await prisma.assetMintSnapshot.findUnique({ where: { assetId } });
        if (!snapshot) {
            const originals = asset.files.filter(file => file.purpose === "ORIGINAL");
            if (!originals.length) { throw new ServiceError(409, { error: "Upload original files before minting" }); }
            const listingRef = randomUUID();
            const privateFiles = [];
            const manifestFiles = [];
            for (const file of originals) {
                const bytes = await getObjectBuffer(extractKeyFromUrl(file.fileUrl));
                if (bytes.length !== file.fileSize || bytes.length > 100 * 1024 * 1024) {
                    throw new ServiceError(409, { error: "An original file has changed. Upload and review a new listing." });
                }
                const hash = sha256(bytes);
                const key = await putNftOriginalSnapshot(hash, bytes);
                const reference = sha256(`${listingRef}:${file.id}`);
                manifestFiles.push({ reference, size: bytes.length, hash });
                privateFiles.push({ reference, key, fileType: file.fileType, size: bytes.length, hash,
                    name: nftDownloadName({ name: extractKeyFromUrl(file.fileUrl).split("/").pop(), fileType: file.fileType }, privateFiles.length) });
            }
            const manifestHash = await publicObject(Buffer.from(buildManifest(listingRef, manifestFiles)), "application/json");
            // Use the same brand artwork for every NFT, regardless of asset category.
            const previewHash = await logoHash();
            try {
                snapshot = await prisma.assetMintSnapshot.create({ data: { assetId, listingRef, title: asset.title, manifestHash, previewHash, originals: privateFiles } });
            } catch (error) {
                if ((error as { code?: string }).code !== "P2002") throw error;
                snapshot = await prisma.assetMintSnapshot.findUniqueOrThrow({ where: { assetId } });
            }
        }
        // Recheck moderation after storage work; snapshots remain immutable even on takedown.
        const available = await prisma.asset.findFirst({ where: { id: assetId, sellerId: actorId, status: "PUBLISHED", isDeleted: false, hiddenByRevoke: false } });
        if (!available) { throw new ServiceError(409, { error: "Listing is no longer available for minting" }); }
        return { assetId, sellerId: asset.sellerId, listingRef: snapshot.listingRef, title: snapshot.title,
            manifestHash: snapshot.manifestHash, manifestUri: publicObjectUrl(snapshot.manifestHash), previewUri: publicObjectUrl(snapshot.previewHash) };
    }

    return {
        getNftContent,
        getMintEligibility,
        getMintSnapshot,
        publicLogoUri,
    };
}
