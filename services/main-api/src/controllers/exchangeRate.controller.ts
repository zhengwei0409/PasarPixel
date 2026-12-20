import type { Request, Response } from "express";
import { exchangeRateService } from "../services/exchangeRate.service";

const service = exchangeRateService();

export async function getExchangeRate(_req: Request, res: Response) {
    const result = await service.getExchangeRate(res.locals.input);
    res.json(result);
}
