import type { Request, Response } from "express";
import { activityLogService } from "../services/activityLog.service";

const service = activityLogService();

export async function listActivityLogs(_req: Request, res: Response) {
    const result = await service.listActivityLogs(res.locals.input);
    res.set("Cache-Control", "no-store");
    res.json(result);
}

export async function exportActivityLogs(_req: Request, res: Response) {
    const result = await service.exportActivityLogs(res.locals.input);
    res.set("Cache-Control", "no-store")
        .attachment(`pasarpixel-activity-log-${new Date().toISOString().slice(0, 10)}.csv`)
        .type("text/csv").send(result);
}
