import { ServiceError } from "../../../../shared/utils/serviceError";
import { requireNonAdminAccount } from "../lib/adminAccountGuard";
import { sanitizeFileName } from "../lib/files";
import { prisma as db } from "../lib/prisma";
import {
    publishSellerApproved,
    publishSellerReinstated,
    publishSellerRejected,
    publishSellerRevoked,
} from "../lib/publisher";
import { getPresignedDownloadUrl, getPresignedUploadUrl } from "../lib/s3";

export function sellerApplicationService(prisma = db) {
    async function getIdDocumentUploadUrl(input: {
        userId: number;
        fileName: string;
        fileType: string;
        fileSize: number;
    }) {
        const { userId, fileName, fileType, fileSize } = input;
        const safeName = sanitizeFileName(fileName);
        const key = `seller-ids/${userId}/${Date.now()}-${safeName}`;

        const result = await getPresignedUploadUrl({
            key,
            contentType: fileType,
            contentLength: fileSize,
        });

        return { uploadUrl: result.url, key: result.key, expiresIn: result.expiresIn };
    }

    async function submitApplication(input: {
        userId: number;
        storeName: string;
        reason: string;
        portfolioLink?: string;
        fullName: string;
        address: string;
        idDocumentKey: string;
        dob: Date;
    }) {
        const { userId, storeName, reason, portfolioLink, fullName, address, idDocumentKey, dob } = input;
        const profile = await prisma.userProfile.findUnique({ where: { userId } });
        if (!profile) {
            throw new ServiceError(404, { error: "User profile not found" });
        }

        const existing = await prisma.sellerApplication.findFirst({
            where: { userId, status: { in: ["PENDING", "APPROVED"] } },
        });
        if (existing) {
            throw new ServiceError(409, { error: "You already have a pending or approved application" });
        }

        const application = await prisma.sellerApplication.create({
            data: { userId, storeName, reason, portfolioLink, fullName, dateOfBirth: dob, address, idDocumentKey },
        });

        return application;
    }

    async function getMyApplication(userId: number) {
        const application = await prisma.sellerApplication.findFirst({
            where: { userId },
            orderBy: { createdAt: "desc" },
        });

        if (!application) {
            throw new ServiceError(404, { error: "No application found" });
        }

        return application;
    }

    // A previous revocation remains in application history after a seller reapplies.
    // Do not offer reinstatement while a new application is pending or approved.
    const reinstatable = {
        user: { sellerApplications: { none: { OR: [{ status: "PENDING" as const }, { status: "APPROVED" as const }] } } },
    };

    async function listApplications({ status }: { status: "PENDING" | "APPROVED" | "REJECTED" | "REVOKED" | undefined }) {
        const applications = await prisma.sellerApplication.findMany({
            where: status === "REVOKED" ? { status, ...reinstatable } : status ? { status } : undefined,
            distinct: status === "REVOKED" ? ["userId"] : undefined,
            include: { user: { select: { name: true, avatarUrl: true } } },
            orderBy: { createdAt: "desc" },
        });

        return applications;
    }

    async function getApplication({ id }: { id: number }) {
        const application = await prisma.sellerApplication.findUnique({
            where: { id },
            include: { user: { select: { name: true, email: true, avatarUrl: true } } },
        });

        if (!application) {
            throw new ServiceError(404, { error: "Application not found" });
        }

        return application;
    }

    async function getIdDocumentDownloadUrl({ id }: { id: number }) {
        const application = await prisma.sellerApplication.findUnique({ where: { id } });
        if (!application) {
            throw new ServiceError(404, { error: "Application not found" });
        }
        if (!application.idDocumentKey) {
            throw new ServiceError(404, { error: "This application has no ID document" });
        }

        const { url, expiresIn } = await getPresignedDownloadUrl(application.idDocumentKey);
        return { downloadUrl: url, expiresIn };
    }

    async function sellerEmail(authorization: string | undefined, userId: number) {
        const account = await requireNonAdminAccount(authorization, userId);
        const email = typeof account.email === "string" ? account.email.trim() : "";
        if (!email) {
            throw new ServiceError(409, { error: "The seller needs an account email before this action" });
        }
        return email;
    }

    async function approveApplication(actorId: number, authorization: string | undefined, id: number) {
        const application = await prisma.sellerApplication.findUnique({ where: { id } });
        if (!application) {
            throw new ServiceError(404, { error: "Application not found" });
        }
        if (application.status !== "PENDING") {
            throw new ServiceError(409, { error: "Application is not pending" });
        }

        const email = await sellerEmail(authorization, application.userId);

        const approved = await prisma.$transaction(async (tx) => {
            const updated = await tx.sellerApplication.updateMany({
                where: { id, status: "PENDING" },
                data: { status: "APPROVED", reviewedAt: new Date() },
            });
            if (updated.count === 0) return false;

            // Re-approval after a revoke preserves the seller's existing store.
            await tx.store.upsert({
                where: { sellerId: application.userId },
                create: { sellerId: application.userId, storeName: application.storeName },
                update: {},
            });

            await tx.roleChangeLog.create({
                data: {
                    targetUserId: application.userId,
                    adminUserId: actorId,
                    action: "GRANT",
                    role: "SELLER",
                },
            });
            return true;
        });
        if (!approved) {
            throw new ServiceError(409, { error: "Application is not pending" });
        }

        await publishSellerApproved({
            userId: application.userId,
            email,
            storeName: application.storeName,
        });

        return { message: "Application approved" };
    }

    async function rejectApplication({ id, adminNote }: { id: number; adminNote: string }, authorization: string | undefined) {
        const application = await prisma.sellerApplication.findUnique({ where: { id } });
        if (!application) {
            throw new ServiceError(404, { error: "Application not found" });
        }
        if (application.status !== "PENDING") {
            throw new ServiceError(409, { error: "Application is not pending" });
        }

        const email = await sellerEmail(authorization, application.userId);
        const result = await prisma.sellerApplication.updateMany({
            where: { id, status: "PENDING" },
            data: { status: "REJECTED", adminNote, reviewedAt: new Date() },
        });
        if (!result.count) {
            throw new ServiceError(409, { error: "Application is not pending" });
        }

        await publishSellerRejected({ userId: application.userId, email, storeName: application.storeName, adminNote });
        return { message: "Application rejected" };
    }

    async function revokeSeller(input: {
        adminNote: string;
    }, actorId: number, authorization: string | undefined, targetUserId: number) {
        const { adminNote } = input;
        return changeSellerStatus(actorId, targetUserId, authorization, adminNote);
    }

    async function reinstateSeller(actorId: number, authorization: string | undefined, targetUserId: number) {
        return changeSellerStatus(actorId, targetUserId, authorization, null);
    }

    async function changeSellerStatus(actorId: number, userId: number, authorization: string | undefined, adminNote: string | null) {
        const revoking = adminNote !== null;
        const status = revoking ? "REVOKED" : "APPROVED";
        const previous = revoking ? "APPROVED" : "REVOKED";
        const eligible = revoking ? {} : reinstatable;
        const application = await prisma.sellerApplication.findFirst({
            where: { userId, status: previous, ...eligible },
            orderBy: { id: "desc" },
        });
        if (!application) {
            throw new ServiceError(404, { error: revoking ? "User is not an approved seller" : "User is not a revoked seller" });
        }
        const email = await sellerEmail(authorization, userId);

        const changed = await prisma.$transaction(async (tx) => {
            const result = await tx.sellerApplication.updateMany({
                where: { id: application.id, status: previous, ...eligible },
                data: { status, adminNote },
            });
            if (!result.count) return false;

            // Only restore listings hidden by this role change.
            await tx.asset.updateMany({
                where: {
                    sellerId: userId, isDeleted: false,
                    status: revoking ? "PUBLISHED" : "TAKEN_DOWN",
                    hiddenByRevoke: revoking ? undefined : true,
                },
                data: { status: revoking ? "TAKEN_DOWN" : "PUBLISHED", hiddenByRevoke: revoking },
            });
            await tx.roleChangeLog.create({
                data: {
                    targetUserId: userId,
                    adminUserId: actorId,
                    action: revoking ? "REVOKE" : "GRANT",
                    role: "SELLER",
                    reason: adminNote ?? "Seller reinstated by admin",
                },
            });
            return true;
        });
        if (!changed) {
            throw new ServiceError(409, { error: "Seller status has changed. Refresh and try again." });
        }

        const event = { userId, email, storeName: application.storeName };
        if (adminNote !== null) {
            await publishSellerRevoked({ ...event, adminNote });
            return { message: "Seller role revoked and listings hidden" };
        } else {
            await publishSellerReinstated(event);
            return { message: "Seller reinstated and listings restored" };
        }
    }

    return {
        getIdDocumentUploadUrl,
        submitApplication,
        getMyApplication,
        listApplications,
        getApplication,
        getIdDocumentDownloadUrl,
        approveApplication,
        rejectApplication,
        revokeSeller,
        reinstateSeller,
    };
}
