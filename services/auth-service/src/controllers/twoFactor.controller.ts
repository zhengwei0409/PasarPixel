import type { Response } from "express";
import type { AuthedRequest } from "../middleware/requireAuth";
import { twoFactorService } from "../services/twoFactor.service";

const service = twoFactorService();

export async function twoFactorStatus(req: AuthedRequest, res: Response) {
    const result = await service.twoFactorStatus(req.userId!);
    res.json(result);
}

export async function setupTwoFactor(req: AuthedRequest, res: Response) {
    const result = await service.setupTwoFactor(req.userId!);
    res.json(result);
}

export async function enableTwoFactor(_req: AuthedRequest, res: Response) {
    const result = await service.enableTwoFactor(res.locals.input);
    res.json(result);
}

export async function disableTwoFactor(req: AuthedRequest, res: Response) {
    const result = await service.disableTwoFactor(req.userId!);
    res.json(result);
}
