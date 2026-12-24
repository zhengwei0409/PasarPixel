export interface AuthUser {
    userId: number;
    email: string;
    roles: string[];
}

type SessionResult = { user: AuthUser } | { status: 401 | 403 | 503; error: string };

export async function verifySession(authServiceUrl: string, authorization: string): Promise<SessionResult> {
    // Retry only the read-only identity lookup, never the caller's mutation.
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const response = await fetch(`${authServiceUrl}/auth/me`, {
                headers: { authorization },
                signal: AbortSignal.timeout(5000),
                redirect: "error",
            });
            if (response.ok) {
                const user = await response.json();
                if (Number.isSafeInteger(user?.userId) && user.userId > 0 && typeof user.email === "string"
                    && Array.isArray(user.roles) && user.roles.every((role: unknown) => typeof role === "string")) {
                    return { user };
                }
                break;
            }
            await response.body?.cancel();
            if (response.status === 401) return { status: 401, error: "Invalid or expired token" };
            if (response.status === 403) return { status: 403, error: "Forbidden: insufficient role" };
            if (response.status < 500) break;
        } catch {
            // A transport failure cannot establish whether the token is invalid.
        }
        if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 250));
    }
    return { status: 503, error: "Unable to verify your session. Please try again." };
}
