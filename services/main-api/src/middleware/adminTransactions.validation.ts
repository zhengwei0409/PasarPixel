import type { NextFunction, Request, Response } from "express";
import { ADMIN_PAYMENT_METHODS, ADMIN_PAYMENT_STATUSES } from "../../../../shared/types/adminTransaction";

function isOption<T extends string>(options: readonly T[], value: unknown): value is T {
    return typeof value === "string" && options.some((option) => option === value);
}

export function validateListAdminTransactions(req: Request, res: Response, next: NextFunction) {
    const { kind = "purchase", status, method, search, page: pageParam = "1" } = req.query;
    const page = Number(pageParam);
    if (typeof pageParam !== "string" || !/^\d+$/.test(pageParam) || page < 1 || page > 1_000_000
        || kind !== "purchase"
        || (status !== undefined && !isOption(ADMIN_PAYMENT_STATUSES, status))
        || (method !== undefined && !isOption(ADMIN_PAYMENT_METHODS, method))
        || (search !== undefined && (typeof search !== "string" || search.length > 200))) {
        res.status(400).json({ error: "Invalid transaction filters" });
        return;
    }
    res.locals.input = { status, method, search, page };
    next();
}
