import { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { requireNonAdminAccount } from "../lib/adminAccountGuard";
import { getPresignedUploadUrl, getPresignedDownloadUrl } from "../lib/s3";
import { publishSellerApproved, publishSellerRejected, publishSellerRevoked, publishSellerReinstated } from "../lib/publisher";

const MAX_ID_DOCUMENT_SIZE = 10 * 1024 * 1024;
const ALLOWED_ID_DOCUMENT_TYPES = ["image/jpeg", "image/png", "application/pdf"];

function sanitizeFileName(name: string): string {
    return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export async function getIdDocumentUploadUrl(req: Request, res: Response) {
    const userId = req.user!.userId;
    const { fileName, fileType, fileSize } = req.body;

    if (!fileName || !fileType || typeof fileSize !== "number") {
        res.status(400).json({ error: "fileName, fileType, and fileSize are required" });
        return;
    }

    if (!ALLOWED_ID_DOCUMENT_TYPES.includes(fileType)) {
        res.status(400).json({ error: "ID document must be a JPG, PNG, or PDF" });
        return;
    }

    if (fileSize <= 0 || fileSize > MAX_ID_DOCUMENT_SIZE) {
        res.status(400).json({
            error: `fileSize must be between 1 and ${MAX_ID_DOCUMENT_SIZE} bytes (10 MB)`,
        });
        return;
    }

    const safeName = sanitizeFileName(fileName);
    const key = `seller-ids/${userId}/${Date.now()}-${safeName}`;

    const result = await getPresignedUploadUrl({
        key,
        contentType: fileType,
        contentLength: fileSize,
    });

    res.json({ uploadUrl: result.url, key: result.key, expiresIn: result.expiresIn });
}

export async function submitApplication(req: Request, res: Response) {
    const userId = req.user!.userId;
    const { storeName, reason, portfolioLink, fullName, dateOfBirth, address, idDocumentKey } = req.body;

    if (req.user!.roles.includes("ADMIN")) {
        res.status(403).json({ error: "Admins cannot apply as sellers" });
        return;
    }

    if (!storeName || !reason || !fullName || !dateOfBirth || !address || !idDocumentKey) {
        res.status(400).json({
            error: "storeName, reason, fullName, dateOfBirth, address, and idDocumentKey are required",
        });
        return;
    }

    const dob = new Date(dateOfBirth);
    if (Number.isNaN(dob.getTime())) {
        res.status(400).json({ error: "dateOfBirth must be a valid date" });
        return;
    }

    const expectedPrefix = `seller-ids/${userId}/`;
    if (!idDocumentKey.startsWith(expectedPrefix)) {
        res.status(403).json({ error: "idDocumentKey does not belong to this user" });
        return;
    }

    const profile = await prisma.userProfile.findUnique({ where: { userId } });
    if (!profile) {
        res.status(404).json({ error: "User profile not found" });
        return;
    }

    const existing = await prisma.sellerApplication.findFirst({
        where: { userId, status: { in: ["PENDING", "APPROVED"] } },
    });
    if (existing) {
        res.status(409).json({ error: "You already have a pending or approved application" });
        return;
    }

    const application = await prisma.sellerApplication.create({
        data: { userId, storeName, reason, portfolioLink, fullName, dateOfBirth: dob, address, idDocumentKey },
    });

    res.status(201).json(application);
}

export async function getMyApplication(req: Request, res: Response) {
    const userId = req.user!.userId;

    const application = await prisma.sellerApplication.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
    });

    if (!application) {
        res.status(404).json({ error: "No application found" });
        return;
    }

    res.json(application);
}

// A previous revocation remains in application history after a seller reapplies.
// Do not offer reinstatement while a new application is pending or approved.
const reinstatable = {
    user: { sellerApplications: { none: { OR: [{ status: "PENDING" as const }, { status: "APPROVED" as const }] } } },
};

export async function listApplications(req: Request, res: Response) {
    const { status } = req.query;
    if (status !== undefined && status !== "PENDING" && status !== "APPROVED" &&
        status !== "REJECTED" && status !== "REVOKED") {
        res.status(400).json({ error: "Invalid application status" });
        return;
    }

    const applications = await prisma.sellerApplication.findMany({
        where: status === "REVOKED" ? { status, ...reinstatable } : status ? { status } : undefined,
        distinct: status === "REVOKED" ? ["userId"] : undefined,
        include: { user: { select: { name: true, avatarUrl: true } } },
        orderBy: { createdAt: "desc" },
    });

    res.json(applications);
}

export async function getApplication(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    if (Number.isNaN(id)) {
        res.status(400).json({ error: "Invalid application id" });
        return;
    }

    const application = await prisma.sellerApplication.findUnique({
        where: { id },
        include: { user: { select: { name: true, email: true, avatarUrl: true } } },
    });

    if (!application) {
        res.status(404).json({ error: "Application not found" });
        return;
    }

    res.json(application);
}

export async function getIdDocumentDownloadUrl(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    if (Number.isNaN(id)) {
        res.status(400).json({ error: "Invalid application id" });
        return;
    }

    const application = await prisma.sellerApplication.findUnique({ where: { id } });
    if (!application) {
        res.status(404).json({ error: "Application not found" });
        return;
    }
    if (!application.idDocumentKey) {
        res.status(404).json({ error: "This application has no ID document" });
        return;
    }

    const { url, expiresIn } = await getPresignedDownloadUrl(application.idDocumentKey);
    res.json({ downloadUrl: url, expiresIn });
}

async function sellerEmail(req: Request, res: Response, userId: number) {
    const account = await requireNonAdminAccount(req, res, userId);
    if (!account) return;
    const email = typeof account.email === "string" ? account.email.trim() : "";
    if (!email) {
        res.status(409).json({ error: "The seller needs an account email before this action" });
        return;
    }
    return email;
}

export async function approveApplication(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);

    const application = await prisma.sellerApplication.findUnique({ where: { id } });
    if (!application) {
        res.status(404).json({ error: "Application not found" });
        return;
    }
    if (application.status !== "PENDING") {
        res.status(409).json({ error: "Application is not pending" });
        return;
    }

    const email = await sellerEmail(req, res, application.userId);
    if (!email) return;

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
                adminUserId: req.user!.userId,
                action: "GRANT",
                role: "SELLER",
            },
        });
        return true;
    });
    if (!approved) {
        res.status(409).json({ error: "Application is not pending" });
        return;
    }

    await publishSellerApproved({
        userId: application.userId,
        email,
        storeName: application.storeName,
    });

    res.json({ message: "Application approved" });
}

export async function rejectApplication(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    const adminNote = typeof req.body?.adminNote === "string" ? req.body.adminNote.trim() : "";

    if (!adminNote) {
        res.status(400).json({ error: "adminNote is required when rejecting" });
        return;
    }

    const application = await prisma.sellerApplication.findUnique({ where: { id } });
    if (!application) {
        res.status(404).json({ error: "Application not found" });
        return;
    }
    if (application.status !== "PENDING") {
        res.status(409).json({ error: "Application is not pending" });
        return;
    }

    const email = await sellerEmail(req, res, application.userId);
    if (!email) return;
    const result = await prisma.sellerApplication.updateMany({
        where: { id, status: "PENDING" },
        data: { status: "REJECTED", adminNote, reviewedAt: new Date() },
    });
    if (!result.count) {
        res.status(409).json({ error: "Application is not pending" });
        return;
    }

    await publishSellerRejected({ userId: application.userId, email, storeName: application.storeName, adminNote });
    res.json({ message: "Application rejected" });
}

export async function revokeSeller(req: Request, res: Response) {
    const adminNote = typeof req.body?.adminNote === "string" ? req.body.adminNote.trim() : "";
    if (!adminNote) {
        res.status(400).json({ error: "adminNote is required when revoking" });
        return;
    }
    await changeSellerStatus(req, res, adminNote);
}

export async function reinstateSeller(req: Request, res: Response) {
    await changeSellerStatus(req, res, null);
}

async function changeSellerStatus(req: Request, res: Response, adminNote: string | null) {
    const userId = Number(req.params.userId);
    const revoking = adminNote !== null;
    const status = revoking ? "REVOKED" : "APPROVED";
    const previous = revoking ? "APPROVED" : "REVOKED";
    const eligible = revoking ? {} : reinstatable;
    const application = await prisma.sellerApplication.findFirst({
        where: { userId, status: previous, ...eligible },
        orderBy: { id: "desc" },
    });
    if (!application) {
        res.status(404).json({ error: revoking ? "User is not an approved seller" : "User is not a revoked seller" });
        return;
    }
    const email = await sellerEmail(req, res, userId);
    if (!email) return;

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
                adminUserId: req.user!.userId,
                action: revoking ? "REVOKE" : "GRANT",
                role: "SELLER",
                reason: adminNote ?? "Seller reinstated by admin",
            },
        });
        return true;
    });
    if (!changed) {
        res.status(409).json({ error: "Seller status has changed. Refresh and try again." });
        return;
    }

    const event = { userId, email, storeName: application.storeName };
    if (adminNote !== null) {
        await publishSellerRevoked({ ...event, adminNote });
        res.json({ message: "Seller role revoked and listings hidden" });
    } else {
        await publishSellerReinstated(event);
        res.json({ message: "Seller reinstated and listings restored" });
    }
}
