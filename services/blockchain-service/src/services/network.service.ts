import type { PrismaClient } from "@pasarpixel/blockchain-client";

export function networkService(db: PrismaClient) {
    return {
        check: () => db.$queryRaw`SELECT 1`,
        metadata: (hash: string) => db.nftMetadata.findUnique({ where: { hash } }),
    };
}
