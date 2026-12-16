import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, Box, Film, ImageIcon, Loader2, Music2, Package, Search, Sparkles, Type } from "lucide-react";
import { PageControls } from "../components/ui/Pagination";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { useDebounce } from "../hooks/useDebounce";
import { getAdminAssets } from "../services/assetService";
import type { AssetCategory, AssetStatus } from "../types/asset";

const STATUS_LABELS: Record<AssetStatus, string> = {
    DRAFT: "Draft", PENDING_REVIEW: "Pending review", PUBLISHED: "Published", REJECTED: "Rejected", TAKEN_DOWN: "Taken down",
};
const CATEGORY_LABELS: Record<AssetCategory, string> = {
    THREE_D_MODEL: "3D model", IMAGE: "Image", VIDEO: "Video", SOUND_EFFECT: "Audio", FONT: "Font", ANIMATION: "Animation",
};
const CATEGORY_ICONS = { THREE_D_MODEL: Box, IMAGE: ImageIcon, VIDEO: Film, SOUND_EFFECT: Music2, FONT: Type, ANIMATION: Sparkles };
const STATUS_STYLES: Record<AssetStatus, string> = {
    DRAFT: "bg-secondary text-secondary-foreground", PENDING_REVIEW: "bg-amber-100 text-amber-900", PUBLISHED: "bg-emerald-50 text-emerald-800", REJECTED: "bg-red-50 text-red-700", TAKEN_DOWN: "bg-red-50 text-red-700",
};
const dateLabel = (date: string) => new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const listingLabel = (type: string) => type === "BLOCKCHAIN" ? "Blockchain" : "Traditional";

export default function AdminAssetsPage() {
    const [params, setParams] = useSearchParams();
    const search = params.get("search") ?? "";
    const debouncedSearch = useDebounce(search.trim(), 300);
    const statusParam = params.get("status");
    const status = statusParam && Object.hasOwn(STATUS_LABELS, statusParam) ? statusParam as AssetStatus : undefined;
    const requestedPage = Number(params.get("page") ?? 1);
    const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const { data, isLoading, error, refetch, isFetching } = useQuery({
        queryKey: ["admin-assets", { page, status, search: debouncedSearch }],
        queryFn: () => getAdminAssets({ page, status, search: debouncedSearch || undefined }),
    });
    const pageSize = data?.pageSize ?? 20;
    const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize));
    const hasFilters = Boolean(search || status);
    const outOfRange = Boolean(data && page > pageCount);
    const start = (page - 1) * pageSize;

    function updateFilter(key: string, value: string) {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value); else next.delete(key);
        if (key !== "page") next.delete("page");
        setParams(next, { replace: key === "search" });
    }

    function clearFilters() {
        const next = new URLSearchParams(params);
        next.delete("search"); next.delete("status"); next.delete("page");
        setParams(next);
    }

    return (
        <main className="admin-page">
            <header className="catalog-hero">
                <div className="catalog-content admin-heading">
                    <div className="min-w-0">
                        <Link to="/dashboard" className="admin-back home-focus"><ArrowLeft size={17} aria-hidden="true" />Back to dashboard</Link>
                        <h1>All assets</h1>
                    </div>
                    <div className="flex w-full min-w-0 flex-col gap-3 sm:flex-row sm:items-center lg:w-auto lg:max-w-2xl lg:flex-1">
                        <div className="admin-search glass-surface min-w-0 flex-1">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                            <Input type="search" aria-label="Search assets by title or seller" placeholder="Search assets…" value={search} maxLength={200} onChange={(event) => updateFilter("search", event.target.value)} className="focus-visible:ring-0" />
                        </div>
                        <Button asChild className="h-auto min-h-12 max-w-full rounded-full px-5 py-2 text-base font-semibold whitespace-normal hover:bg-primary-hover"><Link to="/admin/assets/pending">Pending assets<ArrowUpRight className="size-4" aria-hidden="true" /></Link></Button>
                    </div>
                </div>
            </header>
            <div className="catalog-content space-y-5 py-6 sm:space-y-6 sm:py-8">
                <section aria-labelledby="asset-list-heading" className="@container admin-panel">
                    <div className="admin-toolbar">
                        <h2 id="asset-list-heading" className="text-xl font-bold tracking-tight sm:text-2xl">Asset list</h2>
                        <div className="flex min-w-0 flex-col gap-3 max-sm:w-full sm:flex-row">

                            <Select value={status ?? "ALL"} onValueChange={(value) => updateFilter("status", value === "ALL" ? "" : value)}><SelectTrigger aria-label="Filter assets by status" className="h-auto min-h-11 w-full bg-background/60 sm:w-48 data-[size=default]:h-auto text-base min-w-0 border-control whitespace-normal text-left [overflow-wrap:anywhere] [&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]]:line-clamp-none"><SelectValue /></SelectTrigger><SelectContent className="max-w-[calc(100vw-2rem)] [&_[data-slot=select-item]]:min-h-11 [&_[data-slot=select-item]]:[overflow-wrap:anywhere] [&_[data-slot=select-item]]:text-base"><SelectItem value="ALL">All statuses</SelectItem>{Object.entries(STATUS_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>
                        </div>
                    </div>
                    <div aria-busy={isLoading || isFetching || search.trim() !== debouncedSearch}>
                        {isLoading ? <div role="status" className="flex min-h-64 items-center justify-center gap-2 text-base text-muted-foreground"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Loading assets…</div>
                            : error || !data ? <div role="alert" className="flex min-h-64 flex-col items-center justify-center gap-4 px-6 text-center"><p className="text-base">Unable to load assets.</p><Button variant="outline" className="min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" disabled={isFetching} onClick={() => void refetch()}>Try again</Button></div>
                            : data.items.length === 0 ? <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center"><Package className="mb-4 size-8 text-ring" strokeWidth={1.5} aria-hidden="true" /><h2 className="text-xl font-medium">{outOfRange ? "No assets on this page" : hasFilters ? "No matching assets" : "No assets yet"}</h2>{outOfRange ? <Button variant="outline" className="mt-4 min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" onClick={() => updateFilter("page", "")}>Go to first page</Button> : hasFilters && <Button variant="outline" className="mt-4 min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" onClick={clearFilters}>Clear filters</Button>}</div>
                            : <table className="admin-records w-full table-fixed text-left text-base"><caption className="sr-only">Marketplace assets</caption><thead className="border-b border-border bg-muted/45 text-base text-muted-foreground"><tr><th scope="col" className="px-4 py-3 font-medium sm:px-6">Asset &amp; seller</th><th scope="col" className="hidden w-32 px-4 py-3 font-medium @min-[57rem]:table-cell">Category</th><th scope="col" className="hidden w-32 px-4 py-3 font-medium @min-[69rem]:table-cell">Listing type</th><th scope="col" className="hidden w-36 px-4 py-3 font-medium @min-[43rem]:table-cell">Status</th><th scope="col" className="hidden w-36 px-4 py-3 font-medium @min-[43rem]:table-cell">Updated</th><th scope="col" className="w-32 px-4 py-3 text-right font-medium @min-[36rem]:w-36 sm:px-6"><span className="sr-only">Actions</span></th></tr></thead>
                                <tbody className="divide-y divide-border">{data.items.map((asset) => {
                                    const CategoryIcon = CATEGORY_ICONS[asset.category];
                                    const detailUrl = `/admin/assets/${asset.id}/review?from=all`;
                                    const badge = <span className={`inline-flex max-w-full rounded-full px-2.5 py-1 text-sm font-semibold ${STATUS_STYLES[asset.status]}`}>{STATUS_LABELS[asset.status]}</span>;
                                    return <tr key={asset.id} className="transition-colors hover:bg-muted/25 focus-within:bg-muted/25 motion-reduce:transition-none"><th scope="row" className="px-4 py-5 font-normal sm:px-6"><div className="flex min-w-0 items-start gap-3"><span className="hidden size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-brand-link @min-[36rem]:flex" aria-hidden="true"><CategoryIcon className="size-5" /></span><div className="min-w-0"><Link to={detailUrl} className="inline-flex min-h-11 items-center rounded-sm py-1 font-semibold leading-5 [overflow-wrap:anywhere] tracking-tight hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">{asset.title}</Link><p className="mt-1.5 [overflow-wrap:anywhere] text-base text-muted-foreground">{asset.seller.name || "Unnamed seller"}<span className="mx-1.5" aria-hidden="true">·</span>#{asset.id}</p><div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-base text-muted-foreground @min-[69rem]:hidden"><span className="@min-[57rem]:hidden">{CATEGORY_LABELS[asset.category]}</span><span>{listingLabel(asset.listingType)}</span></div><div className="mt-2 @min-[36rem]:hidden">{badge}</div><time dateTime={asset.updatedAt} className="mt-2 block text-base text-muted-foreground @min-[43rem]:hidden">Updated {dateLabel(asset.updatedAt)}</time></div></div></th><td className="hidden px-4 py-5 text-base @min-[57rem]:table-cell">{CATEGORY_LABELS[asset.category]}</td><td className="hidden px-4 py-5 text-base text-muted-foreground @min-[69rem]:table-cell">{listingLabel(asset.listingType)}</td><td className="hidden px-4 py-5 @min-[36rem]:table-cell">{badge}</td><td className="hidden px-4 py-5 text-base text-muted-foreground @min-[43rem]:table-cell"><time dateTime={asset.updatedAt}>{dateLabel(asset.updatedAt)}</time></td><td className="px-4 py-5 text-right sm:px-6"><Button asChild variant="outline" className="min-h-11 h-auto bg-card px-3 text-base motion-reduce:transition-none max-w-full whitespace-normal py-2 leading-6 border-control"><Link to={detailUrl} aria-label={`View details for ${asset.title}`}>View</Link></Button></td></tr>;
                                })}</tbody>
                            </table>}
                    </div>
                    {!isLoading && !error && data && <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-4 sm:px-6">
                        <p role="status" className="text-base text-muted-foreground">{data.items.length ? `${start + 1}–${start + data.items.length} of ${data.total.toLocaleString()}` : data.total.toLocaleString()} {data.total === 1 ? "asset" : "assets"}</p>
                        {!outOfRange && <PageControls label="Asset pages" page={page} totalPages={pageCount} disabled={isFetching}
                            setPage={(next) => updateFilter("page", next === 1 ? "" : String(next))} scrollTarget=".admin-panel" />}
                    </footer>}
                </section>
            </div>
        </main>
    );
}
