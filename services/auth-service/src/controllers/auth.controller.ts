import type { Request, Response } from "express";
import type { AuthedRequest } from "../middleware/requireAuth";
import { accountService } from "../services/account.service";
import { authService } from "../services/auth.service";

const accounts = accountService();
const service = authService();

export async function listAdminAccounts(_req: AuthedRequest, res: Response) {
    const result = await accounts.listAdminAccounts();
    res.set("Cache-Control", "no-store");
    res.json(result);
}

export async function getAdminAccount(_req: AuthedRequest, res: Response) {
    const result = await accounts.getAdminAccount(res.locals.input);
    res.set("Cache-Control", "no-store");
    res.json(result);
}

export async function updateAccountSuspension(_req: AuthedRequest, res: Response) {
    const result = await accounts.updateAccountSuspension(res.locals.input);
    res.set("Cache-Control", "no-store");
    res.json(result);
}

export async function passwordStatus(req: AuthedRequest, res: Response) {
    const result = await service.passwordStatus(req.userId!);
    res.json(result);
}

export async function changePassword(req: AuthedRequest, res: Response) {
    const result = await service.changePassword(res.locals.input, req.userId!);
    res.json(result);
}

export async function register(_req: Request, res: Response) {
    const result = await service.register(res.locals.input);
    res.status(201).json(result);
}

export async function login(_req: Request, res: Response) {
    const result = await service.login(res.locals.input);
    res.json(result);
}

export async function verifyLogin(_req: Request, res: Response) {
    const result = await service.verifyLogin(res.locals.input);
    res.json(result);
}

export async function refreshToken(_req: Request, res: Response) {
    const result = await service.refreshToken(res.locals.input);
    res.json(result);
}

export async function logout(_req: Request, res: Response) {
    const result = await service.logout(res.locals.input);
    res.json(result);
}

export async function forgotPassword(_req: Request, res: Response) {
    const result = await service.forgotPassword(res.locals.input);
    res.json(result);
}

export async function resetPassword(_req: Request, res: Response) {
    const result = await service.resetPassword(res.locals.input);
    res.json(result);
}

export async function googleCallback(req: Request, res: Response) {
    const result = await service.googleCallback(req.user as Parameters<typeof service.googleCallback>[0]);
    res.redirect(result);
}

export async function me(_req: Request, res: Response) {
    const result = await service.me(res.locals.input);
    res.json(result);
}

export async function internalAccount(_req: Request, res: Response) {
    const account = await accounts.internalAccount(res.locals.input.id);
    res.set("Cache-Control", "no-store").json(account);
}
