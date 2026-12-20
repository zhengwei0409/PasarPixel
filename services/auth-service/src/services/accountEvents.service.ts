import type { UserDeletedEvent } from "../../../../shared/types/events";
import { prisma as db } from "../lib/prisma";

export function accountEventsService(prisma = db) {
    async function setSellerRole(userId: number, enabled: boolean) {
        const role = await prisma.role.findUnique({ where: { name: "SELLER" } });
        if (!role) return false;
        const key = { userId, roleId: role.id };
        if (enabled) {
            await prisma.userRole.upsert({
                where: { userId_roleId: key },
                update: {},
                create: key,
            });
        } else {
            await prisma.userRole.deleteMany({ where: key });
        }
        return true;
    }

    function deleteAccount(event: UserDeletedEvent) {
        // Delete children before the User row, in FK-safe order.
        return prisma.$transaction(async (tx) => {
            // Recheck the role in case the account was promoted after the delete request.
            const adminRole = await tx.userRole.findFirst({
                where: { userId: event.userId, role: { name: 'ADMIN' } },
                select: { userId: true },
            });
            if (adminRole) return false;

            const twoFactor = await tx.twoFactorAuth.findUnique({
                where: { userId: event.userId },
            });
            if (twoFactor) {
                await tx.recoveryCode.deleteMany({ where: { twoFactorAuthId: twoFactor.id } });
                await tx.twoFactorAuth.delete({ where: { userId: event.userId } });
            }

            await tx.userRole.deleteMany({ where: { userId: event.userId, role: { name: { not: 'ADMIN' } } } });
            await tx.loginAttempt.deleteMany({ where: { userId: event.userId } });
            await tx.passwordReset.deleteMany({ where: { userId: event.userId } });
            await tx.refreshToken.deleteMany({ where: { userId: event.userId } });
            await tx.user.delete({ where: { id: event.userId } });
            return true;
        });
    }

    return { setSellerRole, deleteAccount };
}
