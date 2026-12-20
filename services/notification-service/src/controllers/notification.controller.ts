import type { Request, Response } from "express";
import { notificationService } from "../services/notification.service";

const notifications = notificationService();

export async function listNotifications(req: Request, res: Response) {
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;
    res.json(await notifications.list(req.user!.userId, req.query.unreadOnly === "true", limit, offset));
}

export async function getUnreadCount(req: Request, res: Response) {
    res.json({ count: await notifications.unreadCount(req.user!.userId) });
}

export async function markAsRead(req: Request, res: Response) {
    const updated = await notifications.markRead(req.user!.userId, parseInt(req.params.id as string));
    if (!updated) {
        res.status(404).json({ error: "Notification not found" });
        return;
    }
    res.json(updated);
}

export async function markAllAsRead(req: Request, res: Response) {
    res.json({ updated: await notifications.markAllRead(req.user!.userId) });
}
