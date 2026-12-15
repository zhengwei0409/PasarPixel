import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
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
    const itemClass = isScroller ? "flex shrink-0 snap-start" : "flex min-w-0";
    const assets = data?.items ?? [];
    const scroll = (direction: number) => {
        const scroller = scrollerRef.current;
        if (!scroller) return;
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        scroller.scrollBy({ left: direction * scroller.clientWidth * 0.8, behavior: reducedMotion ? "auto" : "smooth" });
    };

    return (
        <section aria-labelledby={headingId} className={cn("pt-5 pb-9 sm:pb-12", isScroller && "border-y border-[var(--home-line)] bg-[var(--home-tint)]")}>
            <div className="catalog-content">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 sm:mb-5">
                    <h2 id={headingId} className="text-2xl font-bold tracking-[-0.035em] sm:text-4xl">{title}</h2>
                    <Link to={`/marketplace?sort=${sort}`} className="home-link home-focus inline-flex min-h-11 items-center gap-1 rounded-sm text-sm font-semibold sm:gap-2 sm:text-base">
                        {isScroller ? "Browse new releases" : "Browse best sellers"}
                        <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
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
                                ? "home-release-list home-focus -mx-2 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-2 rounded-lg px-2 pt-2 pb-4 sm:gap-4"
                                : "grid grid-cols-2 gap-3 sm:gap-4 min-[56rem]:grid-cols-4",
                        )}
                    >
                        {isPending ? Array.from({ length: limit }, (_, index) => (
                            <div key={index} aria-hidden="true" className={cn(itemClass, "flex-col overflow-hidden rounded-xl border border-[var(--home-line)] bg-white")}>
                                <div className="aspect-[4/3] bg-[var(--home-tint)] motion-safe:animate-pulse" />
                                <div className="space-y-3 p-3"><div className="h-3 w-3/4 rounded bg-[var(--home-tint)]" /><div className="h-2 w-1/2 rounded bg-[var(--home-tint)]" /></div>
                            </div>
                        )) : assets.map((asset) => (
                            <div key={asset.id} className={itemClass}>
                                <AssetCard asset={asset} variant="home" />
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}
