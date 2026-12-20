import type { Request, Response } from "express";
import { adminUserDetailService } from "../services/adminUserDetail.service";

const service = adminUserDetailService();

export async function getAdminUserDetail(req: Request, res: Response) {
    const result = await service.getAdminUserDetail(res.locals.input, req.headers.authorization);
    res.set("Cache-Control", "no-store");
    res.json(result);
}
