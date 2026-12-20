import { PaymentStatus, Prisma } from "@pasarpixel/main-client";
import { ServiceError } from "../../../../shared/utils/serviceError";
import { buildCertificate } from "../lib/certificate";
import { signDownloadToken, verifyDownloadToken } from "../lib/downloadToken";
import { nftDownloadName } from "../lib/nftDownloadName";
import { sha256 } from "../lib/nftSnapshot";
import { parsePositiveInt } from "../lib/pagination";
import { prisma as db } from "../lib/prisma";
import { buildReceipt } from "../lib/receipt";
import { extractKeyFromUrl, getObjectStream } from "../lib/s3";
import { solEntitlement } from "../lib/solEntitlement";
import archiver = require("archiver");

export function ordersService(prisma = db) {
    const VALID_PAYMENT_STATUSES: PaymentStatus[] = [
        "PENDING",
        "COMPLETED",
        "FAILED",
        "REFUNDED",
    ];

    // GET /orders — the authenticated buyer's purchase history.
    // Defaults to COMPLETED orders; ?paymentStatus= can widen to other states.
    // ?keyword= searches the titles of assets within each order.
    async function getMyOrders(userId: number, query: Record<string, unknown>) {
        const page = parsePositiveInt(query.page, 1);
        const pageSize = parsePositiveInt(query.pageSize, 20, 50);

        const where: Prisma.OrderWhereInput = { buyerId: userId };

        const statusParam = query.paymentStatus as string | undefined;
        if (statusParam && VALID_PAYMENT_STATUSES.includes(statusParam as PaymentStatus)) {
            where.paymentStatus = statusParam as PaymentStatus;
        } else {
            // "Purchase history" means what the buyer actually bought.
            where.paymentStatus = "COMPLETED";
        }

        const keyword = (query.keyword as string | undefined)?.trim();
        if (keyword) {
            where.orderItems = {
                some: {
                    asset: { title: { contains: keyword, mode: "insensitive" } },
                },
            };
        }

        const [items, total] = await Promise.all([
            prisma.order.findMany({
                where,
                include: {
                    orderItems: {
                        include: {
                            asset: {
                                include: {
                                    files: true,
                                    seller: {
                                        select: { userId: true, name: true, avatarUrl: true },
                                    },
                                },
                            },
                        },
                    },
                },
                orderBy: { createdAt: "desc" },
                skip: (page - 1) * pageSize,
                take: pageSize,
            }),
            prisma.order.count({ where }),
        ]);

        return { items, total, page, pageSize };
    }

    // GET /orders/:id — detail for one of the buyer's own orders.
    async function getMyOrderById({ userId, orderId }: { userId: number; orderId: number }) {
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: {
                orderItems: {
                    include: {
                        asset: {
                            include: {
                                files: true,
                                seller: {
                                    select: { userId: true, name: true, avatarUrl: true },
                                },
                            },
                        },
                    },
                },
            },
        });

        // Don't reveal existence of other buyers' orders — treat as not found.
        if (!order || order.buyerId !== userId) {
            throw new ServiceError(404, { error: "Order not found" });
        }

        return order;
    }

    // GET /orders/verify/:licenseKey — public licence verification (FR-3.5).
    // No JWT: anyone (e.g. a buyer's client checking the licence is legitimate) can
    // look up a licence key. Returns only non-sensitive fields — never price, email,
    // buyer/seller IDs, or payment details — to avoid leaking order data publicly.
    async function verifyLicense({ licenseKey }: { licenseKey: string }) {
        const item = await prisma.orderItem.findUnique({
            where: { licenseKey },
            include: {
                asset: {
                    include: {
                        seller: { select: { name: true } },
                    },
                },
                order: { select: { paymentStatus: true, createdAt: true, paymentMethod: true, buyerId: true, blockchainSignature: true } },
            },
        });

        // Only a key from a paid order counts as a valid licence. Unknown keys and
        // keys on unpaid/refunded orders both return "invalid" without distinction.
        if (!item || item.order.paymentStatus !== "COMPLETED") {
            throw new ServiceError(404, { valid: false });
        }

        const access = item.order.paymentMethod === "SOL"
            ? await solEntitlement({ paymentMethod: "SOL", orderItems: [item] }, item.order.buyerId) : null;
        if (access?.status === 503) { throw new ServiceError(503, { error: access.error }); }
        if (access?.status === 403 && !access.purchaseVerified) { throw new ServiceError(404, { valid: false }); }
        return {
            valid: true,
            licenseKey: item.licenseKey,
            licenseType: item.licenseType,
            assetTitle: item.asset.title,
            sellerName: item.asset.seller.name,
            purchasedAt: item.order.createdAt,
            ...(item.order.paymentMethod === "SOL" ? { purchaseVerified: true, currentAccess: !access,
                masterAssetAddress: item.masterAssetAddress, licenseAssetAddress: item.licenseAssetAddress, receiptAddress: item.receiptAddress,
                txSignature: item.order.blockchainSignature, termsUri: item.termsUri } : {}),
        };
    }

    // GET /orders/:id/items/:itemId/certificate — downloadable PDF certificate for
    // one purchased item (FR-3.5). Requires JWT; only the buyer who owns the order,
    // and only once the order is paid, can fetch it. Generated on demand, not stored.
    async function getCertificate({ userId, orderId, itemId }: { userId: number; orderId: number; itemId: number }) {
        const item = await prisma.orderItem.findUnique({
            where: { id: itemId },
            include: {
                asset: { include: { seller: { select: { name: true } } } },
                order: {
                    include: { buyer: { select: { name: true } } },
                },
            },
        });

        // The item must exist, belong to the named order, be owned by this buyer, and
        // the order must be paid. Any mismatch is a 404 so we don't reveal other
        // buyers' orders.
        if (
            !item ||
            item.orderId !== orderId ||
            item.order.buyerId !== userId ||
            item.order.paymentStatus !== "COMPLETED"
        ) {
            throw new ServiceError(404, { error: "Certificate not found" });
        }

        const doc = buildCertificate({
            licenseKey: item.licenseKey,
            licenseType: item.licenseType,
            assetTitle: item.asset.title,
            sellerName: item.asset.seller.name,
            buyerName: item.order.buyer.name,
            purchasedAt: item.order.createdAt,
        });
        return { doc, licenseKey: item.licenseKey };
    }

    // GET /orders/:id/download-url — issue a short-lived signed download link (FR-3.4).
    // Requires JWT (authenticate). Returns a URL whose token carries {orderId, userId, exp};
    // the browser then hits /orders/:id/download?token=... without an auth header.
    // Re-callable any time for unlimited re-downloads.
    async function getDownloadUrl(input: {
        userId: number;
        orderId: number;
        itemId: number | undefined;
    }) {
        const { userId, orderId, itemId } = input;
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            select: { id: true, buyerId: true, paymentStatus: true, paymentMethod: true, orderItems: true },
        });

        // Don't reveal existence of other buyers' orders — treat as not found.
        if (!order || order.buyerId !== userId) {
            throw new ServiceError(404, { error: "Order not found" });
        }

        // Only paid orders are downloadable.
        if (order.paymentStatus !== "COMPLETED") {
            throw new ServiceError(403, { error: "Order is not paid" });
        }

        if (itemId !== undefined && !order.orderItems.some((item) => item.id === itemId)) {
            throw new ServiceError(404, { error: "Order item not found" });
        }

        const access = await solEntitlement({ ...order, orderItems: itemId === undefined ? order.orderItems : order.orderItems.filter(item => item.id === itemId) }, userId);
        if (access) { throw new ServiceError(access.status, { error: access.error }); }

        const token = signDownloadToken({ orderId, userId, itemId });
        return { url: `/orders/${orderId}/download?token=${token}` };
    }

    // GET /orders/:id/download?token=... — stream the order's assets as a ZIP (FR-3.4).
    // No JWT: authorisation comes from the signed token (browsers can't send headers on
    // a plain download link). Token is verified, then re-checked against the DB.
    async function downloadOrderZip(input: {
        orderId: number;
        payload: NonNullable<ReturnType<typeof verifyDownloadToken>>;
    }) {
        const { orderId, payload } = input;
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: {
                orderItems: { include: { asset: { include: { files: true } } } },
            },
        });

        // Re-verify ownership and payment against the DB, not just the token.
        if (
            !order ||
            order.buyerId !== payload.userId ||
            order.paymentStatus !== "COMPLETED"
        ) {
            throw new ServiceError(404, { error: "Order not found" });
        }

        // Collect every file across every purchased asset, namespaced by asset title
        // so files from different assets don't collide inside the ZIP.
        const entries: { key: string; name: string }[] = [];
        const items = payload.itemId === undefined
            ? order.orderItems
            : order.orderItems.filter((item) => item.id === payload.itemId);
        if (!items.length) { throw new ServiceError(404, { error: "Order item not found" }); }
        const access = await solEntitlement({ ...order, orderItems: items }, payload.userId);
        if (access) { throw new ServiceError(access.status, { error: access.error }); }
        for (const item of items) {
            const folder = `${item.asset.id}-${item.asset.title}`.replace(
                /[/\\]/g,
                "_"
            );
            if (order.paymentMethod === "SOL") {
                if (!Array.isArray(item.originalSnapshot)) { throw new ServiceError(409, { error: "Purchase snapshot unavailable" }); }
                const legacyNames = new Map<string, string>();
                if (item.originalSnapshot.some(raw => raw && typeof raw === "object" && !("name" in raw && raw.name))) {
                    const snapshot = await prisma.assetMintSnapshot.findUnique({ where: { assetId: item.asset.id }, select: { listingRef: true, manifestHash: true } });
                    if (snapshot && snapshot.manifestHash === item.manifestHash) {
                        for (const source of item.asset.files.filter(file => file.purpose === "ORIGINAL")) {
                            legacyNames.set(sha256(`${snapshot.listingRef}:${source.id}`), extractKeyFromUrl(source.fileUrl).split("/").pop() || "");
                        }
                    }
                }
                for (const [index, raw] of item.originalSnapshot.entries()) {
                    const file = raw as { key?: string; name?: string; reference?: string; fileType?: string } | null;
                    if (!file || !file.key || !/^nft-originals\/[a-f0-9]{64}$/.test(file.key)) { throw new ServiceError(409, { error: "Purchase snapshot unavailable" }); }
                    const name = nftDownloadName(file, index, legacyNames.get(file.reference || ""));
                    entries.push({ key: file.key, name: `${folder}/${name}` });
                }
                continue;
            }
            for (const file of item.asset.files) {
                const key = extractKeyFromUrl(file.fileUrl);
                const filename = key.split("/").pop() || `file-${file.id}`;
                entries.push({ key, name: `${folder}/${filename}` });
            }
        }

        if (entries.length === 0) {
            throw new ServiceError(404, { error: "No files to download" });
        }

        const archive = archiver("zip", { zlib: { level: 9 } });

        async function writeEntries() {
            for (const entry of entries) {
                const stream = await getObjectStream(entry.key);
                archive.append(stream, { name: entry.name });
            }

            await archive.finalize();
        }
        return { archive, writeEntries, orderId };
    }

    // Paid receipt generated from the buyer's stored order, without invented tax
    // or card details. Ownership is checked before exposing any order information.
    async function getReceipt({ orderId }: { orderId: number }, actorId: number) {
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: {
                buyer: { select: { name: true } },
                orderItems: { include: { asset: { select: { title: true } } } },
            },
        });
        if (!order || order.buyerId !== actorId || order.paymentStatus !== "COMPLETED") {
            throw new ServiceError(404, { error: "Receipt not found" });
        }
        return buildReceipt({
            orderId,
            buyerName: order.buyer.name,
            createdAt: order.createdAt,
            currency: order.currency,
            totalAmount: Number(order.totalAmount),
            totalLamports: order.paymentMethod === "SOL" ? order.totalLamports ?? undefined : undefined,
            items: order.orderItems.map((item) => ({
                title: item.asset.title,
                licenseType: item.licenseType,
                price: Number(item.price),
                priceLamports: item.priceLamports ?? undefined,
            })),
        });
    }

    return {
        getMyOrders,
        getMyOrderById,
        verifyLicense,
        getCertificate,
        getDownloadUrl,
        downloadOrderZip,
        getReceipt,
    };
}
