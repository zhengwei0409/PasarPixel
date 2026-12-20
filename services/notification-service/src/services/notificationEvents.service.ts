import type { NotificationType } from "@pasarpixel/notification-client";
import { prisma as db } from "../lib/prisma";
import { sendEmail as deliver } from "../lib/resend";
import type {
    UserRegisteredEvent,
    PasswordResetEvent,
    SellerApprovedEvent,
    SellerRejectedEvent,
    SellerRevokedEvent,
    SellerReinstatedEvent,
    AssetApprovedEvent,
    AssetRejectedEvent,
    AssetRemovedEvent,
    OrderPaidEvent,
    AssetSoldEvent,
    ReviewReceivedEvent,
    UserDeletedEvent,
} from "../../../../shared/types/events";

export function notificationEventsService(prisma = db, sendEmail = deliver) {
    async function notify(
        { userId, email }: { userId: number; email: string },
        type: NotificationType, title: string, body: string, html: string,
    ) {
        try {
            await sendEmail({ to: email, subject: title, html });
        } catch (error) {
            console.error("Email delivery failed, continuing with in-app notification for", userId, error);
        }
        await prisma.notification.create({ data: { userId, type, title, body } });
    }

    async function userRegistered(event: UserRegisteredEvent) {
        const title = 'Welcome to PasarPixel';
        const body = `Hi ${event.name}, welcome to PasarPixel! Start exploring digital assets now.`;

        await notify(event, 'WELCOME', title, body, `<p>Hi ${event.name},</p><p>Welcome to PasarPixel! Start exploring digital assets now.</p>`);
    }

    async function passwordReset(event: PasswordResetEvent) {
        const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${event.resetToken}`;

        await sendEmail({
            to: event.email,
            subject: 'Reset your password',
            html: `
                <p>You requested a password reset.</p>
                <p><a href="${resetUrl}">Click here to reset your password</a></p>
                <p>This link expires in 1 hour. If you did not request this, ignore this email.</p>
            `,
        });
    }

    async function sellerApproved(event: SellerApprovedEvent) {
        const title = 'Your seller application is approved';
        const body = `Congratulations! Your store "${event.storeName}" has been approved. You can now start listing assets on PasarPixel.`;

        await notify(event, 'SELLER_APPROVED', title, body, `
                    <p>Congratulations!</p>
                    <p>Your store <strong>${event.storeName}</strong> has been approved on PasarPixel.</p>
                    <p>You can now start listing your digital assets for sale.</p>
                `);
    }

    async function sellerRejected(event: SellerRejectedEvent) {
        const title = 'Your seller application was rejected';
        const noteLine = event.adminNote ? `Reason: ${event.adminNote}` : '';
        const body = `We're sorry — your seller application for "${event.storeName}" was rejected. ${noteLine}`.trim();

        await notify(event, 'SELLER_REJECTED', title, body, `
                    <p>We're sorry — your seller application for <strong>${event.storeName}</strong> was rejected.</p>
                    ${event.adminNote ? `<p><strong>Reason:</strong> ${event.adminNote}</p>` : ''}
                    <p>You may submit a new application after addressing the feedback.</p>
                `);
    }

    async function sellerRevoked(event: SellerRevokedEvent) {
        const title = 'Your seller role has been revoked';
        const body = `Your seller role for store "${event.storeName}" has been revoked by an admin. Reason: ${event.adminNote}. Your published listings are now hidden from the marketplace.`;

        await notify(event, 'SELLER_REVOKED', title, body, `
                    <p>Your seller role for store <strong>${event.storeName}</strong> has been revoked by an admin on PasarPixel.</p>
                    <p><strong>Reason:</strong> ${event.adminNote}</p>
                    <p>Your published listings are now hidden from the marketplace.</p>
                    <p>If you believe this was a mistake, please contact support.</p>
                `);
    }

    async function sellerReinstated(event: SellerReinstatedEvent) {
        const title = 'Your seller role has been reinstated';
        const body = `Good news! Your seller role for store "${event.storeName}" has been reinstated. Your listings are live on the marketplace again.`;

        await notify(event, 'SELLER_REINSTATED', title, body, `
                    <p>Good news!</p>
                    <p>Your seller role for store <strong>${event.storeName}</strong> has been reinstated on PasarPixel.</p>
                    <p>Your listings are live on the marketplace again.</p>
                `);
    }

    async function assetApproved(event: AssetApprovedEvent) {
        await prisma.notification.create({
            data: {
                userId: event.sellerId,
                type: 'ASSET_APPROVED',
                title: 'Your asset is approved',
                body: `Your asset "${event.assetTitle}" has been approved and is now live on PasarPixel.`,
            },
        });
    }

    async function assetRejected(event: AssetRejectedEvent) {
        const reasonLine = event.rejectionReason ? ` Reason: ${event.rejectionReason}` : '';

        await prisma.notification.create({
            data: {
                userId: event.sellerId,
                type: 'ASSET_REJECTED',
                title: 'Your asset was rejected',
                body: `Your asset "${event.assetTitle}" was rejected.${reasonLine}`,
            },
        });
    }

    async function assetRemoved(event: AssetRemovedEvent) {
        const reasonSuffix = event.reason ? ` Reason: ${event.reason}` : '';

        await prisma.notification.create({
            data: {
                userId: event.sellerId,
                type: 'ASSET_REMOVED',
                title: 'Your asset was taken down',
                body: `Your asset "${event.assetTitle}" has been taken down and is no longer listed on PasarPixel.${reasonSuffix}`,
            },
        });
    }

    async function orderPaid(event: OrderPaidEvent) {
        const itemLabel = event.itemCount === 1 ? 'item' : 'items';

        await prisma.notification.create({
            data: {
                userId: event.buyerId,
                type: 'ORDER_PAID',
                title: 'Payment successful',
                body: `Your order #${event.orderId} with ${event.itemCount} ${itemLabel} has been paid. You can now download your assets.`,
            },
        });
    }

    async function assetSold(event: AssetSoldEvent) {
        await prisma.notification.create({
            data: {
                userId: event.sellerId,
                type: 'ASSET_SOLD',
                title: 'You made a sale',
                body: `Your asset "${event.assetTitle}" was sold in order #${event.orderId}.`,
            },
        });
    }

    async function reviewReceived(event: ReviewReceivedEvent) {
        await prisma.notification.create({
            data: {
                userId: event.sellerId,
                type: 'REVIEW_RECEIVED',
                title: 'New review on your asset',
                body: `Your asset "${event.assetTitle}" received a ${event.rating}-star review.`,
            },
        });
    }

    async function userDeleted(event: UserDeletedEvent) {
        await prisma.notification.deleteMany({ where: { userId: event.userId } });
    }

    return {
        userRegistered,
        passwordReset,
        sellerApproved,
        sellerRejected,
        sellerRevoked,
        sellerReinstated,
        assetApproved,
        assetRejected,
        assetRemoved,
        orderPaid,
        assetSold,
        reviewReceived,
        userDeleted
    };
}
