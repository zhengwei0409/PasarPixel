import { ChevronLeft, ChevronRight } from "lucide-react";

const buttonClass = "home-focus inline-flex min-w-8 h-8 cursor-pointer items-center justify-center rounded-full px-1 text-muted-foreground enabled:hover:bg-muted enabled:hover:text-brand-link aria-[current=page]:bg-primary aria-[current=page]:text-white disabled:cursor-default disabled:opacity-40 sm:h-10 sm:min-w-10";

export default function Pagination({ title, total, page, pageSize, setPage, disabled }: {
    title: string; total: number; page: number; pageSize: number; setPage: (page: number) => void; disabled?: boolean;
}) {
    const totalPages = Math.ceil(total / pageSize);
    if (totalPages <= 1 && page === 1) return null;
    const pageNumbers = Array.from(new Set([1, page - 1, page, page + 1, totalPages]))
        .filter((number) => number >= 1 && number <= totalPages).sort((a, b) => a - b);
    return (
        <nav aria-label={`${title} pagination`} className="market-pagination mt-6 flex flex-wrap items-center justify-center gap-1 max-[23rem]:gap-0 sm:mt-10">
            <button type="button" className={buttonClass} aria-label="Previous page" disabled={disabled || page <= 1} onClick={() => setPage(Math.min(page - 1, totalPages))}><ChevronLeft size={18} /></button>
            {pageNumbers.map((number, index) => <span key={number} className="flex items-center gap-1 max-[23rem]:gap-0">
                {index > 0 && number - pageNumbers[index - 1] > 1 && <span aria-hidden="true">…</span>}
                <button type="button" className={buttonClass} aria-label={`Page ${number}`} disabled={disabled} aria-current={number === page ? "page" : undefined} onClick={() => setPage(number)}>{number}</button>
            </span>)}
            <button type="button" className={buttonClass} aria-label="Next page" disabled={disabled || page >= totalPages} onClick={() => setPage(page + 1)}><ChevronRight size={18} /></button>
        </nav>
    );
}
