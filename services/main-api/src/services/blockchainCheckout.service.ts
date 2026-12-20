import { Prisma } from "@pasarpixel/main-client";
import { ServiceError } from "../../../../shared/utils/serviceError";
import { parseSolLamports } from "../../../../shared/utils/solPrice";
import { activeAccount, purchaseProof } from "../lib/blockchain";
import { prisma as db } from "../lib/prisma";
import { publishAssetSold, publishOrderPaid } from "../lib/publisher";
import { nftSnapshotService } from "./nftSnapshot.service";

export function blockchainCheckoutService(prisma = db, snapshots = nftSnapshotService(prisma)) {
    async function purchaseSource({ id }: { id: number }) {
        const asset = await prisma.asset.findUnique({ where: { id } });
        const snapshot = await prisma.assetMintSnapshot.findUnique({ where: { assetId: id } });
        if (!asset || !snapshot) { return { available: false }; }
        const available = asset.status === "PUBLISHED" && asset.listingType === "BLOCKCHAIN" && !asset.isDeleted
            && !asset.hiddenByRevoke && await activeAccount(asset.sellerId, "SELLER");
        return { available, assetId: id, sellerId: asset.sellerId, title: snapshot.title, listingRef: snapshot.listingRef,
            manifestHash: snapshot.manifestHash, logoUri: await snapshots.publicLogoUri(),
            personal: parseSolLamports(asset.priceSolPersonal?.toFixed(9))?.toString() ?? "0",
            commercial: parseSolLamports(asset.priceSolCommercial?.toFixed(9))?.toString() ?? "0" };
    }

    async function fulfillBlockchainPurchase(reference: string) {
        const proof = await purchaseProof(reference);
        if (proof.status !== "CONFIRMED" || proof.purchaseRef !== reference) { throw new ServiceError(409); }
        const snapshot = await prisma.assetMintSnapshot.findUnique({ where: { assetId: proof.assetId } });
        if (!snapshot || snapshot.manifestHash !== proof.manifestHash) { throw new ServiceError(409); }
        let order = await prisma.order.findUnique({ where: { purchaseRef: reference }, include: { orderItems: true } });
        let created = false;
        if (!order) {
            try {
                order = await prisma.order.create({ data: {
                    buyerId: proof.buyerId, paymentMethod: "SOL", purchaseRef: reference, paymentStatus: "COMPLETED",
                    totalAmount: 0, currency: "USD", totalLamports: proof.priceLamports, blockchainSignature: proof.txSignature,
                    orderItems: { create: { assetId: proof.assetId, licenseType: proof.licenseType, price: 0,
                        blockchainPurchaseRef: reference, priceLamports: proof.priceLamports, commissionLamports: proof.commissionLamports,
                        licenseAssetAddress: proof.assetAddress, masterAssetAddress: proof.masterAssetAddress, receiptAddress: proof.receiptAddress,
                        metadataUri: proof.metadataUri, buyerWalletAddress: proof.buyerAddress, termsVersion: proof.termsVersion,
                        termsHash: proof.termsHash, termsUri: proof.termsUri, manifestHash: proof.manifestHash,
                        originalSnapshot: snapshot.originals as Prisma.InputJsonValue } },
                }, include: { orderItems: true } });
                created = true;
            } catch (error) {
                if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
                order = await prisma.order.findUniqueOrThrow({ where: { purchaseRef: reference }, include: { orderItems: true } });
            }
        }
        if (created) {
            // The order is durable even if the notification broker is unavailable.
            await Promise.allSettled([
                publishOrderPaid({ buyerId: proof.buyerId, orderId: order.id, itemCount: 1 }),
                publishAssetSold({ sellerId: proof.sellerId, assetId: proof.assetId, assetTitle: snapshot.title, orderId: order.id }),
            ]);
        }
        return { orderId: order.id, orderItemId: order.orderItems[0].id };
    }

    return {
        purchaseSource,
        fulfillBlockchainPurchase,
    };
}
