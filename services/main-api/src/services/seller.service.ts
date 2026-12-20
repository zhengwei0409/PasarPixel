import type { PaymentStatus, Prisma } from "@pasarpixel/main-client";
import { convert } from "../lib/currency";
import { prisma as db } from "../lib/prisma";

export function sellerService(prisma = db) {
    // Order items store price in the currency the buyer paid in (Order.currency),
    // not always USD. The dashboard reports revenue in USD (the frontend converts
    // it to the user's display currency), so each item must be converted to USD
    // before summing — otherwise an RM order is counted as if it were USD.
    async function sumItemsInUsd(
        items: { price: unknown; order: { currency: string } }[],
    ): Promise<number> {
        let total = 0;
        for (const item of items) {
            total += await convert(Number(item.price), item.order.currency, "USD");
        }
        return total;
    }

    // GET /seller/dashboard
    // Aggregated stats for the logged-in seller's dashboard (FR-2.6):
    // revenue, sales count, product counts by status, and a monthly revenue
    // series for the chart. Read-only — no DB schema changes.
    async function getDashboard(sellerId: number) {
        // Order items for this seller's assets that belong to a COMPLETED order.
        // Those are the only ones that count as real, paid sales.
        const soldItems = await prisma.orderItem.findMany({
            where: {
                asset: { sellerId },
                order: { paymentStatus: "COMPLETED", paymentMethod: "STRIPE" },
            },
            select: {
                price: true,
                createdAt: true,
                order: { select: { currency: true } },
            },
        });

        const solItems = await prisma.orderItem.findMany({ where: { asset: { sellerId }, order: { paymentStatus: "COMPLETED", paymentMethod: "SOL" } },
            select: { priceLamports: true, commissionLamports: true } });
        const solRevenueLamports = solItems.reduce((sum, item) => sum + BigInt(item.priceLamports ?? "0") - BigInt(item.commissionLamports ?? "0"), 0n);
        const solCommissionLamports = solItems.reduce((sum, item) => sum + BigInt(item.commissionLamports ?? "0"), 0n);
        const solSalesCount = solItems.filter(item => item.priceLamports !== null && item.priceLamports !== undefined).length;
        const revenue = await sumItemsInUsd(soldItems);
        const salesCount = soldItems.length + solSalesCount;

        // Count this seller's listings grouped by status (excludes soft-deleted).
        const grouped = await prisma.asset.groupBy({
            by: ["status"],
            where: { sellerId, isDeleted: false },
            _count: { _all: true },
        });

        const productsByStatus: Record<string, number> = {};
        let productCount = 0;
        for (const row of grouped) {
            const count = row._count._all;
            productsByStatus[row.status] = count;
            productCount += count;
        }
        const pendingReviewCount = productsByStatus["PENDING_REVIEW"] ?? 0;

        // Monthly revenue series for the chart, e.g. { month: "2026-05", revenue: 120 }.
        // Revenue is in USD; convert each item from its order's currency first.
        const revenueByMonth = new Map<string, number>();
        for (const item of soldItems) {
            const month = item.createdAt.toISOString().slice(0, 7); // YYYY-MM
            const priceUsd = await convert(Number(item.price), item.order.currency, "USD");
            revenueByMonth.set(month, (revenueByMonth.get(month) ?? 0) + priceUsd);
        }
        const revenueSeries = Array.from(revenueByMonth.entries())
            .map(([month, value]) => ({ month, revenue: value }))
            .sort((a, b) => a.month.localeCompare(b.month));

        return {
            revenue,
            salesCount,
            productCount,
            pendingReviewCount,
            productsByStatus,
            revenueSeries,
            solRevenueLamports: solRevenueLamports.toString(), solCommissionLamports: solCommissionLamports.toString(), solSalesCount,
        };
    }

    const ORDER_PAGE_SIZE = 10;

    // GET /seller/orders — page by checkout so an order never spans pages.
    async function getRecentOrders(input: {
        search: string;
        requestedPage: number;
        paymentStatus: PaymentStatus | undefined;
    }, actorId: number) {
        const { search, requestedPage, paymentStatus } = input;
        // Apply the same scope to the count, parent orders and returned lines.
        // Other sellers' products in a shared checkout must never match or appear.
        const lines: Prisma.OrderItemWhereInput = { asset: { sellerId: actorId } };
        const term = search.trim();
        if (term) {
            const text = { contains: term.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" } as const;
            const orderId = Number(term.match(/^(?:order\s*)?#?(\d+)$/i)?.[1]);
            lines.OR = [
                { asset: { title: text } },
                { order: { buyer: { name: text } } },
                ...(orderId > 0 && orderId <= 2_147_483_647 ? [{ orderId }] : []),
            ];
        }
        const where: Prisma.OrderWhereInput = {
            orderItems: { some: lines },
            ...(paymentStatus && { paymentStatus }),
        };
        const { orders, page, total } = await prisma.$transaction(async (tx) => {
            const total = await tx.order.count({ where });
            const page = Math.min(requestedPage, Math.max(1, Math.ceil(total / ORDER_PAGE_SIZE)));
            const orders = await tx.order.findMany({
                where,
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                skip: (page - 1) * ORDER_PAGE_SIZE,
                take: ORDER_PAGE_SIZE,
                select: {
                    id: true, createdAt: true, currency: true, paymentStatus: true, paymentMethod: true,
                    buyer: { select: { name: true } },
                    orderItems: {
                        where: lines,
                        orderBy: { id: "desc" },
                        select: {
                            id: true, licenseType: true, price: true, priceLamports: true, commissionLamports: true,
                            asset: { select: { title: true } },
                        },
                    },
                },
            });
            return { orders, page, total };
        }, { isolationLevel: "RepeatableRead" });

        const items = orders.flatMap((order) => order.orderItems.map((item) => ({
            id: item.id,
            orderId: order.id,
            product: item.asset.title,
            buyerName: order.buyer.name,
            licenseType: item.licenseType,
            amount: String(item.price),
            priceLamports: item.priceLamports,
            commissionLamports: item.commissionLamports,
            paymentMethod: order.paymentMethod,
            currency: order.currency,
            paymentStatus: order.paymentStatus,
            createdAt: order.createdAt,
        })));
        return { items, page, pageSize: ORDER_PAGE_SIZE, total };
    }

    return {
        getDashboard,
        getRecentOrders,
    };
}
