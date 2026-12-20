import { LicenseType } from "@pasarpixel/main-client";
import { ServiceError } from "../../../../shared/utils/serviceError";
import { prisma as db } from "../lib/prisma";

export function cartService(prisma = db) {
    const MAX_CART_ITEMS = 50;

    async function getCart(userId: number) {
        const items = await prisma.cartItem.findMany({
            where: { userId },
            include: {
                asset: {
                    include: {
                        files: true,
                        seller: { select: { userId: true, name: true, avatarUrl: true } },
                    },
                },
            },
            orderBy: { createdAt: "desc" },
        });

        return { items };
    }

    async function addToCart({ userId, assetId, license }: { userId: number; assetId: number; license: LicenseType }) {
        const asset = await prisma.asset.findFirst({
            where: { id: assetId, status: "PUBLISHED", isDeleted: false },
            select: { id: true, listingType: true },
        });
        if (!asset) {
            throw new ServiceError(404, { error: "Asset not found or not available" });
        }

        if (asset.listingType === "BLOCKCHAIN") {
            throw new ServiceError(400, {
                error: "Blockchain listings are purchased directly with SOL, not via cart",
            });
        }

        const existing = await prisma.cartItem.findUnique({
            where: { userId_assetId: { userId, assetId } },
        });
        if (existing) {
            throw new ServiceError(409, { error: "Asset is already in your cart" });
        }

        const count = await prisma.cartItem.count({ where: { userId } });
        if (count >= MAX_CART_ITEMS) {
            throw new ServiceError(422, { error: `Cart is full (max ${MAX_CART_ITEMS} items)` });
        }

        const item = await prisma.cartItem.create({
            data: { userId, assetId, licenseType: license },
        });

        return item;
    }

    async function updateCartItemLicense(input: {
        userId: number;
        cartItemId: number;
        license: LicenseType;
    }) {
        const { userId, cartItemId, license } = input;
        const existing = await prisma.cartItem.findUnique({ where: { id: cartItemId } });
        if (!existing || existing.userId !== userId) {
            throw new ServiceError(404, { error: "Cart item not found" });
        }

        const updated = await prisma.cartItem.update({
            where: { id: cartItemId },
            data: { licenseType: license },
        });

        return updated;
    }

    async function removeFromCart({ userId, cartItemId }: { userId: number; cartItemId: number }) {
        const existing = await prisma.cartItem.findUnique({ where: { id: cartItemId } });
        if (!existing || existing.userId !== userId) {
            throw new ServiceError(404, { error: "Cart item not found" });
        }

        await prisma.cartItem.delete({ where: { id: cartItemId } });
    }

    return {
        getCart,
        addToCart,
        updateCartItemLicense,
        removeFromCart,
    };
}
