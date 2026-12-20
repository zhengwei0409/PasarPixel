import type { PrismaClient } from "@pasarpixel/blockchain-client";
import express, { type ErrorRequestHandler } from "express";
import { HttpError } from "./lib/errors";
import type { PurchaseGateway } from "./lib/purchaseGateway";
import { masterMintService, type MintOptions } from "./services/masterMint.service";
import { purchaseService } from "./services/purchase.service";
import { walletService } from "./services/wallet.service";

import { registerRoutes } from "./routes/blockchain.routes";
import { networkService } from "./services/network.service";

export interface ServiceOptions extends MintOptions { purchaseGateway?: PurchaseGateway; internalToken?: string }
export function createApp(db: PrismaClient, authServiceUrl: string, clientOrigin: string, mintOptions?: ServiceOptions) {
    const app = express();
    const wallets = walletService(db, clientOrigin);
    const mints = masterMintService(db, mintOptions ?? { mainApiUrl: "http://main-api:3002", publicApiUrl: "http://localhost:8000", clientOrigin });
    const purchases = purchaseService(db, { ...mintOptions, mainApiUrl: mintOptions?.mainApiUrl || "http://main-api:3002",
        publicApiUrl: mintOptions?.publicApiUrl || "http://localhost:8000", gateway: mintOptions?.purchaseGateway });
    app.disable("x-powered-by");
    app.use(express.json({ limit: "8kb" }));
    registerRoutes(app, { wallets, mints, purchases, network: networkService(db) }, authServiceUrl, mintOptions?.internalToken);
    app.use((_req, res) => { res.status(404).json({ error: "Not found" }); });
    const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
        if (error instanceof HttpError) { res.status(error.status).json({ error: error.message }); return; }
        if (error.type === "entity.parse.failed" || error.type === "entity.too.large") {
            res.status(error.status).json({ error: "Invalid request body" }); return;
        }
        console.error("Blockchain request failed", error.code ?? error.name);
        res.status(500).json({ error: "Unable to manage your wallet. Please try again." });
    };
    app.use(errorHandler);
    return app;
}
