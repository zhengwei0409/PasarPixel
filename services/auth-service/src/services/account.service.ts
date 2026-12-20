import type { Prisma } from "@pasarpixel/auth-client";
import type { AdminAccount } from "../../../../shared/types/adminAccount";
import type { AdminAccountDetail } from "../../../../shared/types/adminUserDetail";
import { ServiceError } from "../../../../shared/utils/serviceError";
import { prisma as db } from "../lib/prisma";

export function accountService(prisma = db) {
    async function isActive(id: number, sessionVersion: number) {
        const user = await prisma.user.findUnique({
            where: { id },
            select: { suspendedAt: true, sessionVersion: true },
        });
        return !!user && !user.suspendedAt && user.sessionVersion === sessionVersion;
    }

    async function internalAccount(id: number) {
        const user = await prisma.user.findUnique({ where: { id }, include: { roles: { include: { role: true } } } });
        return {
            exists: Boolean(user),
            suspended: Boolean(user?.suspendedAt),
            roles: user?.roles.map(({ role }) => role.name) ?? [],
        };
    }

    async function googleAccount(googleId: string, email: string) {
        // 1. Returning Google user
        let user = await prisma.user.findUnique({ where: { googleId } });

        // 2. Existing email account — link Google to it
        if (!user) {
            const existing = await prisma.user.findUnique({ where: { email } });
            if (existing) {
                if (existing.suspendedAt) return existing;
                user = await prisma.user.update({
                    where: { id: existing.id },
                    data: { googleId, isVerified: true },
                });
            }
        }

        // 3. Brand new user
        if (!user) {
            user = await prisma.user.create({
                data: { googleId, email, isVerified: true },
            });
        }

        return user;
    }

    const adminAccountSelect = {
        id: true,
        email: true,
        createdAt: true,
        suspendedAt: true,
        roles: { select: { role: { select: { name: true } } } },
        twoFactorAuth: { select: { isEnabled: true, lockedUntil: true } },
    } satisfies Prisma.UserSelect;

    async function isAccountAdmin(userId: number) {
        return Boolean(await prisma.userRole.findFirst({
            where: { userId, role: { name: "ADMIN" } },
            select: { userId: true },
        }));
    }

    function toAdminAccount(
        { id, email, createdAt, roles, suspendedAt, twoFactorAuth }: Prisma.UserGetPayload<{ select: typeof adminAccountSelect }>,
        now: Date,
    ): AdminAccount {
        const locked = twoFactorAuth?.isEnabled && twoFactorAuth.lockedUntil && twoFactorAuth.lockedUntil > now;
        return {
            userId: id,
            email,
            createdAt: createdAt.toISOString(),
            roles: roles.map(({ role }) => role.name).sort(),
            status: suspendedAt ? "SUSPENDED" : locked ? "TWO_FACTOR_LOCKED" : "ACTIVE",
        };
    }

    async function listAdminAccounts() {
        const accounts = await prisma.user.findMany({
            orderBy: { createdAt: "desc" },
            select: adminAccountSelect,
        });
        const now = new Date();
        return accounts.map((account) => toAdminAccount(account, now));
    }

    async function getAdminAccount({ userId }: { userId: number }) {
        const account = await prisma.user.findUnique({ where: { id: userId }, select: adminAccountSelect });
        if (!account) {
            throw new ServiceError(404, { error: "User not found" });
        }
        const detail: AdminAccountDetail = {
            ...toAdminAccount(account, new Date()),
            twoFactorEnabled: account.twoFactorAuth?.isEnabled ?? false,
        };
        return detail;
    }

    async function updateAccountSuspension(input: {
        adminId: number;
        userId: number;
        suspended: boolean;
        reason: string;
    }) {
        const { adminId, userId, suspended, reason } = input;
        const now = new Date();
        const result = await prisma.$transaction(async (tx) => {
            const changed = await tx.user.updateMany({
                where: {
                    id: userId,
                    suspendedAt: suspended ? null : { not: null },
                    roles: { none: { role: { name: "ADMIN" } } },
                },
                data: suspended ? { suspendedAt: now, sessionVersion: { increment: 1 } } : { suspendedAt: null },
            });
            const account = await tx.user.findUnique({ where: { id: userId }, select: adminAccountSelect });
            if (!account) return { status: 404, error: "User not found" } as const;
            if (!changed.count) {
                if (account.roles.some(({ role }) => role.name === "ADMIN")) {
                    return { status: 403, error: "Admin accounts cannot be modified or deleted by another admin" } as const;
                }
                return { status: 409, error: suspended ? "This account is already suspended" : "This account is not suspended" } as const;
            }
            await tx.accountModeration.create({ data: { userId, adminId, suspended, reason } });
            return { status: 200, account: toAdminAccount(account, now) } as const;
        });

        if (result.status !== 200) {
            throw new ServiceError(result.status, { error: result.error });
        }
        return result.account;
    }

    return { isActive, internalAccount, googleAccount, isAccountAdmin, listAdminAccounts, getAdminAccount, updateAccountSuspension };
}
