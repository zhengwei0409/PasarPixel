import type { Request, Response } from "express";
import { adminTransactionsService } from "../services/adminTransactions.service";

const service = adminTransactionsService();

export async function listAdminTransactions(_req: Request, res: Response) {
    const result = await service.listAdminTransactions(res.locals.input);
    res.set("Cache-Control", "no-store");
    res.json(result);
}
