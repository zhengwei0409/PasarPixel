import { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { publishAssetRemoved } from "../lib/publisher";

// POST /reports — a signed-in non-admin reports a published asset for review by
// admins. Stored with status PENDING; admins review it in a later step.
export async function createReport(req: Request, res: Response) {
    if (req.user!.roles.includes("ADMIN")) {
        res.status(403).json({ error: "Admins cannot report assets." });
        return;
    }
    const userId = req.user!.userId;

    const { assetId, reason } = req.body;
    if (!Number.isInteger(assetId)) {
        res.status(400).json({ error: "assetId must be an integer" });
        return;
    }
    if (typeof reason !== "string" || reason.trim().length === 0) {
        res.status(400).json({ error: "reason is required" });
        return;
    }

    // Only published, live assets can be reported.
    const asset = await prisma.asset.findFirst({
        where: { id: assetId, status: "PUBLISHED", isDeleted: false },
        select: { sellerId: true },
    });
    if (!asset) {
        res.status(404).json({ error: "Asset not found" });
        return;
    }
    try {
        const report = await prisma.report.create({
            data: { userId, assetId, reason: reason.trim() },
        });
        res.status(201).json(report);
    } catch (error) {
        if ((error as { code?: string }).code === "P2002") {
            res.status(409).json({ error: "You have already reported this asset." });
            return;
        }
        throw error;
    }
}

// GET /reports — admin-only list of all reports, newest first. Each report
// stores only IDs, so we look up the reporter's name/email and the reported
// asset's title (plus its seller) and attach them for display.
export async function listReports(req: Request, res: Response) {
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

    res.json(result);
}

// PATCH /reports/:id/resolve — admin-only. Resolves a pending report by either
// taking the asset down or dismissing the report.
//   action="take_down" -> asset set to TAKEN_DOWN, report status TAKEN_DOWN
//   action="dismiss"    -> report status DISMISSED, asset untouched
export async function resolveReport(req: Request, res: Response) {
    const rawId = req.params.id;
    const reportId = Number(rawId);
    if (typeof rawId !== "string" || !/^[1-9][0-9]*$/.test(rawId) || reportId > 2_147_483_647) {
        res.status(400).json({ error: "Invalid report id" });
        return;
    }

    const { action, reason } = req.body ?? {};
    if (action !== "take_down" && action !== "dismiss") {
        res.status(400).json({ error: "action must be 'take_down' or 'dismiss'" });
        return;
    }
    // A takedown must explain itself: the reason is shown to the seller.
    if (action === "take_down" && (typeof reason !== "string" || reason.trim().length === 0)) {
        res.status(400).json({ error: "reason is required to take down a listing" });
        return;
    }

    const report = await prisma.report.findUnique({ where: { id: reportId } });
    if (!report) {
        res.status(404).json({ error: "Report not found" });
        return;
    }
    if (report.status !== "PENDING") {
        res.status(409).json({ error: "Report has already been resolved" });
        return;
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
        res.status(409).json({ error: "This listing is no longer available for takedown" });
        return;
    }
    if (!result) {
        res.status(409).json({ error: "Report has already been resolved" });
        return;
    }

    if (result.asset) {
        const { id, sellerId, title } = result.asset;
        await publishAssetRemoved({ sellerId, assetId: id, assetTitle: title, reason: reason.trim() });
    }
    res.json(result.report);
}

class ReportAssetUnavailable extends Error {}
