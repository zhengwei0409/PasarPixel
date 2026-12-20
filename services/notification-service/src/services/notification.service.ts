import { prisma as db } from "../lib/prisma";

export function notificationService(prisma = db) {
    function list(userId: number, unreadOnly: boolean, limit: number, offset: number) {
        return prisma.notification.findMany({
            where: { userId, ...(unreadOnly ? { readAt: null } : {}) },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: Math.min(limit, 100),
            skip: offset,
        });
    }

    function unreadCount(userId: number) {
        return prisma.notification.count({ where: { userId, readAt: null } });
    }

    async function markRead(userId: number, id: number) {
        const notification = await prisma.notification.findUnique({ where: { id } });
        if (!notification || notification.userId !== userId) return null;
        return prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
    }

    async function markAllRead(userId: number) {
        const result = await prisma.notification.updateMany({
            where: { userId, readAt: null },
            data: { readAt: new Date() },
        });
        return result.count;
    }

    return { list, unreadCount, markRead, markAllRead };
}
