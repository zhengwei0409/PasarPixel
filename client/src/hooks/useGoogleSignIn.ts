import { useMutation } from "@tanstack/react-query";

export function useGoogleSignIn() {
    return useMutation({
        mutationFn: async () => {
            const api = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");
            const url = new URL(`${api}/auth/google`, window.location.href);

            // The same-origin gateway can report an outage without leaving the page.
            // Cross-origin OAuth must still use a top-level redirect to work with custom gateways.
            if (url.origin === window.location.origin) {
                const controller = new AbortController();
                const timeout = window.setTimeout(() => controller.abort(), 15_000);
                try {
                    const response = await fetch(url, {
                        redirect: "manual",
                        cache: "no-store",
                        signal: controller.signal,
                    });
                    if (response.type !== "opaqueredirect") throw new Error("Google sign-in unavailable");
                } finally {
                    window.clearTimeout(timeout);
                }
            }

            window.location.assign(url.href);
        },
    });
}
