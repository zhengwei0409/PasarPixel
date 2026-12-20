import { Currency } from "@pasarpixel/main-client";
import { ServiceError } from "../../../../shared/utils/serviceError";
import { buildPublicFileUrl, sanitizeFileName } from "../lib/files";
import { prisma as db } from "../lib/prisma";
import { deleteObject, extractKeyFromUrl, getPresignedUploadUrl } from "../lib/s3";

export function profileService(prisma = db) {
    async function getMyProfile(userId: number) {
        const profile = await prisma.userProfile.findUnique({
            where: { userId },
        });

        if (!profile) {
            throw new ServiceError(404, { error: "Profile not found" });
        }

        return profile;
    }

    async function getAvatarUploadUrl(input: {
        userId: number;
        fileName: string;
        fileType: string;
        fileSize: number;
    }) {
        const { userId, fileName, fileType, fileSize } = input;
        const safeName = sanitizeFileName(fileName);
        const key = `avatars/${userId}/${Date.now()}-${safeName}`;

        const result = await getPresignedUploadUrl({
            key,
            contentType: fileType,
            contentLength: fileSize,
        });

        return { uploadUrl: result.url, key: result.key, expiresIn: result.expiresIn };
    }

    async function updateAvatar({ userId, key }: { userId: number; key: string }) {
        const profile = await prisma.userProfile.findUnique({ where: { userId } });
        if (!profile) {
            throw new ServiceError(404, { error: "Profile not found" });
        }

        if (profile.avatarUrl) {
            try {
                await deleteObject(extractKeyFromUrl(profile.avatarUrl));
            } catch {
                // ignore — old object may already be gone
            }
        }

        const updated = await prisma.userProfile.update({
            where: { userId },
            data: { avatarUrl: buildPublicFileUrl(key) },
        });

        return updated;
    }

    async function deleteAvatar(userId: number) {
        const profile = await prisma.userProfile.findUnique({ where: { userId } });
        if (!profile) {
            throw new ServiceError(404, { error: "Profile not found" });
        }

        if (profile.avatarUrl) {
            try {
                await deleteObject(extractKeyFromUrl(profile.avatarUrl));
            } catch {
                // ignore
            }
        }

        const updated = await prisma.userProfile.update({
            where: { userId },
            data: { avatarUrl: null },
        });

        return updated;
    }

    async function updateMyProfile(input: {
        userId: number;
        name?: string;
        bio?: string | null;
        phone?: string | null;
        country?: string | null;
        billingAddress?: string | null;
        preferredCurrency: Currency | undefined;
        socialLinkUrls: string[] | undefined;
    }) {
        const { userId, name, bio, phone, country, billingAddress, preferredCurrency, socialLinkUrls } = input;
        const updated = await prisma.userProfile.update({
            where: { userId },
            data: {
                ...(name !== undefined && { name }),
                ...(bio !== undefined && { bio }),
                ...(phone !== undefined && { phone }),
                ...(country !== undefined && { country }),
                ...(billingAddress !== undefined && { billingAddress }),
                ...(preferredCurrency !== undefined && { preferredCurrency }),
                ...(socialLinkUrls !== undefined && { socialLinks: socialLinkUrls }),
            },
        });

        return updated;
    }

    return {
        getMyProfile,
        getAvatarUploadUrl,
        updateAvatar,
        deleteAvatar,
        updateMyProfile,
    };
}
