import type { NextFunction, Request, Response } from "express";
import { ACTIVITY_CATEGORIES, type AdminActivityFilters } from "../../../../shared/types/adminActivityLog";

const FILTER_KEYS = ["search", "category", "from", "to"] as const;

function isDate(value: string) {
    if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function parseFilters(query: Request["query"]): AdminActivityFilters | null {
    const filters: Record<string, string> = {};
    for (const key of FILTER_KEYS) {
        const value = query[key];
        if (value === undefined) continue;
        if (typeof value !== "string" || value.includes("\0")) return null;
        filters[key] = value.trim();
    }
    const { search, category, from, to } = filters;
    if ((search && search.length > 200) || (category && !Object.prototype.hasOwnProperty.call(ACTIVITY_CATEGORIES, category))
        || (from && !isDate(from)) || (to && !isDate(to)) || (from && to && from > to)) return null;
    return { search, category: category as AdminActivityFilters["category"], from, to };
}

export function validateListActivityLogs(req: Request, res: Response, next: NextFunction) {
    const filters = parseFilters(req.query);
    const rawPage = req.query.page ?? "1";
    const page = typeof rawPage === "string" && /^[1-9]\d{0,6}$/.test(rawPage) ? Number(rawPage) : 0;
    if (!filters || page < 1 || page > 1_000_000) {
        res.status(400).json({ error: "Invalid activity log filters or page" });
        return;
    }
    res.locals.input = { filters, page };
    next();
}

export function validateExportActivityLogs(req: Request, res: Response, next: NextFunction) {
    const filters = parseFilters(req.query);
    if (!filters) {
        res.status(400).json({ error: "Invalid activity log filters" });
        return;
    }
    res.locals.input = { filters };
    next();
}
