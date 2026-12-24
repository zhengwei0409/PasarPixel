import type { Prisma, TwoFactorAuth, User } from "@pasarpixel/auth-client";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { verify as verifyTotp } from "otplib";
import { ACCOUNT_SUSPENDED_CODE, ACCOUNT_SUSPENDED_MESSAGE } from "../../../../shared/types/adminAccount";
import { ServiceError } from "../../../../shared/utils/serviceError";
import { prisma as db } from "../lib/prisma";
import { publishPasswordReset, publishUserRegistered } from "../lib/publisher";

async function readSession<T>(operation: "me" | "refresh", query: () => Promise<T>): Promise<T> {
    try {
        return await query();
    } catch (error) {
        // Prisma messages can include query arguments, including the refresh token.
        const code = (error as { code?: unknown } | null)?.code;
        console.error(`Auth ${operation}: session query failed`, typeof code === "string" && /^P\d{4}$/.test(code) ? code : "unknown");
        throw new ServiceError(503, { error: "Unable to verify your session. Please try again." });
    }
}

export function authService(prisma = db) {
    async function passwordStatus(actorId: number) {
        const user = await prisma.user.findUnique({ where: { id: actorId } });
        if (!user) {
            throw new ServiceError(401, { error: "User not found" });
        }
        return { hasPassword: Boolean(user.passwordHash) };
    }

    async function changePassword(input: {
        currentPassword: string;
        newPassword: string;
    }, actorId: number) {
        const { currentPassword, newPassword } = input;
        const user = await prisma.user.findUnique({ where: { id: actorId } });
        if (!user) {
            throw new ServiceError(401, { error: "User not found" });
        }
        if (!user.passwordHash) {
            throw new ServiceError(400, { error: "This account uses Google login" });
        }
        if (!await bcrypt.compare(currentPassword, user.passwordHash)) {
            throw new ServiceError(400, { error: "Current password is incorrect" });
        }
        if (await bcrypt.compare(newPassword, user.passwordHash)) {
            throw new ServiceError(400, { error: "New password must be different from your current password" });
        }
        const passwordHash = await bcrypt.hash(newPassword, 10);
        const changed = await prisma.$transaction(async (tx) => {
            const result = await tx.user.updateMany({
                where: { id: user.id, passwordHash: user.passwordHash },
                data: { passwordHash },
            });
            if (result.count !== 1) return false;
            await tx.passwordReset.updateMany({
                where: { userId: user.id, usedAt: null },
                data: { usedAt: new Date() },
            });
            return true;
        });
        if (!changed) {
            throw new ServiceError(409, { error: "Your password has changed. Please try again with your current password" });
        }
        return { message: "Password changed successfully" };
    }

    async function getUserRoles(userId: number, db: Prisma.TransactionClient = prisma): Promise<string[]> {
        const userRoles = await db.userRole.findMany({
            where: { userId },
            include: { role: true },
        });
        return userRoles.map((ur) => ur.role.name);
    }

    function generateTokens(userId: number, email: string, roles: string[], sessionVersion: number, rememberMe = false) {
        const accessToken = jwt.sign(
            { sub: userId, email, roles, sessionVersion },
            process.env.JWT_SECRET!,
            { expiresIn: "15m" }
        );

        const refreshToken = crypto.randomBytes(64).toString("hex");
        const refreshTokenDays = rememberMe ? 30 : 7;
        const expiresAt = new Date(Date.now() + refreshTokenDays * 24 * 60 * 60 * 1000);

        return { accessToken, refreshToken, expiresAt };
    }

    // A short-lived token issued after the password check but before 2FA.
    // purpose: "2fa" marks it as NOT a normal login token — it can only be
    // exchanged at /auth/2fa/verify-login, never used to access real endpoints.
    function generateTempToken(userId: number, sessionVersion: number, rememberMe = false) {
        return jwt.sign(
            { sub: userId, purpose: "2fa", sessionVersion, rememberMe },
            process.env.JWT_SECRET!,
            { expiresIn: "5m" }
        );
    }

    // Issues the real login tokens and persists the refresh token. Shared by the
    // plain login path and the 2FA verify path so they stay consistent.
    async function issueLoginTokens(
        { id: userId, email, sessionVersion }: Pick<User, "id" | "email" | "sessionVersion">,
        rememberMe = false,
        db: Prisma.TransactionClient = prisma,
    ) {
        const roles = await getUserRoles(userId, db);
        const { accessToken, refreshToken, expiresAt } = generateTokens(userId, email, roles, sessionVersion, rememberMe);

        await db.refreshToken.create({
            data: { userId, token: refreshToken, expiresAt, sessionVersion },
        });

        return { accessToken, refreshToken };
    }

    async function register({ email, password }: { email: string; password: string }) {
        const existing = await prisma.user.findUnique({ where: { email } });
        if (existing) {
            throw new ServiceError(400, { error: "Email already in use" });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const user = await prisma.user.create({
            data: { email, passwordHash },
        });

        const buyerRole = await prisma.role.findUnique({ where: { name: "BUYER" } });
        await prisma.userRole.create({
            data: { userId: user.id, roleId: buyerRole!.id },
        });

        const tokens = await issueLoginTokens(user);
        await publishUserRegistered({ userId: user.id, name: user.email, email: user.email });

        return tokens;
    }

    async function login({ email, password, rememberMe }: { email: string; password: string; rememberMe: boolean }) {
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
            throw new ServiceError(401, { error: "Invalid credentials" });
        }

        if (!user.passwordHash) {
            throw new ServiceError(401, { error: "This account uses Google login" });
        }

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) {
            throw new ServiceError(401, { error: "Invalid credentials" });
        }
        if (user.suspendedAt) {
            const decision = await prisma.accountModeration.findFirst({
                where: { userId: user.id, suspended: true },
                orderBy: { id: "desc" },
                select: { reason: true },
            });
            throw new ServiceError(403, {
                error: decision ? `${ACCOUNT_SUSPENDED_MESSAGE} Reason: ${decision.reason}` : ACCOUNT_SUSPENDED_MESSAGE,
                code: ACCOUNT_SUSPENDED_CODE,
            });
        }

        // Password is correct. If this account has 2FA enabled, don't log them in
        // yet — hand back a temp token and make them complete the second step.
        const twoFactor = await prisma.twoFactorAuth.findUnique({ where: { userId: user.id } });
        if (twoFactor?.isEnabled) {
            return {
                twoFactorRequired: true,
                tempToken: generateTempToken(user.id, user.sessionVersion, rememberMe),
                ...getTwoFactorLoginState(twoFactor),
            };
        }

        const tokens = await issueLoginTokens(user, rememberMe);
        return tokens;
    }

    const MAX_TWO_FACTOR_ATTEMPTS = 5;
    const TWO_FACTOR_LOCKOUT_MS = 15 * 60 * 1000;

    function getTwoFactorLoginState(
        { failedAttempts, lockedUntil }: Pick<TwoFactorAuth, "failedAttempts" | "lockedUntil">,
        now = new Date(),
    ) {
        if (lockedUntil && lockedUntil > now) return { attemptsRemaining: 0, lockedUntil };
        return {
            attemptsRemaining: MAX_TWO_FACTOR_ATTEMPTS - (lockedUntil ? 0 : failedAttempts),
            lockedUntil: null,
        };
    }

    function twoFactorLockout(lockedUntil: Date): never {
        throw new ServiceError(429, {
            error: "Too many incorrect codes. Two-factor sign-in is temporarily locked.",
            attemptsRemaining: 0,
            lockedUntil,
        });
    }

    async function findMatchingRecoveryCode(twoFactorAuthId: number, code: string) {
        const unusedCodes = await prisma.recoveryCode.findMany({ where: { twoFactorAuthId, isUsed: false } });
        for (const recoveryCode of unusedCodes) {
            if (await bcrypt.compare(code, recoveryCode.code)) return recoveryCode.id;
        }
        return null;
    }

    async function verifyLogin(input: {
        userId: number;
        sessionVersion: number;
        rememberMe: boolean;
        code: string;
    }) {
        const { userId, sessionVersion, rememberMe, code } = input;
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (user?.suspendedAt) {
            throw new ServiceError(403, { error: ACCOUNT_SUSPENDED_MESSAGE, code: ACCOUNT_SUSPENDED_CODE });
        }
        if (!user || user.sessionVersion !== sessionVersion) {
            throw new ServiceError(401, { error: "Your sign-in session has expired. Please sign in again.", code: "TWO_FACTOR_CHALLENGE_EXPIRED" });
        }

        const twoFactor = await prisma.twoFactorAuth.findUnique({ where: { userId } });
        if (!twoFactor?.isEnabled) {
            throw new ServiceError(400, { error: "2FA is not enabled for this account" });
        }

        const initialState = getTwoFactorLoginState(twoFactor);
        if (initialState.lockedUntil) {
            twoFactorLockout(initialState.lockedUntil);
        }

        // Check the code before taking the row lock so bcrypt doesn't hold up other requests.
        const validTotp = /^\d{6}$/.test(code)
            && (await verifyTotp({ token: code, secret: twoFactor.secret, epochTolerance: 30 })).valid;
        const recoveryCodeId = /^[0-9a-f]{4}(?:-[0-9a-f]{4}){2}$/.test(code)
            ? await findMatchingRecoveryCode(twoFactor.id, code)
            : null;

        const result = await prisma.$transaction(async (tx) => {
            // Serialize decisions for the same 2FA record, including parallel requests with new tokens.
            const [current] = await tx.$queryRaw<Pick<TwoFactorAuth, "id" | "isEnabled" | "secret" | "failedAttempts" | "lockedUntil">[]>`
                SELECT "id", "isEnabled", "secret", "failedAttempts", "lockedUntil"
                FROM "two_factor_auth" WHERE "id" = ${twoFactor.id} FOR NO KEY UPDATE
            `;
            if (!current?.isEnabled || current.secret !== twoFactor.secret) {
                return { status: "unavailable" } as const;
            }
            // Check the account while holding the 2FA row, following the account deletion lock order.
            const [account] = await tx.$queryRaw<Pick<User, "id" | "email" | "suspendedAt" | "sessionVersion">[]>`
                SELECT "id", "email", "suspendedAt", "sessionVersion" FROM "users" WHERE "id" = ${userId} FOR SHARE
            `;
            if (account?.suspendedAt) return { status: "suspended" } as const;
            if (!account || account.sessionVersion !== sessionVersion) return { status: "expired" } as const;

            const now = new Date();
            const state = getTwoFactorLoginState(current, now);
            if (state.lockedUntil) return { status: "locked", lockedUntil: state.lockedUntil } as const;

            let accepted = validTotp;
            if (recoveryCodeId !== null) {
                const consumed = await tx.recoveryCode.updateMany({
                    where: { id: recoveryCodeId, twoFactorAuthId: current.id, isUsed: false },
                    data: { isUsed: true },
                });
                accepted = consumed.count === 1;
            }

            if (!accepted) {
                const attemptsRemaining = state.attemptsRemaining - 1;
                const lockedUntil = attemptsRemaining === 0 ? new Date(now.getTime() + TWO_FACTOR_LOCKOUT_MS) : null;
                await tx.twoFactorAuth.update({
                    where: { id: current.id },
                    data: { failedAttempts: MAX_TWO_FACTOR_ATTEMPTS - attemptsRemaining, lockedUntil },
                });
                if (lockedUntil) return { status: "locked", lockedUntil } as const;
                return { status: "invalid", attemptsRemaining } as const;
            }

            if (current.failedAttempts || current.lockedUntil) {
                await tx.twoFactorAuth.update({
                    where: { id: current.id },
                    data: { failedAttempts: 0, lockedUntil: null },
                });
            }
            const tokens = await issueLoginTokens(account, rememberMe, tx);
            return { status: "accepted", tokens } as const;
        });

        switch (result.status) {
            case "suspended":
                throw new ServiceError(403, { error: ACCOUNT_SUSPENDED_MESSAGE, code: ACCOUNT_SUSPENDED_CODE });
            case "expired":
                throw new ServiceError(401, { error: "Your sign-in session has expired. Please sign in again.", code: "TWO_FACTOR_CHALLENGE_EXPIRED" });
            case "locked":
                twoFactorLockout(result.lockedUntil);
            case "invalid":
                throw new ServiceError(401, { error: "Invalid verification code", attemptsRemaining: result.attemptsRemaining });
            case "unavailable":
                throw new ServiceError(400, { error: "2FA is no longer available for this sign-in. Please sign in again." });
            case "accepted":
                return result.tokens;
        }
    }

    async function refreshToken({ refreshToken }: { refreshToken: string }) {
        const stored = await readSession("refresh", () => prisma.refreshToken.findUnique({
            where: { token: refreshToken },
        }));
        if (!stored || stored.revokedAt || stored.expiresAt <= new Date()) {
            throw new ServiceError(401, { error: "Invalid or expired refresh token" });
        }

        const user = await readSession("refresh", () => prisma.user.findUnique({
            where: { id: stored.userId },
            select: {
                id: true, email: true, suspendedAt: true, sessionVersion: true,
                roles: { select: { role: { select: { name: true } } } },
            },
        }));
        if (!user || user.suspendedAt || user.sessionVersion !== stored.sessionVersion) {
            throw new ServiceError(401, { error: "Invalid or expired refresh token" });
        }

        const roles = user.roles.map(({ role }) => role.name);
        try {
            const accessToken = jwt.sign(
                { sub: user.id, email: user.email, roles, sessionVersion: user.sessionVersion },
                process.env.JWT_SECRET!,
                { expiresIn: "15m" }
            );
            return { accessToken };
        } catch {
            console.error("Auth refresh: JWT signing failed");
            throw new ServiceError(500, { error: "Unable to renew your session. Please try again." });
        }
    }

    async function logout({ refreshToken }: { refreshToken: string }) {
        await prisma.refreshToken.updateMany({
            where: { token: refreshToken, revokedAt: null },
            data: { revokedAt: new Date() },
        });

        return { message: "Logged out successfully" };
    }

    async function forgotPassword({ email }: { email: string }) {
        const user = await prisma.user.findUnique({ where: { email } });

        // Always return success to prevent email enumeration
        if (!user || !user.passwordHash) {
            return { message: "If that email exists, a reset link has been sent" };
        }

        const token = crypto.randomBytes(32).toString("hex");
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

        await prisma.passwordReset.create({
            data: { userId: user.id, token, expiresAt },
        });

        await publishPasswordReset({
            userId: user.id,
            email: user.email,
            resetToken: token,
        });

        return { message: "If that email exists, a reset link has been sent" };
    }

    async function resetPassword({ token, newPassword }: { token: string; newPassword: string }) {
        const record = await prisma.passwordReset.findUnique({ where: { token } });

        if (!record || record.usedAt || record.expiresAt < new Date()) {
            throw new ServiceError(400, { error: "Invalid or expired reset token" });
        }

        const user = await prisma.user.findUnique({ where: { id: record.userId } });
        if (!user) {
            throw new ServiceError(400, { error: "User not found" });
        }

        const isSamePassword = await bcrypt.compare(newPassword, user.passwordHash!);
        if (isSamePassword) {
            throw new ServiceError(400, { error: "New password must be different from your current password" });
        }

        const passwordHash = await bcrypt.hash(newPassword, 10);

        await prisma.user.update({
            where: { id: record.userId },
            data: { passwordHash },
        });

        await prisma.passwordReset.update({
            where: { token },
            data: { usedAt: new Date() },
        });

        return { message: "Password reset successfully" };
    }

    async function googleCallback(user: User & { displayName?: string }) {
        const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
        if (user.suspendedAt) {
            return `${clientUrl}/auth/callback?error=${ACCOUNT_SUSPENDED_CODE}`;
        }

        const buyerRole = await prisma.role.findUnique({ where: { name: "BUYER" } });

        const existingRole = await prisma.userRole.findUnique({
            where: { userId_roleId: { userId: user.id, roleId: buyerRole!.id } },
        });
        const isNewUser = !existingRole;

        await prisma.userRole.upsert({
            where: { userId_roleId: { userId: user.id, roleId: buyerRole!.id } },
            update: {},
            create: { userId: user.id, roleId: buyerRole!.id },
        });

        if (isNewUser) {
            await publishUserRegistered({ userId: user.id, name: user.displayName ?? user.email, email: user.email });
        }

        // Same 2FA gate as password login, but the signal is carried in the redirect
        // URL instead of a JSON body. A brand-new user can't have 2FA enabled yet,
        // so they always fall through to the normal token path.
        const twoFactor = await prisma.twoFactorAuth.findUnique({ where: { userId: user.id } });
        if (twoFactor?.isEnabled) {
            const { attemptsRemaining, lockedUntil } = getTwoFactorLoginState(twoFactor);
            const params = new URLSearchParams({
                twoFactorRequired: "true",
                tempToken: generateTempToken(user.id, user.sessionVersion),
                attemptsRemaining: String(attemptsRemaining),
            });
            if (lockedUntil) params.set("lockedUntil", lockedUntil.toISOString());
            return `${clientUrl}/auth/callback?${params}`;
        }

        const { accessToken, refreshToken } = await issueLoginTokens(user);
        return `${clientUrl}/auth/callback?accessToken=${accessToken}&refreshToken=${refreshToken}`;
    }

    async function me({ userId, sessionVersion }: { userId: number; sessionVersion: number }) {
        const user = await readSession("me", () => prisma.user.findUnique({
            where: { id: userId },
            include: { roles: { include: { role: true } } },
        }));
        if (!user) {
            throw new ServiceError(401, { error: "User not found" });
        }
        if (user.suspendedAt) {
            throw new ServiceError(401, { error: ACCOUNT_SUSPENDED_MESSAGE, code: ACCOUNT_SUSPENDED_CODE });
        }
        if (user.sessionVersion !== sessionVersion) {
            throw new ServiceError(401, { error: "Invalid or expired token" });
        }
        return { userId: user.id, email: user.email, roles: user.roles.map(({ role }) => role.name) };
    }

    return {
        passwordStatus,
        changePassword,
        register,
        login,
        verifyLogin,
        refreshToken,
        logout,
        forgotPassword,
        resetPassword,
        googleCallback,
        me,
    };
}
