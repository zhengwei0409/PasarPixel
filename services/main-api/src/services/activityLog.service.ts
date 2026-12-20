import { Prisma } from "@pasarpixel/main-client";
import {
    ACTIVITY_CATEGORIES,
    ADMIN_ACTIVITY_PAGE_SIZE as PAGE_SIZE,
    type AdminActivityEntry,
    type AdminActivityFilters,
} from "../../../../shared/types/adminActivityLog";
import { serializeCsv } from "../../../../shared/utils/csv";
import { prisma as db } from "../lib/prisma";

type ActivityRow = Omit<AdminActivityEntry, "createdAt"> & { createdAt: Date };
export function activityLogService(prisma = db) {
    function queryActivity(filters: AdminActivityFilters, pagination = Prisma.empty) {
        const { search, category, from, to } = filters;
        const conditions: Prisma.Sql[] = [];
        if (category) conditions.push(Prisma.sql`category = ${category}`);
        if (from) conditions.push(Prisma.sql`"createdAt" >= CAST(${from} AS date)`);
        if (to) conditions.push(Prisma.sql`"createdAt" < CAST(${to} AS date) + INTERVAL '1 day'`);
        if (search) conditions.push(Prisma.sql`strpos(lower(concat_ws(' ', id, action, "actorName", "actorEmail",
            'User #' || "actorId", "targetLabel", "targetEmail", '#' || "targetId", reason)), lower(${search})) > 0`);
        const where = conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}` : Prisma.empty;

        return prisma.$queryRaw<ActivityRow[]>`
            WITH events AS (
                SELECT 'role-' || log.id AS id, log.id AS "sourceId", 'ROLE_CHANGE' AS category,
                    log.role || CASE WHEN log.action = 'GRANT' THEN ' granted' ELSE ' revoked' END AS action,
                    log."adminUserId" AS "actorId", actor.name AS "actorName", actor.email AS "actorEmail",
                    log."targetUserId" AS "targetId", COALESCE(NULLIF(target.name, ''), target.email,
                        'User #' || log."targetUserId") AS "targetLabel", target.email AS "targetEmail",
                    log.reason, log."createdAt"
                FROM role_change_logs log
                LEFT JOIN user_profiles actor ON actor."userId" = log."adminUserId"
                LEFT JOIN user_profiles target ON target."userId" = log."targetUserId"

                UNION ALL

                SELECT 'asset-' || log.id, log.id, 'ASSET_REVIEW',
                    CASE WHEN log.action = 'APPROVE' THEN 'Asset approved' ELSE 'Asset rejected' END,
                    log."adminUserId", actor.name, actor.email, log."assetId",
                    COALESCE(NULLIF(asset.title, ''), 'Asset #' || log."assetId"), NULL, log.reason, log."createdAt"
                FROM asset_review_logs log
                LEFT JOIN user_profiles actor ON actor."userId" = log."adminUserId"
                LEFT JOIN assets asset ON asset.id = log."assetId"

                UNION ALL

                SELECT 'activity-' || log.id, log.id, 'OTHER',
                    CASE WHEN starts_with(log.action, 'DELETE_USER:') THEN 'User deleted' ELSE log.action END,
                    log."userId", actor.name, actor.email, log."targetId",
                    NULLIF(concat_ws(' ', initcap(replace(log."targetType", '_', ' ')), '#' || log."targetId"), ''),
                    NULL, CASE WHEN starts_with(log.action, 'DELETE_USER:')
                        THEN trim(substring(log.action FROM length('DELETE_USER:') + 1)) END, log."createdAt"
                FROM activity_logs log
                LEFT JOIN user_profiles actor ON actor."userId" = log."userId"
            )
            SELECT id, category, action, "actorId", "actorName", "actorEmail", "targetId", "targetLabel", reason, "createdAt"
            FROM events ${where}
            ORDER BY "createdAt" DESC, category, "sourceId" DESC ${pagination}
        `;
    }

    async function listActivityLogs({ filters, page }: { filters: AdminActivityFilters; page: number }) {
        const rows = await queryActivity(filters, Prisma.sql`LIMIT ${PAGE_SIZE + 1} OFFSET ${(page - 1) * PAGE_SIZE}`);
        return { items: rows.slice(0, PAGE_SIZE), hasNextPage: rows.length > PAGE_SIZE };
    }

    async function exportActivityLogs({ filters }: { filters: AdminActivityFilters }) {
        const rows = await queryActivity(filters);
        const csv = serializeCsv([
            ["Event ID", "Timestamp (UTC)", "Category", "Action", "Actor ID", "Actor name", "Actor email", "Subject ID", "Subject", "Reason"],
            ...rows.map((row) => [row.id, row.createdAt.toISOString(), ACTIVITY_CATEGORIES[row.category], row.action,
                String(row.actorId), row.actorName ?? "", row.actorEmail ?? "", String(row.targetId ?? ""), row.targetLabel ?? "", row.reason ?? ""]),
        ]);
        return csv;
    }

    return {
        listActivityLogs,
        exportActivityLogs,
    };
}
