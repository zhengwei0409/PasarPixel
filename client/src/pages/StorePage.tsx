import { useState } from "react";
import { isAxiosError } from "axios";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Layers, Shapes } from "lucide-react";
import { useStore, useStoreAssets } from "@/hooks/useStore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import Pagination from "@/components/ui/Pagination";
import { useCollectionPage } from "@/hooks/useCollectionPage";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import AssetCard from "@/components/marketplace/AssetCard";
import { CollectionFilters, CollectionSearch, NoMatches, ViewSwitch } from "@/components/marketplace/CollectionControls";
import { CATEGORIES } from "@/lib/catalogCategories";
import type { AssetCategory, BrowseAssetItem } from "@/types/asset";
import "./MarketplacePage.css";

export default function StorePage() {
    const { sellerId: sellerIdParam } = useParams<{ sellerId: string }>();
    const sellerId = Number(sellerIdParam);
    const validId = Number.isSafeInteger(sellerId) && sellerId > 0;
    const { data: store, isLoading, error, refetch, isFetching } = useStore(validId ? sellerId : null);
    const assets = useStoreAssets(validId ? sellerId : null);
    const notFound = isAxiosError(error) && error.response?.status === 404;
    const items = assets.data?.items ?? [];

    return (
        <main className="min-h-[calc(100dvh-73px)]">
            <header className="catalog-hero">
                <div className="catalog-content pt-5 pb-8 sm:pt-7 sm:pb-10">
                    <Link to="/marketplace" className="home-focus mb-5 inline-flex items-center gap-2 text-sm font-medium hover:underline">
                        <ArrowLeft size={16} />Back to marketplace
                    </Link>
                    {!validId ? (
                        <p role="alert" className="py-8 text-sm text-muted-foreground">Invalid store.</p>
                    ) : isLoading ? (
                        <div role="status" className="h-32 rounded-2xl bg-white/50 motion-safe:animate-pulse">
                            <p className="sr-only">Loading store…</p>
                        </div>
                    ) : !store ? (
                        <div role="alert" className="glass-surface rounded-2xl border px-6 py-12 text-center">
                            <h1 className="text-xl font-semibold tracking-tight">{notFound ? "Store not found" : "Store unavailable"}</h1>
                            <p className="mt-2 text-sm text-muted-foreground">{notFound ? "This storefront is no longer available." : "We couldn’t load this store. Try again in a moment."}</p>
                            {!notFound && <Button variant="outline" className="mt-4 h-11 rounded-full" disabled={isFetching} onClick={() => void refetch()}>Try again</Button>}
                        </div>
                    ) : (
                        <>
                            <ImageWithFallback src={store.bannerUrl} alt={`${store.storeName} banner`}
                                className="store-banner h-36 w-full rounded-2xl object-cover sm:h-48 lg:h-56" fallback={null} />
                            <div className="flex min-w-0 flex-col items-start gap-4 sm:flex-row sm:gap-6">
                                <Avatar className="size-20 border-4 border-white bg-white shadow-md sm:size-28 lg:size-32 [.store-banner+div_&]:-mt-10 [.store-banner+div_&]:ml-4 sm:[.store-banner+div_&]:-mt-12 sm:[.store-banner+div_&]:ml-6">
                                    {store.logoUrl && <AvatarImage src={store.logoUrl} alt="" />}
                                    <AvatarFallback className="bg-muted text-4xl font-bold text-brand-link">{store.storeName.charAt(0).toUpperCase() || "S"}</AvatarFallback>
                                </Avatar>
                                <div className="min-w-0 flex-1 self-center [overflow-wrap:anywhere] max-sm:w-full sm:[.store-banner+div_&]:pt-5">
                                    <h1 className="text-4xl font-bold tracking-[-0.04em] lg:text-5xl">{store.storeName}</h1>
                                    {store.description && <p className="mt-3 max-w-3xl text-base leading-7 whitespace-pre-line text-muted-foreground">{store.description}</p>}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </header>
            {validId && store && (
                <section aria-label="Store assets">
                    {assets.isLoading ? (
                        <div role="status" className="catalog-content market-grid py-8">
                            <p className="sr-only">Loading store assets…</p>
                            {[0, 1, 2, 3].map((index) => <div key={index} className="aspect-[10/7] rounded-2xl bg-muted motion-safe:animate-pulse" />)}
                        </div>
                    ) : assets.isError && !assets.data ? (
                        <div className="catalog-content py-8">
                            <div role="alert" className="market-message">
                                <p>We couldn’t load these assets. Please try again.</p>
                                <Button disabled={assets.isFetching} onClick={() => void assets.refetch()}>Try again</Button>
                            </div>
                        </div>
                    ) : !items.length ? (
                        <div className="catalog-content py-8">
                            <div className="market-message">
                                <Layers className="mx-auto mb-4 size-8 text-primary" aria-hidden="true" />
                                <h2>New creations are on their way</h2>
                                <p className="mt-2 text-sm">This store has no listings yet. Check back soon.</p>
                                <Link to="/marketplace" className="home-focus mt-6 inline-flex items-center gap-2 font-medium text-brand-link hover:underline">Explore the marketplace<ArrowUpRight size={16} /></Link>
                            </div>
                        </div>
                    ) : <StoreCollection key={sellerId} items={items} />}
                </section>
            )}
        </main>
    );
}

function StoreCollection({ items }: { items: BrowseAssetItem[] }) {
    const [query, setQuery] = useState("");
    const [category, setCategory] = useState<AssetCategory | "ALL">("ALL");
    const [list, setList] = useState(false);
    const categories = CATEGORIES.filter(({ value }) => items.some((item) => item.category === value));
    const selected = categories.some(({ value }) => value === category) ? category : "ALL";
    const term = query.trim().toLowerCase();
    const matches = items.filter((item) => (selected === "ALL" || item.category === selected) && item.title.toLowerCase().includes(term));
    const { heading, pageItems, pagination, resetPage } = useCollectionPage(matches, 16);

    return (
        <>
            {categories.length > 1 && (
                <CollectionFilters<AssetCategory | "ALL"> label="Asset categories" selected={selected} onSelect={(value) => { setCategory(value); resetPage(); }}
                    options={[{ value: "ALL", label: "All assets", icon: Shapes }, ...categories]} />
            )}
            <div className="catalog-content pt-5 pb-14 sm:pt-7">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <h2 ref={heading} tabIndex={-1} className={`text-xl font-bold tracking-tight sm:text-2xl ${categories.length > 1 ? "scroll-mt-44" : "scroll-mt-24"}`}>
                        Assets <span role="status" className="ml-1 text-base font-medium text-muted-foreground">({matches.length})</span>
                    </h2>
                    <div className="order-last w-full sm:order-none sm:ml-auto sm:max-w-sm sm:flex-1">
                        <CollectionSearch label="Search this store" value={query} onChange={(value) => { setQuery(value); resetPage(); }} />
                    </div>
                    <ViewSwitch list={list} onChange={setList} />
                </div>
                {!matches.length ? (
                    <NoMatches onClear={() => { setQuery(""); setCategory("ALL"); resetPage(); }} />
                ) : (
                    <div className={list ? "grid min-w-0 gap-3" : "market-grid"}>
                        {pageItems.map((asset) => <AssetCard key={asset.id} asset={asset} variant={list ? "list" : "marketplace"} />)}
                    </div>
                )}
                <Pagination title="Store assets" {...pagination} />
            </div>
        </>
    );
}
