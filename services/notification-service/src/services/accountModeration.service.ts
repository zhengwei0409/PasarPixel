import { prisma } from "../lib/prisma";
import type { AccountModerationEvent } from "../../../../shared/types/events";

export async function recordAccountModeration(event: AccountModerationEvent) {
    const title = event.suspended ? "Your account has been suspended" : "Your account has been unsuspended";
    await prisma.notification.createMany({
        data: [{
            userId: event.userId,
            accountModerationId: event.id,
            type: event.suspended ? "ACCOUNT_SUSPENDED" : "ACCOUNT_UNSUSPENDED",
            title,
            body: `Reason: ${event.reason}`,
            createdAt: new Date(event.createdAt),
        }],
        skipDuplicates: true,
    });
}
