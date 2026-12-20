import bcrypt from "bcryptjs";
import crypto from "crypto";
import { generateSecret, generateURI, verify } from "otplib";
import QRCode from "qrcode";
import { ServiceError } from "../../../../shared/utils/serviceError";
import { prisma as db } from "../lib/prisma";

export function twoFactorService(prisma = db) {
    // Shown inside the authenticator app next to the 6-digit code, e.g. "PasarPixel (alice@x.com)".
    const APP_NAME = "PasarPixel";

    const RECOVERY_CODE_COUNT = 10;

    // One readable one-time code, e.g. "a3f9-2k8d-91xz".
    function generateRecoveryCode(): string {
        const raw = crypto.randomBytes(6).toString("hex"); // 12 hex chars
        return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
    }

    // Tells the UI whether to show "Enable 2FA" or "Disable 2FA".
    async function twoFactorStatus(userId: number) {
        const record = await prisma.twoFactorAuth.findUnique({ where: { userId } });
        return { enabled: !!record?.isEnabled };
    }

    // Step 1 of enabling 2FA: generate a fresh secret, store it (not yet enabled),
    // and return a QR code the user scans with their authenticator app.
    async function setupTwoFactor(userId: number) {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (!user) {
            throw new ServiceError(404, { error: "User not found" });
        }

        const existing = await prisma.twoFactorAuth.findUnique({ where: { userId } });
        if (existing?.isEnabled) {
            throw new ServiceError(400, { error: "2FA is already enabled" });
        }

        // The shared secret. The authenticator app and our server both use it
        // (together with the current time) to derive the same 6-digit code.
        const secret = generateSecret();

        // Save (or overwrite) the secret, but keep it disabled until the user
        // proves they scanned it correctly via /enable.
        await prisma.twoFactorAuth.upsert({
            where: { userId },
            update: { secret, isEnabled: false },
            create: { userId, secret, isEnabled: false },
        });

        // otpauth:// URL is the standard format authenticator apps understand.
        const otpauthUrl = generateURI({ issuer: APP_NAME, label: user.email, secret });
        const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);

        return { qrCode: qrCodeDataUrl };
    }

    // Step 2 of enabling 2FA: verify the code the user typed from their app.
    // Only flip isEnabled to true if it matches — this confirms the scan worked.
    async function enableTwoFactor({ userId, code }: { userId: number; code: string }) {
        const record = await prisma.twoFactorAuth.findUnique({ where: { userId } });
        if (!record) {
            throw new ServiceError(400, { error: "Start 2FA setup first" });
        }
        if (record.isEnabled) {
            throw new ServiceError(400, { error: "2FA is already enabled" });
        }

        // Allow a 30s clock skew so a code that just rolled over still works.
        const result = await verify({ token: code, secret: record.secret, epochTolerance: 30 });
        if (!result.valid) {
            throw new ServiceError(400, { error: "Invalid verification code" });
        }

        // Generate the recovery codes. The plaintext is returned to the user ONCE
        // here; only bcrypt hashes are stored, so the server can never reveal them
        // again (same reasoning as user passwords).
        const plainCodes = Array.from({ length: RECOVERY_CODE_COUNT }, generateRecoveryCode);
        const hashedCodes = await Promise.all(plainCodes.map((c) => bcrypt.hash(c, 10)));

        await prisma.$transaction([
            prisma.twoFactorAuth.update({
                where: { userId },
                data: { isEnabled: true },
            }),
            prisma.recoveryCode.createMany({
                data: hashedCodes.map((code) => ({ twoFactorAuthId: record.id, code })),
            }),
        ]);

        return { message: "2FA enabled successfully", recoveryCodes: plainCodes };
    }

    // Turn 2FA off for the current user.
    async function disableTwoFactor(userId: number) {
        const record = await prisma.twoFactorAuth.findUnique({ where: { userId } });
        if (!record) {
            throw new ServiceError(400, { error: "2FA is not set up" });
        }

        // Remove recovery codes first to satisfy the foreign key, then the record.
        await prisma.recoveryCode.deleteMany({ where: { twoFactorAuthId: record.id } });
        await prisma.twoFactorAuth.delete({ where: { userId } });

        return { message: "2FA disabled successfully" };
    }

    return {
        twoFactorStatus,
        setupTwoFactor,
        enableTwoFactor,
        disableTwoFactor,
    };
}
