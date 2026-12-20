import type { Request, Response } from "express";

export function health(_req: Request, res: Response) {
    res.json({ status: "ok", service: "main-api" });
}

export function buyerTest(req: Request, res: Response) {
    res.json({ message: "Hello, Buyer!", user: req.user });
}

export function sellerTest(req: Request, res: Response) {
    res.json({ message: "Hello, Seller!", user: req.user });
}

export function adminTest(req: Request, res: Response) {
    res.json({ message: "Hello, Admin!", user: req.user });
}
