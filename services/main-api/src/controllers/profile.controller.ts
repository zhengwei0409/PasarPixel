import type { Request, Response } from "express";
import { profileService } from "../services/profile.service";

const service = profileService();

export async function getMyProfile(req: Request, res: Response) {
    const result = await service.getMyProfile(req.user!.userId);
    res.json(result);
}

export async function getAvatarUploadUrl(_req: Request, res: Response) {
    const result = await service.getAvatarUploadUrl(res.locals.input);
    res.json(result);
}

export async function updateAvatar(_req: Request, res: Response) {
    const result = await service.updateAvatar(res.locals.input);
    res.json(result);
}

export async function deleteAvatar(req: Request, res: Response) {
    const result = await service.deleteAvatar(req.user!.userId);
    res.json(result);
}

export async function updateMyProfile(_req: Request, res: Response) {
    const result = await service.updateMyProfile(res.locals.input);
    res.json(result);
}
