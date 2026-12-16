import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const buttonClass = "home-focus inline-flex min-w-8 h-8 cursor-pointer items-center justify-center rounded-full px-1 text-muted-foreground enabled:hover:bg-muted enabled:hover:text-brand-link aria-[current=page]:bg-primary aria-[current=page]:text-white disabled:cursor-default disabled:opacity-40 sm:h-10 sm:min-w-10";

export default function Pagination({ title, total, page, pageSize, setPage, disabled }: {
    title: string; total: number; page: number; pageSize: number; setPage: (page: number) => void; disabled?: boolean;
}) {
    return <PageControls label={`${title} pagination`} page={page} totalPages={Math.ceil(total / pageSize)}
        setPage={setPage} disabled={disabled} className="market-pagination mt-6 sm:mt-10" />;
}

interface PageControlsProps {
    label: string;
    page: number;
    /** When hasMore is true, this is the last page in the loaded batch. */
    totalPages: number;
    hasMore?: boolean;
    setPage: (page: number) => void;
    disabled?: boolean;
    className?: string;
    scrollTarget?: string;
}

export function PageControls({ label, page, totalPages, hasMore, setPage, disabled, className = "", scrollTarget }: PageControlsProps) {
    const nav = useRef<HTMLElement>(null);
    const last = totalPages + (hasMore ? 1 : 0);
    if (last <= 1 && page === 1) return null;

    const candidates = [1, page - 1, page, page + 1];
    if (!hasMore) candidates.push(last);
    else if (page <= 3) candidates.push(2, 3, 4, 5);
    const pageNumbers = [...new Set(candidates)].filter((number) => number >= 1 && number <= last).sort((a, b) => a - b);

    function changePage(next: number) {
        if (next === page) return;
        if (scrollTarget) nav.current?.closest(scrollTarget)?.scrollIntoView({ block: "start" });
        setPage(next);
    }

    return (
        <nav ref={nav} aria-label={label} className={`flex max-w-full flex-wrap items-center justify-center gap-1 max-[23rem]:gap-0 ${className}`}>
            <button type="button" className={buttonClass} aria-label="Previous page" disabled={disabled || page <= 1} onClick={() => changePage(Math.max(1, Math.min(page - 1, last)))}><ChevronLeft size={18} aria-hidden="true" /></button>
            {pageNumbers.map((number, index) => <span key={number} className="flex items-center gap-1 max-[23rem]:gap-0">
                {index > 0 && number - pageNumbers[index - 1] > 1 && <span aria-hidden="true">…</span>}
                <button type="button" className={buttonClass} aria-label={`Page ${number}`} disabled={disabled} aria-current={number === page ? "page" : undefined} onClick={() => changePage(number)}>{number}</button>
            </span>)}
            {hasMore && pageNumbers[pageNumbers.length - 1] < last && <span aria-hidden="true">…</span>}
            <button type="button" className={buttonClass} aria-label="Next page" disabled={disabled || page >= last} onClick={() => changePage(page + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
        </nav>
    );
}
