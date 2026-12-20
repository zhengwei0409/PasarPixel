import type { Request, Response } from "express";
import { reportService } from "../services/report.service";

const service = reportService();

export async function createReport(_req: Request, res: Response) {
    const result = await service.createReport(res.locals.input);
    res.status(201).json(result);
}

export async function listReports(_req: Request, res: Response) {
    const result = await service.listReports();
    res.json(result);
}

export async function resolveReport(_req: Request, res: Response) {
    const result = await service.resolveReport(res.locals.input);
    res.json(result);
}
