import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight, LayoutGrid, List, Search, Shapes, X } from "lucide-react";
import { useQueries } from "@tanstack/react-query";
import { browseAssetOptions } from "@/hooks/useAsset";
import { useDebounce } from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { CATEGORIES } from "@/lib/catalogCategories";
import { categoryParams, groupsFor, readFilters } from "@/lib/marketplaceFilters";
import FilterDrawer from "@/components/marketplace/FilterDrawer";
import CatalogSearch from "@/components/marketplace/CatalogSearch";
import AssetCard from "@/components/marketplace/AssetCard";
import AudioAssetRow from "@/components/marketplace/AudioAssetRow";
import FontAssetRow from "@/components/marketplace/FontAssetRow";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { BrowseSort } from "@/types/asset";
import "./MarketplacePage.css";

const CATEGORY_TABS = [{ value: "ALL", label: "All assets", icon: Shapes }, ...CATEGORIES];
const SORT_OPTIONS: { value: BrowseSort; label: string }[] = [
    { value: "newest", label: "Newest" },
    { value: "best_selling", label: "Best selling" },
    { value: "price_asc", label: "Price: Low to High" },
    { value: "price_desc", label: "Price: High to Low" },
];
const PAGE_SIZE = 16;
const CARD_PREVIEW_SIZE = 8;
const ROW_PREVIEW_SIZE = 4;

function CategoryNav({ current, search }: { current: string; search: URLSearchParams }) {
    const rail = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const container = rail.current;
        const active = container?.querySelector<HTMLElement>('[aria-current="page"]');
        if (container && active) {
            container.scrollLeft = active.offsetLeft - (container.clientWidth - active.offsetWidth) / 2;
        }
    }, [current]);

    return (
        <nav aria-label="Asset categories" className="sticky top-[73px] z-30 border-b bg-background">
            <div className="catalog-content">
                <div ref={rail} className="market-categories">
                    {CATEGORY_TABS.map(({ value, label, icon: Icon }) => (
                        <Link key={value} to={{ search: categoryParams(search, value).toString() || "?" }}
                            aria-current={current === value ? "page" : undefined}
                            className="home-category home-focus flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-brand-link lg:text-base">
                            <Icon className="size-5 text-primary lg:size-6" strokeWidth={1.75} aria-hidden="true" />
                            {label}
                        </Link>
                    ))}
                </div>
            </div>
        </nav>
    );
}

export default function MarketplacePage() {
    const [search, setSearch] = useSearchParams();
    const keyword = search.get("keyword") ?? "";
    const term = useDebounce(keyword.trim(), 300);
    const selected = CATEGORIES.find(({ value }) => search.get("category") === value);
    const categories = selected ? [selected] : CATEGORIES;
    const groups = groupsFor(selected?.value);
    const { filters, chips } = readFilters(search, groups);
    const sort = SORT_OPTIONS.find(({ value }) => value === search.get("sort"))?.value ?? "newest";
    const list = search.get("view") === "list";
    const requestedPage = Number(search.get("page"));
    const page = selected && Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const resultsRef = useRef<HTMLElement>(null);
    useEffect(() => {
        // Switching a sticky tab or following "View all" should reveal the first result.
        const results = resultsRef.current;
        if (results && results.getBoundingClientRect().top < 144) {
            results.scrollIntoView({ block: "start" });
        }
    }, [selected]);

    const queries = useQueries({
        queries: categories.map(({ value }) => {
            const rows = value === "FONT" || value === "SOUND_EFFECT";
            return browseAssetOptions({
                ...filters, category: value, sort, page,
                pageSize: selected ? PAGE_SIZE : rows ? ROW_PREVIEW_SIZE : CARD_PREVIEW_SIZE,
                ...(term ? { keyword: term } : {}),
            });
        }),
    });
    const total = queries.reduce((sum, query) => sum + (query.data?.total ?? 0), 0);
    const loading = queries.some((query) => query.isPending);
    const failed = queries.some((query) => query.isError && !query.data);
    const allFailed = queries.every((query) => query.isError && !query.data);
    const empty = !loading && !failed && total === 0;

    function apply(next: URLSearchParams) {
        next.delete("page");
        setSearch(next, { replace: true });
    }

    function change(key: string, value: string) {
        const next = new URLSearchParams(search);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key === "view") setSearch(next, { replace: true });
        else apply(next);
    }

    function clearAll() {
        const next = new URLSearchParams();
        if (sort !== "newest") next.set("sort", sort);
        if (list) next.set("view", "list");
        apply(next);
    }

    function goToPage(number: number) {
        const next = new URLSearchParams(search);
        if (number === 1) next.delete("page");
        else next.set("page", String(number));
        setSearch(next);
        resultsRef.current?.focus({ preventScroll: true });
        resultsRef.current?.scrollIntoView({ block: "start" });
    }

    const active = keyword.trim() ? [{ key: "keyword", value: keyword, label: keyword.trim() }, ...chips] : chips;
    return (
        <main className="min-h-[calc(100dvh-73px)]">
            <header className="catalog-hero">
                <div className="catalog-content flex flex-col gap-5 py-7 md:flex-row md:items-center md:justify-between md:gap-8 md:py-12">
                    <h1 className="text-4xl font-bold tracking-[-0.04em] lg:text-5xl">Marketplace</h1>
                    <div className="@container min-w-0 flex-1 md:max-w-2xl">
                        <CatalogSearch keyword={keyword} category={selected?.value ?? "ALL"}
                            onChange={(field, value) => field === "category" ? apply(categoryParams(search, value)) : change(field, value)}
                            onSubmit={() => change("keyword", keyword.trim())} />
                    </div>
                </div>
            </header>
            <CategoryNav current={selected?.value ?? "ALL"} search={search} />
            <section ref={resultsRef} aria-label="Marketplace assets" tabIndex={-1} className="catalog-content scroll-mt-36 pt-5 pb-14 outline-none sm:pt-7">
                <div className="mb-6 flex flex-wrap items-center gap-2 sm:gap-4">
                    <p role="status" className="mr-auto text-sm font-medium text-muted-foreground sm:text-base">
                        {loading ? "Finding assets…" : allFailed ? "Results unavailable" :
                            `${total.toLocaleString()}${failed ? "+" : ""} ${total === 1 && !failed ? "asset" : "assets"}`}
                    </p>
                    <div className="order-last flex w-full items-center gap-2 sm:order-none sm:w-auto sm:gap-4">
                        <FilterDrawer groups={groups} count={chips.length} search={search} onApply={apply} />
                        <Select value={sort} onValueChange={(value) => change("sort", value)}>
                            <SelectTrigger aria-label="Sort by" className="min-w-0 flex-1 rounded-full bg-white px-3 text-sm font-medium shadow-none max-[23rem]:px-2 max-[23rem]:text-xs data-[size=default]:h-11 sm:w-44 sm:flex-none sm:px-4">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent position="popper" align="end" className="rounded-xl bg-background">
                                {SORT_OPTIONS.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                    <div role="group" aria-label="Display results" className="flex rounded-full border bg-white p-0.5">
                        <button type="button" className="market-view home-focus" aria-label="Grid view" aria-pressed={!list} onClick={() => change("view", "")}><LayoutGrid size={18} /></button>
                        <button type="button" className="market-view home-focus" aria-label="List view" aria-pressed={list} onClick={() => change("view", "list")}><List size={19} /></button>
                    </div>
                </div>
                {active.length > 0 && (
                    <div role="group" aria-label="Active filters" className="mb-6 flex flex-wrap items-center gap-2">
                        {active.map(({ key, value, label }) => (
                            <button key={`${key}-${value}`} type="button" aria-label={`Remove filter: ${label}`}
                                className="home-focus flex min-h-9 max-w-full cursor-pointer items-center gap-2 rounded-full bg-muted px-3 text-sm font-medium text-brand-link hover:bg-brand-lavender/60"
                                onClick={() => {
                                    const next = new URLSearchParams(search);
                                    next.delete(key, value);
                                    apply(next);
                                }}>
                                <span className="truncate">{label}</span><X size={15} aria-hidden="true" />
                            </button>
                        ))}
                        <button type="button" onClick={clearAll} className="home-focus min-h-10 cursor-pointer px-2 text-sm font-semibold text-brand-link hover:underline">Clear all</button>
                    </div>
                )}
                {allFailed ? (
                    <div role="alert" className="market-message">
                        <h2>The marketplace couldn’t load</h2>
                        <p>Your search and filters are still here. Try loading the results again.</p>
                        <Button disabled={queries.some((query) => query.isFetching)} onClick={() => void Promise.all(queries.map((query) => query.refetch()))}>Try again</Button>
                    </div>
                ) : empty ? (
                    <div className="market-message">
                        <Search className="mx-auto mb-3 text-brand-link" aria-hidden="true" />
                        <h2>No assets found</h2>
                        {active.length || selected ? <Button onClick={clearAll}>Clear filters</Button> : <p>Check back for new listings.</p>}
                    </div>
                ) : (
                    <div className="space-y-10">
                        {categories.map(({ label, value }, index) => {
                            const query = queries[index];
                            const { data } = query;
                            if (data?.total === 0) return null;
                            const rows = list || value === "FONT" || value === "SOUND_EFFECT";
                            return (
                                <section key={value} aria-label={label} aria-busy={query.isFetching}>
                                    {!selected && (
                                        <div className="mb-4 flex items-center justify-between">
                                            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{label}</h2>
                                            {data && data.total > data.items.length && (
                                                <Link className="home-focus flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-link hover:underline sm:text-base"
                                                    to={{ search: categoryParams(search, value).toString() }} aria-label={`Show more ${label}`}>
                                                    View all <ArrowRight className="size-4" aria-hidden="true" />
                                                </Link>
                                            )}
                                        </div>
                                    )}
                                    {query.isError && !data ? (
                                        <div role="alert" className="market-message">
                                            <p>This category couldn’t load.</p>
                                            <Button onClick={() => void query.refetch()} disabled={query.isFetching}>Try again</Button>
                                        </div>
                                    ) : (
                                        <div className={rows ? cn("grid min-w-0 gap-3", !list && "md:grid-cols-2") : "market-grid"}>
                                            {query.isPending && Array.from({ length: rows ? 3 : 4 }, (_, i) => (
                                                <div key={i} aria-hidden="true" className={cn("rounded-2xl bg-muted motion-safe:animate-pulse", rows ? "h-28" : "aspect-[10/7]")} />
                                            ))}
                                            {data?.items.map((asset) => asset.category === "SOUND_EFFECT"
                                                ? <div className="@container min-w-0" key={asset.id}><AudioAssetRow asset={asset} /></div>
                                                : asset.category === "FONT"
                                                    ? <FontAssetRow key={asset.id} asset={asset} />
                                                    : <AssetCard key={asset.id} asset={asset} variant={list ? "list" : "marketplace"} />
                                            )}
                                        </div>
                                    )}
                                    {selected && data && (
                                        <Pagination title={label} total={data.total} page={data.page} pageSize={data.pageSize} setPage={goToPage} />
                                    )}
                                </section>
                            );
                        })}
                    </div>
                )}
            </section>
        </main>
    );
}

function Pagination({ title, total, page, pageSize, setPage }: {
    title: string; total: number; page: number; pageSize: number; setPage: (number: number) => void;
}) {
    const totalPages = Math.ceil(total / pageSize);
    if (totalPages <= 1 && page === 1) return null;
    const pageNumbers = Array.from(new Set([1, page - 1, page, page + 1, totalPages]))
        .filter((number) => number >= 1 && number <= totalPages).sort((a, b) => a - b);
    return (
        <nav aria-label={`${title} pagination`} className="market-pagination">
            <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(Math.min(page - 1, totalPages))}><ChevronLeft size={18} /></button>
            {pageNumbers.map((number, index) => <span key={number} className="flex items-center gap-1">
                {index > 0 && number - pageNumbers[index - 1] > 1 && <span aria-hidden="true">…</span>}
                <button type="button" aria-label={`Page ${number}`} aria-current={number === page ? "page" : undefined} onClick={() => setPage(number)}>{number}</button>
            </span>)}
            <button type="button" aria-label="Next page" disabled={page >= totalPages} onClick={() => setPage(page + 1)}><ChevronRight size={18} /></button>
        </nav>
    );
}
