// Only these expected failures may be exposed to API clients.
export class ServiceError extends Error {
    constructor(
        readonly status: number,
        readonly details?: { error?: string; code?: string; attemptsRemaining?: number; lockedUntil?: Date; valid?: boolean },
    ) {
        super(details?.error ?? "Request failed");
    }
}
