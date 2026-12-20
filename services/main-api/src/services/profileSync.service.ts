import type { UserRegisteredEvent } from '../../../../shared/types/events';
import { prisma as db } from '../lib/prisma';

export function profileSyncService(prisma = db) {
  return async function syncProfile(event: UserRegisteredEvent) {
    await prisma.userProfile.upsert({
      where: { userId: event.userId },
      update: { email: event.email },
      create: {
        userId: event.userId,
        name: event.name,
        email: event.email,
      },
    });
  };
}
