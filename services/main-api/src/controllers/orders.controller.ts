import type { Request, Response } from "express";
import { ordersService } from "../services/orders.service";

const service = ordersService();

export async function getMyOrders(req: Request, res: Response) {
    const result = await service.getMyOrders(req.user!.userId, req.query);
    res.json(result);
}

export async function getMyOrderById(_req: Request, res: Response) {
    const result = await service.getMyOrderById(res.locals.input);
    res.json(result);
}

export async function verifyLicense(_req: Request, res: Response) {
    const result = await service.verifyLicense(res.locals.input);
    res.json(result);
}

export async function getCertificate(_req: Request, res: Response) {
    const result = await service.getCertificate(res.locals.input);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="certificate-${result.licenseKey}.pdf"`);
    result.doc.pipe(res);
}

export async function getDownloadUrl(_req: Request, res: Response) {
    const result = await service.getDownloadUrl(res.locals.input);
    res.json(result);
}

export async function downloadOrderZip(_req: Request, res: Response) {
    const result = await service.downloadOrderZip(res.locals.input);
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="order-${result.orderId}.zip"`);
    result.archive.on("error", (err) => {
        console.error(`ZIP error for order ${result.orderId}:`, err);
        res.destroy(err);
    });
    result.archive.pipe(res);
    await result.writeEntries();
}

export async function getReceipt(req: Request, res: Response) {
    const result = await service.getReceipt(res.locals.input, req.user!.userId);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="receipt-${res.locals.input.orderId}.pdf"`);
    result.pipe(res);
}
