import type { Request, Response } from "express";
import { userService } from "../services/user.service";

const service = userService();

export async function listUsers(req: Request, res: Response) {
    const result = await service.listUsers(req.headers.authorization);
    res.set("Cache-Control", "no-store");
    res.json(result);
}

export async function deleteUser(req: Request, res: Response) {
    await service.deleteUser(res.locals.input, req.headers.authorization);
    res.status(204).send();
}
