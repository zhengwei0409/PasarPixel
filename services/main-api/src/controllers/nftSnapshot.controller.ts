import type { Request, Response } from "express";
import { nftSnapshotService } from "../services/nftSnapshot.service";

const service = nftSnapshotService();

export async function getNftContent(_req: Request, res: Response) {
    const result = await service.getNftContent(res.locals.input);
    res.set({ "Content-Type": result.contentType, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" });
    res.send(Buffer.from(result.body));
}

export async function getMintEligibility(_req: Request, res: Response) {
    res.set("Cache-Control", "no-store");
    const result = await service.getMintEligibility(res.locals.input);
    res.json(result);
}

export async function getMintSnapshot(req: Request, res: Response) {
    const result = await service.getMintSnapshot(res.locals.input, req.user!.userId);
    res.json(result);
}
