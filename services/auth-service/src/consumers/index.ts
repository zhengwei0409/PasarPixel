import { accountEventsService } from '../services/accountEvents.service';
import { getRabbitChannel } from '../lib/rabbitmq';
import { SellerApprovedEvent, SellerRevokedEvent, SellerReinstatedEvent, UserDeletedEvent } from '../../../../shared/types/events';
import { EXCHANGE_SELLER_APPROVED, EXCHANGE_SELLER_REVOKED, EXCHANGE_SELLER_REINSTATED, EXCHANGE_USER_DELETED } from '../../../../shared/utils/messaging';

const APPROVED_QUEUE = 'seller.approved.auth';
const REVOKED_QUEUE = 'seller.revoked.auth';
const REINSTATED_QUEUE = 'seller.reinstated.auth';
const USER_DELETED_QUEUE = 'user.deleted.auth';

export async function startConsumer(): Promise<void> {
    const accounts = accountEventsService();
    const channel = await getRabbitChannel();

    async function subscribeSeller(queue: string, exchange: string, enabled: boolean) {
        await channel.assertExchange(exchange, 'fanout', { durable: true });
        await channel.assertQueue(queue, { durable: true });
        await channel.bindQueue(queue, exchange, '');
        channel.consume(queue, async (msg) => {
            if (!msg) return;
            const event: SellerApprovedEvent | SellerRevokedEvent | SellerReinstatedEvent = JSON.parse(msg.content.toString());
            if (!await accounts.setSellerRole(event.userId, enabled)) {
                console.error('SELLER role not found in DB');
                channel.nack(msg, false, false);
                return;
            }
            channel.ack(msg);
            console.log(`Processed ${exchange} for user ${event.userId}`);
        });
    }

    await subscribeSeller(APPROVED_QUEUE, EXCHANGE_SELLER_APPROVED, true);
    await subscribeSeller(REVOKED_QUEUE, EXCHANGE_SELLER_REVOKED, false);
    await subscribeSeller(REINSTATED_QUEUE, EXCHANGE_SELLER_REINSTATED, true);

    // user.deleted -> delete the account and everything tied to it
    await channel.assertExchange(EXCHANGE_USER_DELETED, 'fanout', { durable: true });
    await channel.assertQueue(USER_DELETED_QUEUE, { durable: true });
    await channel.bindQueue(USER_DELETED_QUEUE, EXCHANGE_USER_DELETED, '');

    channel.consume(USER_DELETED_QUEUE, async (msg) => {
        if (!msg) return;

        try {
            const event: UserDeletedEvent = JSON.parse(msg.content.toString());

            const deleted = await accounts.deleteAccount(event);
            channel.ack(msg);
            if (deleted) console.log(`Deleted account for user ${event.userId}`);
            else console.warn(`Skipped deletion of admin account ${event.userId}`);
        } catch (err) {
            console.error('Failed to process user.deleted:', err);
            channel.nack(msg, false, false);
        }
    });

    console.log(`Auth-service consumer listening on queues: ${APPROVED_QUEUE}, ${REVOKED_QUEUE}, ${REINSTATED_QUEUE}, ${USER_DELETED_QUEUE}`);
}
