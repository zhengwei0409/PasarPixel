import { useRef, useState } from "react";

/** Page a filtered collection without losing the full set used for counts and actions. */
export function useCollectionPage<T>(items: readonly T[], pageSize: number) {
    const [requestedPage, setRequestedPage] = useState(1);
    const heading = useRef<HTMLHeadingElement>(null);
    const page = Math.min(requestedPage, Math.max(1, Math.ceil(items.length / pageSize)));
    const start = (page - 1) * pageSize;

    function setPage(next: number) {
        setRequestedPage(next);
        heading.current?.focus({ preventScroll: true });
        heading.current?.scrollIntoView({ block: "start" });
    }

    return {
        heading,
        pageItems: items.slice(start, start + pageSize),
        pagination: { page, pageSize, total: items.length, setPage },
        resetPage: () => setRequestedPage(1),
    };
}
