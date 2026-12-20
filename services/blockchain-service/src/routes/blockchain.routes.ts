import type { Express } from "express";
import * as controller from "../controllers/blockchain.controller";
import {
    noStore,
    requireInternal,
    requireRole,
    validateAssetId,
    validateHash,
    validateUserId,
    validateWalletAddress,
    validateWalletChallenge,
    walletLimit,
} from "../middleware/access";
import { authenticate } from "../middleware/auth.middleware";

export function registerRoutes(app: Express, services: controller.Services, authUrl: string, token?: string) {
    const buyer = requireRole("Buyer");
    const seller = requireRole("Seller");
    const limit = walletLimit();
    const health = controller.health.bind(null, services);
    app.get("/health", health);
    app.get("/blockchain/health", health);
    app.get("/blockchain/metadata/:hash", validateHash, controller.metadata.bind(null, services));
    app.get("/blockchain/internal/purchases/:id", noStore, requireInternal(token), controller.proof.bind(null, services));
    app.use("/blockchain", noStore, authenticate(authUrl));
    app.get("/blockchain/wallet", controller.wallet.bind(null, services));
    app.get("/blockchain/admin/wallets/:userId", requireRole("Admin"), validateUserId, controller.adminWallet.bind(null, services));
    app.post("/blockchain/wallet/challenge", limit, validateWalletAddress, controller.challenge.bind(null, services));
    app.post("/blockchain/wallet/verify", limit, validateWalletChallenge, controller.verify.bind(null, services));
    app.get("/blockchain/offers/:assetId", buyer, validateAssetId, controller.offer.bind(null, services));
    app.post("/blockchain/purchases/prepare/:assetId", buyer, limit, validateAssetId, controller.preparePurchase.bind(null, services));
    app.get("/blockchain/purchases/:id", buyer, controller.purchaseStatus.bind(null, services));
    app.post("/blockchain/purchases/:id/submit", buyer, limit, controller.submit.bind(null, services));
    app.get("/blockchain/masters/:assetId", seller, validateAssetId, controller.mintStatus.bind(null, services));
    app.post("/blockchain/masters/:assetId/prepare", seller, limit, validateAssetId, controller.prepareMint.bind(null, services));
    app.post("/blockchain/masters/:assetId/authorize", seller, limit, validateAssetId, controller.authorize.bind(null, services));
}
