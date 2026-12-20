import axios from "axios";
import type { AdminAccount } from "../../../../shared/types/adminAccount";
import { ServiceError } from "../../../../shared/utils/serviceError";
import { requireNonAdminAccount } from "../lib/adminAccountGuard";
import { prisma as db } from "../lib/prisma";
import { publishUserDeleted } from "../lib/publisher";
import { deleteObject, extractKeyFromUrl } from "../lib/s3";

export function userService(prisma = db) {
    // Auth owns the account list; a profile may not exist yet for every account.
    async function listUsers(authorization: string | undefined) {
        const authUrl = (process.env.AUTH_SERVICE_URL || "http://localhost:3001").replace(/\/$/, "");
        let accounts: AdminAccount[];
        try {
            const { data } = await axios.get<AdminAccount[]>(`${authUrl}/auth/admin/accounts`, {
                headers: { authorization },
                timeout: 10_000,
            });
            accounts = data;
        } catch (error) {
            if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                throw new ServiceError(error.response.status, { error: "Unable to authorize the user list request" });
            }
            throw new ServiceError(503, { error: "Unable to load user accounts. Please try again." });
        }

        const profiles = accounts.length ? await prisma.userProfile.findMany({
            select: { userId: true, name: true, avatarUrl: true },
        }) : [];
        const profilesById = new Map(profiles.map((profile) => [profile.userId, profile]));

        return accounts.map((account) => {
            const profile = profilesById.get(account.userId);
            return {
                ...account,
                name: profile?.name ?? account.email,
                avatarUrl: profile?.avatarUrl ?? null,
                hasProfile: Boolean(profile),
            };
        });
    }

    // Admin-only: hard-delete a user.
    // 1. Delete their asset files (and avatar) from S3.
    // 2. Delete all main-api business data tied to them, in FK-safe order.
    // 3. Publish user.deleted so auth-service drops the account and
    //    notification-service clears their notifications.
    async function deleteUser(input: {
        targetUserId: number;
        requester: { userId: number };
        reason: string;
    }, authorization: string | undefined) {
        const { targetUserId, requester, reason } = input;
        await requireNonAdminAccount(authorization, targetUserId);

        const profile = await prisma.userProfile.findUnique({
            where: { userId: targetUserId },
            include: { assets: { include: { files: true } }, store: true },
        });

        if (!profile) {
            throw new ServiceError(404, { error: "User not found" });
        }

        // 1. Remove S3 objects: every file of every asset they own, plus avatar.
        for (const asset of profile.assets) {
            for (const file of asset.files) {
                await deleteObject(extractKeyFromUrl(file.fileUrl));
            }
        }
        if (profile.avatarUrl) {
            await deleteObject(extractKeyFromUrl(profile.avatarUrl));
        }
        if (profile.store?.logoUrl) {
            await deleteObject(extractKeyFromUrl(profile.store.logoUrl));
        }
        if (profile.store?.bannerUrl) {
            await deleteObject(extractKeyFromUrl(profile.store.bannerUrl));
        }

        const assetIds = profile.assets.map((asset) => asset.id);

        // 2. Delete business data in one transaction, children before parents.
        await prisma.$transaction(async (tx) => {
            // Rows referencing this user's assets (could belong to other users).
            if (assetIds.length > 0) {
                await tx.orderItem.deleteMany({ where: { assetId: { in: assetIds } } });
                await tx.cartItem.deleteMany({ where: { assetId: { in: assetIds } } });
                await tx.review.deleteMany({ where: { assetId: { in: assetIds } } });
                await tx.report.deleteMany({ where: { assetId: { in: assetIds } } });
                await tx.assetTag.deleteMany({ where: { assetId: { in: assetIds } } });
                await tx.assetFile.deleteMany({ where: { assetId: { in: assetIds } } });
            }

            // Rows where this user is the actor.
            await tx.cartItem.deleteMany({ where: { userId: targetUserId } });
            await tx.review.deleteMany({ where: { userId: targetUserId } });
            await tx.report.deleteMany({ where: { userId: targetUserId } });
            await tx.orderItem.deleteMany({ where: { order: { buyerId: targetUserId } } });
            await tx.order.deleteMany({ where: { buyerId: targetUserId } });
            await tx.activityLog.deleteMany({ where: { userId: targetUserId } });
            await tx.sellerApplication.deleteMany({ where: { userId: targetUserId } });

            // The user's own assets and store, then the profile itself.
            await tx.asset.deleteMany({ where: { sellerId: targetUserId } });
            await tx.store.deleteMany({ where: { sellerId: targetUserId } });
            await tx.userProfile.delete({ where: { userId: targetUserId } });

            // Store the reason on the admin's activity, so deleting the target
            // account does not remove the deletion record.
            await tx.activityLog.create({
                data: {
                    userId: requester.userId,
                    action: `DELETE_USER: ${reason}`,
                    targetType: "USER",
                    targetId: targetUserId,
                },
            });
        });

        // 3. Tell the other services to clean up their own data.
        await publishUserDeleted({ userId: targetUserId });
    }

    return {
        listUsers,
        deleteUser,
    };
}
