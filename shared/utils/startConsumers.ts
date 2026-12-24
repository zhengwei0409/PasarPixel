const networkErrors = new Set([
    "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "EAI_AGAIN", "ENOTFOUND", "EHOSTUNREACH", "ENETUNREACH",
]);

// Docker may restart the services before RabbitMQ opens its listener.
// Only retry the initial channel lookup. Replaying partial subscriptions
// could register multiple consumers for the same queue.
export async function startWhenConnected(
    getChannel: () => Promise<unknown>,
    subscribe: () => Promise<void>,
    wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)),
): Promise<void> {
    let delay = 1000;
    for (;;) {
        try {
            await getChannel();
            break;
        } catch (error) {
            const code = (error as NodeJS.ErrnoException | null)?.code;
            // amqplib emits a plain Error when a starting broker closes the socket.
            const closed = error instanceof Error && error.message === "Socket closed abruptly during opening handshake";
            if (!closed && !networkErrors.has(code ?? "")) throw error;
            console.warn(`RabbitMQ unavailable (${code ?? "handshake closed"}). Retrying in ${delay / 1000}s.`);
            await wait(delay);
            delay = Math.min(delay * 2, 30000);
        }
    }
    await subscribe();
}
