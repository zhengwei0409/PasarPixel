import type { Request, Response } from "express";
import { dashboardService } from "../services/dashboard.service";

const service = dashboardService();

export async function getDashboardStats(_req: Request, res: Response) {
    const result = await service.getDashboardStats();
    res.json(result);
}
