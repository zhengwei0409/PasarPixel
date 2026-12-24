import { useInfiniteQuery, useQuery, useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import {
    listNotifications,
    getUnreadCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
} from "../services/notificationService";

function combineNotifications({ pages }: InfiniteData<Awaited<ReturnType<typeof listNotifications>>>) {
    // New arrivals can shift the offset between requests and repeat an entry.
    const items = pages.flatMap((page) => page.items);
    return Array.from(new Map(items.map((item) => [item.id, item])).values());
}

export function useNotifications(enabled: boolean = true) {
    return useInfiniteQuery({
        queryKey: ["notifications", "list"],
        initialPageParam: 0,
        queryFn: ({ pageParam, signal }) => listNotifications(pageParam, signal),
        getNextPageParam: (page) => page.nextOffset,
        select: combineNotifications,
        staleTime: 0,
        enabled,
    });
}

export function useUnreadCount() {
    return useQuery({
        queryKey: ["notifications", "unread-count"],
        queryFn: getUnreadCount,
        refetchInterval: 30_000,
    });
}

export function useMarkAsRead() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: markNotificationAsRead,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["notifications"] });
        },
    });
}

export function useMarkAllAsRead() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: markAllNotificationsAsRead,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["notifications"] });
        },
    });
}
