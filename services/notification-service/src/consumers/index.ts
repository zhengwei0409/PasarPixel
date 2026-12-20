import { getRabbitChannel } from "../lib/rabbitmq";
import { notificationEventsService } from "../services/notificationEvents.service";
import { startAccountModerationConsumer } from "./accountModeration";
import {
    EXCHANGE_USER_REGISTERED,
    EXCHANGE_PASSWORD_RESET,
    EXCHANGE_SELLER_APPROVED,
    EXCHANGE_SELLER_REJECTED,
    EXCHANGE_SELLER_REVOKED,
    EXCHANGE_SELLER_REINSTATED,
    EXCHANGE_ASSET_APPROVED,
    EXCHANGE_ASSET_REJECTED,
    EXCHANGE_ASSET_REMOVED,
    EXCHANGE_ORDER_PAID,
    EXCHANGE_ASSET_SOLD,
    EXCHANGE_REVIEW_RECEIVED,
    EXCHANGE_USER_DELETED
} from "../../../../shared/utils/messaging";

export async function startConsumers() {
    const channel = await getRabbitChannel();
    const handlers = notificationEventsService();

    async function subscribe<T>(exchange: string, queue: string, handle: (event: T) => Promise<void>) {
        await channel.assertExchange(exchange, "fanout", { durable: true });
        await channel.assertQueue(queue, { durable: true });
        await channel.bindQueue(queue, exchange, "");
        await channel.consume(queue, async (message) => {
            if (!message) return;
            try {
                await handle(JSON.parse(message.content.toString()));
                channel.ack(message);
            } catch (error) {
                console.error("Failed to process", exchange, error);
                channel.nack(message, false, false);
            }
        });
    }

    await subscribe(EXCHANGE_USER_REGISTERED, "user.registered.notification", handlers.userRegistered);
    await subscribe(EXCHANGE_PASSWORD_RESET, "password.reset.notification", handlers.passwordReset);
    await subscribe(EXCHANGE_SELLER_APPROVED, "seller.approved.notification", handlers.sellerApproved);
    await subscribe(EXCHANGE_SELLER_REJECTED, "seller.rejected.notification", handlers.sellerRejected);
    await subscribe(EXCHANGE_SELLER_REVOKED, "seller.revoked.notification", handlers.sellerRevoked);
    await subscribe(EXCHANGE_SELLER_REINSTATED, "seller.reinstated.notification", handlers.sellerReinstated);
    await subscribe(EXCHANGE_ASSET_APPROVED, "asset.approved.notification", handlers.assetApproved);
    await subscribe(EXCHANGE_ASSET_REJECTED, "asset.rejected.notification", handlers.assetRejected);
    await subscribe(EXCHANGE_ASSET_REMOVED, "asset.removed.notification", handlers.assetRemoved);
    await subscribe(EXCHANGE_ORDER_PAID, "order.paid.notification", handlers.orderPaid);
    await subscribe(EXCHANGE_ASSET_SOLD, "asset.sold.notification", handlers.assetSold);
    await subscribe(EXCHANGE_REVIEW_RECEIVED, "review.received.notification", handlers.reviewReceived);
    await subscribe(EXCHANGE_USER_DELETED, "user.deleted.notification", handlers.userDeleted);
    await startAccountModerationConsumer();
}
