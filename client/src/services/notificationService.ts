import apiClient from "../lib/apiClient";
import type { Notification } from "../types/notification";

const PAGE_SIZE = 20;

export async function listNotifications(offset: number, signal: AbortSignal) {
    // Look ahead by one so an exact multiple of 20 never shows an empty next page.
    const { data } = await apiClient.get<Notification[]>("/notifications", {
        params: { offset, limit: PAGE_SIZE + 1 },
        signal,
    });
    return {
        items: data.slice(0, PAGE_SIZE),
        nextOffset: data.length > PAGE_SIZE ? offset + PAGE_SIZE : undefined,
    };
}

export async function getUnreadCount(): Promise<number> {
    const res = await apiClient.get<{ count: number }>("/notifications/unread-count");
    return res.data.count;
}

export async function markNotificationAsRead(id: number): Promise<void> {
    await apiClient.patch(`/notifications/${id}/read`);
}

export async function markAllNotificationsAsRead(): Promise<void> {
    await apiClient.patch("/notifications/read-all");
}
