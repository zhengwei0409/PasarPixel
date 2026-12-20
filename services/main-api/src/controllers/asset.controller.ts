import type { Request, Response } from "express";
import { assetService } from "../services/asset.service";
import { assetFilesService } from "../services/assetFiles.service";
import { catalogService } from "../services/catalog.service";

const assetFiles = assetFilesService();
const catalog = catalogService();
const service = assetService();

export async function createAsset(_req: Request, res: Response) {
    const result = await service.createAsset(res.locals.input);
    res.status(201).json(result);
}

export async function getUploadUrl(_req: Request, res: Response) {
    const result = await assetFiles.getUploadUrl(res.locals.input);
    res.json(result);
}

export async function registerFile(_req: Request, res: Response) {
    const result = await assetFiles.registerFile(res.locals.input);
    res.status(201).json(result);
}

export async function reuseGlbPreview(req: Request, res: Response) {
    const result = await assetFiles.reuseGlbPreview(res.locals.input, req.user!.userId);
    res.json(result);
}

export async function browseAssets(req: Request, res: Response) {
    const result = await catalog.browseAssets(req.query);
    res.json(result);
}

export async function getPublicAssetById(_req: Request, res: Response) {
    const result = await catalog.getPublicAssetById(res.locals.input);
    res.json(result);
}

export async function getRelatedAssets(_req: Request, res: Response) {
    const result = await catalog.getRelatedAssets(res.locals.input);
    res.json(result);
}

export async function getMyAssets(req: Request, res: Response) {
    const result = await service.getMyAssets(req.user!.userId);
    res.json(result);
}

export async function deleteOrTakeDownAsset(req: Request, res: Response) {
    const result = await service.deleteOrTakeDownAsset(req.user!.userId, parseInt(req.params.id as string));
    if (result === undefined) res.status(204).send();
    else res.json(result);
}

export async function updateAsset(req: Request, res: Response) {
    const result = await service.updateAsset(req.user!.userId, parseInt(req.params.id as string), req.body);
    res.json(result);
}

export async function cancelSubmission(req: Request, res: Response) {
    const result = await service.cancelSubmission(req.user!.userId, parseInt(req.params.id as string));
    res.json(result);
}

export async function reopenRejected(req: Request, res: Response) {
    const result = await service.reopenRejected(req.user!.userId, parseInt(req.params.id as string));
    res.json(result);
}

export async function getPendingReviewAssets(_req: Request, res: Response) {
    const result = await service.getPendingReviewAssets();
    res.json(result);
}

export async function getAssetById(req: Request, res: Response) {
    const result = await service.getAssetById(req.user!.userId, parseInt(req.params.id as string));
    res.json(result);
}

export async function getAssetForReview(req: Request, res: Response) {
    const result = await service.getAssetForReview(parseInt(req.params.id as string));
    res.json(result);
}

export async function getAssetFileDownloadUrl(req: Request, res: Response) {
    const result = await service.getAssetFileDownloadUrl(parseInt(req.params.id as string), parseInt(req.params.fileId as string));
    res.json(result);
}

export async function submitForReview(req: Request, res: Response) {
    const result = await service.submitForReview(req.user!.userId, parseInt(req.params.id as string));
    res.json(result);
}

export async function approveAsset(req: Request, res: Response) {
    const result = await service.approveAsset(req.user!.userId, Number(req.params.id));
    res.json(result);
}

export async function rejectAsset(req: Request, res: Response) {
    const result = await service.rejectAsset(res.locals.input, req.user!.userId, Number(req.params.id));
    res.json(result);
}

export async function deleteFile(req: Request, res: Response) {
    await assetFiles.deleteFile(req.user!.userId, parseInt(req.params.id as string), parseInt(req.params.fileId as string));
    res.status(204).send();
}
