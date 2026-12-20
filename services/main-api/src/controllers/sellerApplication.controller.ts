import type { Request, Response } from "express";
import { sellerApplicationService } from "../services/sellerApplication.service";

const service = sellerApplicationService();

export async function getIdDocumentUploadUrl(_req: Request, res: Response) {
    const result = await service.getIdDocumentUploadUrl(res.locals.input);
    res.json(result);
}

export async function submitApplication(_req: Request, res: Response) {
    const result = await service.submitApplication(res.locals.input);
    res.status(201).json(result);
}

export async function getMyApplication(req: Request, res: Response) {
    const result = await service.getMyApplication(req.user!.userId);
    res.json(result);
}

export async function listApplications(_req: Request, res: Response) {
    const result = await service.listApplications(res.locals.input);
    res.json(result);
}

export async function getApplication(_req: Request, res: Response) {
    const result = await service.getApplication(res.locals.input);
    res.json(result);
}

export async function getIdDocumentDownloadUrl(_req: Request, res: Response) {
    const result = await service.getIdDocumentDownloadUrl(res.locals.input);
    res.json(result);
}

export async function approveApplication(req: Request, res: Response) {
    const result = await service.approveApplication(req.user!.userId, req.headers.authorization, parseInt(req.params.id as string));
    res.json(result);
}

export async function rejectApplication(req: Request, res: Response) {
    const result = await service.rejectApplication(res.locals.input, req.headers.authorization);
    res.json(result);
}

export async function revokeSeller(req: Request, res: Response) {
    const result = await service.revokeSeller(res.locals.input, req.user!.userId, req.headers.authorization, Number(req.params.userId));
    res.json(result);
}

export async function reinstateSeller(req: Request, res: Response) {
    const result = await service.reinstateSeller(req.user!.userId, req.headers.authorization, Number(req.params.userId));
    res.json(result);
}
