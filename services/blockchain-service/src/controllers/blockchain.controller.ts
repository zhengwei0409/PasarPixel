import type { Request, Response } from "express";
import type { masterMintService } from "../services/masterMint.service";
import type { networkService } from "../services/network.service";
import type { purchaseService } from "../services/purchase.service";
import type { walletService } from "../services/wallet.service";

export interface Services {
    network: ReturnType<typeof networkService>;
    wallets: ReturnType<typeof walletService>;
    purchases: ReturnType<typeof purchaseService>;
    mints: ReturnType<typeof masterMintService>;
}

export async function health({ network }: Services, _req: Request, res: Response) {
    try {
        await network.check();
        res.json({ status: "ok", service: "blockchain-service", network: "solana:devnet" });
    } catch {
        res.status(503).json({ status: "unavailable", service: "blockchain-service" });
    }
}

export async function metadata({ network }: Services, req: Request, res: Response) {
    const metadata = await network.metadata(String(req.params.hash));
    if (!metadata) { res.status(404).end(); return; }
    res.set({ "Content-Type": "application/json", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" });
    res.send(metadata.body);
}

export async function proof({ purchases }: Services, req: Request, res: Response) {
    res.json(await purchases.proof(String(req.params.id)));
}

export async function wallet({ wallets }: Services, req: Request, res: Response) {
    res.json(await wallets.getStatus(req.user!.userId));
}

export async function adminWallet({ wallets }: Services, req: Request, res: Response) {
    res.json({ address: await wallets.address(Number(req.params.userId)) });
}

export async function challenge({ wallets }: Services, req: Request, res: Response) {
    res.status(201).json(await wallets.createChallenge(req.user!.userId, res.locals.address));
}

export async function verify({ wallets }: Services, req: Request, res: Response) {
    res.json(await wallets.bind(req.user!.userId, res.locals.challengeId, req.body?.signature, req.body?.onlyIfUnbound === true));
}

export async function offer({ purchases }: Services, req: Request, res: Response) {
    res.json(await purchases.offer(req.user!.userId, Number(req.params.assetId)));
}

export async function preparePurchase({ purchases }: Services, req: Request, res: Response) {
    res.json(await purchases.prepare(req.user!.userId, Number(req.params.assetId), req.body?.licenseType, req.body?.termsHash));
}

export async function purchaseStatus({ purchases }: Services, req: Request, res: Response) {
    res.json(await purchases.status(req.user!.userId, String(req.params.id)));
}

export async function submit({ purchases }: Services, req: Request, res: Response) {
    res.status(202).json(await purchases.submit(req.user!.userId, String(req.params.id), req.body?.transaction));
}

export async function mintStatus({ mints }: Services, req: Request, res: Response) {
    res.json(await mints.status(req.user!.userId, Number(req.params.assetId)));
}

export async function prepareMint({ mints }: Services, req: Request, res: Response) {
    res.json(await mints.prepare(req.user!.userId, Number(req.params.assetId), req.headers.authorization!));
}

export async function authorize({ mints }: Services, req: Request, res: Response) {
    res.status(202).json(await mints.authorize(req.user!.userId, Number(req.params.assetId), req.body?.authorizationId, req.body?.signature, req.headers.authorization!));
}
