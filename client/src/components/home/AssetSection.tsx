import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import AssetCard from "@/components/marketplace/AssetCard";
import { Button } from "@/components/ui/button";
import type { useBrowseAssets } from "@/hooks/useAsset";
import { cn } from "@/lib/utils";
import type { BrowseSort } from "@/types/asset";

interface AssetSectionProps {
    title: string;
    sort: BrowseSort;
    layout: "grid" | "scroller";
    limit: number;
    query: ReturnType<typeof useBrowseAssets>;
}

export default function AssetSection({ title, sort, layout, limit, query }: AssetSectionProps) {
    const { data, isPending, isError, refetch } = query;
    const scrollerRef = useRef<HTMLDivElement>(null);
    const headingId = `home-${sort}`;
    const listId = `${headingId}-list`;
    const isScroller = layout === "scroller";
    const assets = data?.items ?? [];
    const scroll = (direction: number) => {
        const scroller = scrollerRef.current;
        if (!scroller) return;
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        scroller.scrollBy({ left: direction * scroller.clientWidth * 0.8, behavior: reducedMotion ? "auto" : "smooth" });
    };

    return (
        <section aria-labelledby={headingId} className={cn("py-9 sm:py-12", isScroller && "border-y border-[var(--home-line)] bg-[var(--home-tint)]")}>
            <div className="home-content">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-5 sm:mb-6">
                    <h2 id={headingId} className="text-3xl font-bold tracking-[-0.035em] sm:text-4xl">{title}</h2>
                    <div className="flex items-center gap-4">
                        <Link to={`/marketplace?sort=${sort}`} className="home-link home-focus inline-flex min-h-11 items-center gap-2 rounded-sm text-base font-semibold">
                            {isScroller ? "Browse new releases" : "Browse best sellers"}
                            <ArrowRight className="size-4" aria-hidden="true" />
                        </Link>
                        {isScroller && assets.length > 1 && (
                            <div className="hidden items-center gap-2 md:flex">
                                <Button variant="outline" size="icon" onClick={() => scroll(-1)} aria-label="Scroll new releases left" aria-controls={listId} className="home-focus size-11 border-[var(--home-control-line)] bg-white text-[var(--home-accent)] hover:bg-[var(--home-canvas)]"><ChevronLeft className="size-5" aria-hidden="true" /></Button>
                                <Button variant="outline" size="icon" onClick={() => scroll(1)} aria-label="Scroll new releases right" aria-controls={listId} className="home-focus size-11 border-[var(--home-control-line)] bg-white text-[var(--home-accent)] hover:bg-[var(--home-canvas)]"><ChevronRight className="size-5" aria-hidden="true" /></Button>
                            </div>
                        )}
                    </div>
                </div>

                {isPending && <p role="status" className="sr-only">Loading {title.toLowerCase()} assets…</p>}
                {isError && !assets.length ? (
                    <div role="alert" className="rounded-xl border border-[var(--home-line)] bg-white p-7 text-[var(--home-muted)]">
                        <p>We couldn’t load these listings.</p>
                        <Button variant="outline" onClick={() => { void refetch(); }} className="home-focus mt-3 h-11 border-[var(--home-control-line)] text-[var(--home-accent)]">Try again</Button>
                    </div>
                ) : !isPending && !assets.length ? (
                    <p className="rounded-xl border border-[var(--home-line)] bg-white p-7 text-[var(--home-muted)]">
                        {isScroller ? "No new listings yet." : "No best sellers yet."}
                    </p>
                ) : (
                    <div
                        id={listId}
                        ref={scrollerRef}
                        role={isScroller ? "region" : undefined}
                        aria-label={isScroller ? "New releases carousel" : undefined}
                        aria-busy={isPending}
                        tabIndex={isScroller && !isPending ? 0 : undefined}
                        onKeyDown={isScroller ? (event) => {
                            if (event.target !== event.currentTarget) return;
                            if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                                event.preventDefault();
                                scroll(event.key === "ArrowRight" ? 1 : -1);
                            }
                        } : undefined}
                        className={cn(
                            isScroller
                                ? "home-release-list home-focus flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-2 rounded-lg px-2 pt-2 pb-4"
                                : "grid gap-5 sm:grid-cols-2 sm:gap-6",
                        )}
                    >
                        {isPending ? Array.from({ length: isScroller ? 5 : limit }, (_, index) => (
                            <div key={index} aria-hidden="true" className={cn("overflow-hidden rounded-xl border border-[var(--home-line)] bg-white", isScroller && "w-60 shrink-0")}>
                                <div className={cn("bg-[var(--home-tint)] motion-safe:animate-pulse", isScroller ? "aspect-[4/3]" : "aspect-[16/9]")} />
                                <div className="space-y-3 p-5"><div className="h-3 w-3/4 rounded bg-[var(--home-tint)]" /><div className="h-2 w-1/2 rounded bg-[var(--home-tint)]" /></div>
                            </div>
                        )) : assets.map((asset) => (
                            <div key={asset.id} className={isScroller ? "flex w-[min(16rem,82%)] shrink-0 snap-start" : "min-w-0"}>
                                <AssetCard asset={asset} variant={isScroller ? "compact" : "featured"} catalog />
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}
