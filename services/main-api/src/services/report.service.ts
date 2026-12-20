import { ServiceError } from "../../../../shared/utils/serviceError";
import { prisma as db } from "../lib/prisma";
import { publishAssetRemoved } from "../lib/publisher";

export function reportService(prisma = db) {
    // POST /reports — a signed-in non-admin reports a published asset for review by
    // admins. Stored with status PENDING; admins review it in a later step.
    async function createReport({ userId, assetId, reason }: { userId: number; assetId: number; reason: string }) {
        // Only published, live assets can be reported.
        const asset = await prisma.asset.findFirst({
            where: { id: assetId, status: "PUBLISHED", isDeleted: false },
            select: { sellerId: true },
        });
        if (!asset) {
            throw new ServiceError(404, { error: "Asset not found" });
        }
        try {
            const report = await prisma.report.create({
                data: { userId, assetId, reason: reason.trim() },
            });
            return report;
        } catch (error) {
            if ((error as { code?: string }).code === "P2002") {
                throw new ServiceError(409, { error: "You have already reported this asset." });
            }
            throw error;
        }
    }

    // GET /reports — admin-only list of all reports, newest first. Each report
    // stores only IDs, so we look up the reporter's name/email and the reported
    // asset's title (plus its seller) and attach them for display.
    async function listReports() {
        const reports = await prisma.report.findMany({
            orderBy: { createdAt: "desc" },
        });

        const reporterIds = [...new Set(reports.map((r) => r.userId))];
        const assetIds = [...new Set(reports.map((r) => r.assetId))];

        const reporters = await prisma.userProfile.findMany({
            where: { userId: { in: reporterIds } },
            select: { userId: true, name: true, email: true },
        });
        const assets = await prisma.asset.findMany({
            where: { id: { in: assetIds } },
            select: { id: true, title: true, status: true, sellerId: true },
        });

        const reporterByUserId = new Map(reporters.map((r) => [r.userId, r]));
        const assetById = new Map(assets.map((a) => [a.id, a]));

        const result = reports.map((report) => ({
            id: report.id,
            reason: report.reason,
            status: report.status,
            createdAt: report.createdAt,
            updatedAt: report.updatedAt,
            asset: assetById.get(report.assetId) ?? {
                id: report.assetId,
                title: null,
                status: null,
                sellerId: null,
            },
            reporter: reporterByUserId.get(report.userId) ?? {
                userId: report.userId,
                name: null,
                email: null,
            },
        }));

        return result;
    }

    // PATCH /reports/:id/resolve — admin-only. Resolves a pending report by either
    // taking the asset down or dismissing the report.
    //   action="take_down" -> asset set to TAKEN_DOWN, report status TAKEN_DOWN
    //   action="dismiss"    -> report status DISMISSED, asset untouched
    async function resolveReport(input: {
        reportId: number;
        action: "dismiss" | "take_down";
        reason: string;
    }) {
        const { reportId, action, reason } = input;
        const report = await prisma.report.findUnique({ where: { id: reportId } });
        if (!report) {
            throw new ServiceError(404, { error: "Report not found" });
        }
        if (report.status !== "PENDING") {
            throw new ServiceError(409, { error: "Report has already been resolved" });
        }

        const result = await prisma.$transaction(async (tx) => {
            const updated = await tx.report.updateMany({
                where: { id: reportId, status: "PENDING" },
                data: { status: action === "dismiss" ? "DISMISSED" : "TAKEN_DOWN" },
            });
            if (!updated.count) return null;

            const resolved = await tx.report.findUniqueOrThrow({ where: { id: reportId } });
            if (action === "dismiss") return { report: resolved, asset: null };

            // A concurrent takedown can make this listing unavailable after the report was opened.
            const asset = await tx.asset.update({
                where: { id: report.assetId, status: "PUBLISHED", isDeleted: false },
                data: { status: "TAKEN_DOWN", isDeleted: true },
                select: { id: true, sellerId: true, title: true },
            }).catch((error: unknown) => {
                if ((error as { code?: string }).code === "P2025") throw new ReportAssetUnavailable();
                throw error;
            });
            return { report: resolved, asset };
        }).catch((error: unknown) => {
            if (error instanceof ReportAssetUnavailable) return "asset-unavailable" as const;
            throw error;
        });
        if (result === "asset-unavailable") {
            throw new ServiceError(409, { error: "This listing is no longer available for takedown" });
        }
        if (!result) {
            throw new ServiceError(409, { error: "Report has already been resolved" });
        }

        if (result.asset) {
            const { id, sellerId, title } = result.asset;
            await publishAssetRemoved({ sellerId, assetId: id, assetTitle: title, reason: reason.trim() });
        }
        return result.report;
    }

    class ReportAssetUnavailable extends Error {}

    return {
        createReport,
        listReports,
        resolveReport,
    };
}
