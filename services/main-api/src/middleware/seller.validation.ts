import type { PaymentStatus } from "@pasarpixel/main-client";
import type { NextFunction, Request, Response } from "express";

const paymentStatuses: PaymentStatus[] = ["COMPLETED", "PENDING", "FAILED", "REFUNDED"];

export function validateGetRecentOrders(req: Request, res: Response, next: NextFunction) {
    const { page: pageParam = "1", search = "", status } = req.query;
    const requestedPage = Number(pageParam);
    const paymentStatus = paymentStatuses.find((value) => value === status);
    if (typeof pageParam !== "string" || !/^\d+$/.test(pageParam) || requestedPage < 1 || requestedPage > 1_000_000
        || typeof search !== "string" || search.length > 200
        || (status !== undefined && !paymentStatus)) {
        res.status(400).json({ error: "Invalid seller order filters" });
        return;
    }
    res.locals.input = { search, requestedPage, paymentStatus };
    next();
}
