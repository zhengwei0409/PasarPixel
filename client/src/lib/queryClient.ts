import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            networkMode: "always",
            refetchOnReconnect: true,
            staleTime: 1000 * 60,
            retry: 1,
            refetchOnWindowFocus: false,
        },
        mutations: {
            // Show offline errors immediately and let the user decide when to retry.
            networkMode: "always",
        },
    },
});
