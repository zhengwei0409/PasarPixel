import type { Request, Response } from "express";
import { roleLogService } from "../services/roleLog.service";

const service = roleLogService();

export async function listRoleLogs(_req: Request, res: Response) {
    const result = await service.listRoleLogs();
    res.json(result);
}
