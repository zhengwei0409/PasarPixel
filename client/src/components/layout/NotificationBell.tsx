import { useEffect, useRef, useState } from "react";
import { Popover } from "radix-ui";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    useNotifications,
    useUnreadCount,
    useMarkAsRead,
    useMarkAllAsRead,
} from "@/hooks/useNotifications";
import type { Notification } from "@/types/notification";

function formatTime(iso: string): string {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60_000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(iso).toLocaleDateString();
}

export default function NotificationBell() {
    // Keep notifications read during this visit highlighted, including later pages.
    const [openedAt, setOpenedAt] = useState<number | null>(null);
    const open = openedAt !== null;
    const readOnOpen = useRef(false);
    const focusIndex = useRef<number | null>(null);
    const [expandedId, setExpandedId] = useState<Notification["id"] | null>(null);

    const { data: unreadCount = 0 } = useUnreadCount();
    const {
        data: notifications, isLoading, isError, isFetching, refetch,
        hasNextPage, fetchNextPage, isFetchingNextPage, isFetchNextPageError,
    } = useNotifications(open);
    const markAsRead = useMarkAsRead();
    const markAllAsRead = useMarkAllAsRead();

    useEffect(() => {
        if (!open || !readOnOpen.current || isFetching || isError || !notifications) return;

        // Only process the first successful load. Later arrivals stay unread.
        readOnOpen.current = false;
        if (!markAllAsRead.isPending && (unreadCount > 0 || notifications.some((n) => !n.readAt))) {
            markAllAsRead.mutate();
        }
    }, [open, isFetching, isError, notifications, unreadCount, markAllAsRead]);

    const handleClickNotification = (n: Notification) => {
        if (!n.readAt && !markAllAsRead.isPending) markAsRead.mutate(n.id);
        setExpandedId((prev) => (prev === n.id ? null : n.id));
    };

    const badge = unreadCount > 9 ? "9+" : String(unreadCount);

    return (
        <Popover.Root open={open} onOpenChange={(value) => {
            focusIndex.current = null;
            readOnOpen.current = value;
            setOpenedAt(value ? Date.now() : null);
        }}>
            <Popover.Trigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    className="relative size-10 rounded-full text-[var(--nav-accent)] hover:bg-[var(--nav-hover)] hover:text-[var(--nav-action)] data-[state=open]:bg-[var(--nav-hover)] focus-visible:ring-[var(--nav-focus)] motion-reduce:transition-none"
                    aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
                >
                    <Bell className="size-[18px]" aria-hidden="true" />
                    {unreadCount > 0 && (
                        <span aria-hidden="true" className="absolute top-0 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-medium text-white ring-2 ring-[var(--nav-surface)]">
                            {badge}
                        </span>
                    )}
                </Button>
            </Popover.Trigger>

            <Popover.Portal>
                <Popover.Content align="end" sideOffset={12} collisionPadding={16} aria-label="Notifications" className="site-navbar-theme z-50 w-[360px] max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--nav-line)] bg-[var(--nav-surface)] text-[var(--nav-ink)] shadow-[0_12px_40px_-12px_rgba(37,40,35,0.2)] outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1 data-[state=open]:duration-150 motion-reduce:animate-none">
                    <h3 className="border-b border-[var(--nav-line)] p-4 text-sm font-medium">Notifications</h3>

                    {(markAsRead.isError || markAllAsRead.isError) && (
                        <p role="alert" className="px-4 py-2 text-sm text-destructive">
                            Couldn’t update read status. Reopen notifications to retry.
                        </p>
                    )}
                    <div className="max-h-[min(400px,60dvh)] overflow-y-auto overscroll-contain rounded-b-xl">
                        {isLoading ? (
                            <p className="px-4 py-8 text-center text-sm text-[var(--nav-muted)]">
                                Loading...
                            </p>
                        ) : isError && !notifications ? (
                            <div role="alert" className="space-y-3 px-4 py-8 text-center text-sm">
                                <p>Notifications couldn’t load.</p>
                                <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>Try again</Button>
                            </div>
                        ) : !notifications?.length ? (
                            <p className="px-4 py-8 text-center text-sm text-[var(--nav-muted)]">
                                No notifications yet
                            </p>
                        ) : (
                            notifications.map((n, index) => (
                                <button
                                    key={n.id}
                                    ref={(button) => {
                                        if (button && focusIndex.current === index) {
                                            focusIndex.current = null;
                                            button.focus();
                                        }
                                    }}
                                    onClick={() => handleClickNotification(n)}
                                    aria-expanded={expandedId === n.id}
                                    className={`w-full cursor-pointer border-b border-[var(--nav-line)] px-4 py-4 text-left transition-colors last:border-b-0 hover:bg-[var(--nav-tint)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--nav-focus)] motion-reduce:transition-none ${
                                        !n.readAt || (openedAt !== null && Date.parse(n.readAt) >= openedAt)
                                            ? "bg-[var(--nav-unread)]"
                                            : "bg-[var(--nav-surface)]"
                                    }`}
                                >
                                    <p className="text-sm font-medium">{n.title}</p>
                                    <p
                                        className={`mt-1 text-xs leading-relaxed text-[var(--nav-muted)] ${
                                            expandedId === n.id ? "whitespace-pre-wrap" : "line-clamp-2"
                                        }`}
                                    >
                                        {n.body}
                                    </p>
                                    <p className="mt-2 text-[11px] text-[var(--nav-muted)]">
                                        {formatTime(n.createdAt)}
                                    </p>
                                </button>
                            ))
                        )}
                        {hasNextPage && (
                            <div className="space-y-2 p-3 text-center">
                                {isFetchNextPageError && <p role="alert" className="text-sm text-destructive">Older notifications couldn’t load.</p>}
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="h-10 w-full rounded-full bg-[var(--nav-tint)] font-semibold text-brand-link hover:bg-brand-lavender/60 hover:text-brand-link"
                                    disabled={isFetching}
                                    onClick={(event) => {
                                        // Keyboard users can continue reading from the first new entry.
                                        focusIndex.current = event.detail === 0 ? notifications?.length ?? 0 : null;
                                        void fetchNextPage({ cancelRefetch: false });
                                    }}
                                >
                                    {isFetchingNextPage ? "Loading…" : isFetchNextPageError ? "Try again" : "Load more"}
                                </Button>
                            </div>
                        )}
                        <span role="status" className="sr-only">
                            {notifications?.length ? `${notifications.length} notifications loaded` : ""}
                        </span>
                    </div>
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
}
