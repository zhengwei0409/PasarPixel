import { ORIENTATION_OPTIONS, IMAGE_FORMATS, VIDEO_FORMATS, ANIMATION_FORMATS, MODEL_FORMATS, FONT_FORMATS, AUDIO_FORMATS } from "../lib/assetSpecifications";
import { useState, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQueries, type UseQueryResult } from "@tanstack/react-query";
import { browseAssetOptions } from "@/hooks/useAsset";
import { useDebounce } from "@/hooks/useDebounce";
import AdvancedFilterDropdown from "@/components/marketplace/AdvancedFilterDropdown";
import AssetCard from "@/components/marketplace/AssetCard";
import AudioAssetRow from "@/components/marketplace/AudioAssetRow";
import FontAssetRow from "@/components/marketplace/FontAssetRow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import type { AssetCategory, BrowseAssetsParams, BrowseAssetsResponse, BrowseSort, ListingType } from "@/types/asset";

const CATEGORY_OPTIONS: { value: AssetCategory; label: string }[] = [
    { value: "IMAGE", label: "Images" },
    { value: "VIDEO", label: "Videos" },
    { value: "THREE_D_MODEL", label: "3D models" },
    { value: "ANIMATION", label: "Animations" },
    { value: "SOUND_EFFECT", label: "Audio" },
    { value: "FONT", label: "Fonts" },
];

const SORT_OPTIONS: { value: BrowseSort; label: string }[] = [
    { value: "newest", label: "Newest" },
    { value: "best_selling", label: "Best selling" },
    { value: "price_asc", label: "Price: Low to High" },
    { value: "price_desc", label: "Price: High to Low" },
];

const AUDIO_TYPES = [
    { value: "MUSIC", label: "Music" },
    { value: "SOUND_EFFECT", label: "Sound effect" },
];

const VIDEO_RESOLUTIONS = [
    { value: "720", label: "HD — 720p+" },
    { value: "1080", label: "Full HD — 1080p+" },
    { value: "2160", label: "4K — 2160p+" },
];
const ALL = "ALL";
const PAGE_SIZE = 18;
const CATEGORY_PREVIEW_SIZE = 3;
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

function FilterOption({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
    return (
        <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm text-muted-foreground hover:text-foreground">
            <input type="checkbox" checked={checked} onChange={onChange} className="size-4 shrink-0 cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring" />
            <span className={checked ? "font-medium text-foreground" : ""}>{label}</span>
        </label>
    );
}

export default function MarketplacePage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const keyword = searchParams.get("keyword") ?? "";
    const selectedCategory = searchParams.getAll("category")
        .map((value) => CATEGORY_OPTIONS.find((option) => option.value === value))
        .find((option) => option !== undefined);
    const selectedCategories = selectedCategory ? [selectedCategory] : [];
    const displayedCategories = selectedCategories.length > 0 ? selectedCategories : CATEGORY_OPTIONS;
    const isCategoryPreview = selectedCategories.length === 0;
    const categoryLink = (category: AssetCategory) => {
        const next = new URLSearchParams(searchParams);
        next.set("category", category);
        return `/marketplace?${next.toString()}`;
    };
    const imagesSelected = selectedCategories.some((option) => option.value === "IMAGE");
    const orientations = ORIENTATION_OPTIONS.filter((option) => searchParams.getAll("imageOrientation").includes(option.value));
    const imageFormats = IMAGE_FORMATS.filter((option) => searchParams.getAll("imageFormat").includes(option.value));
    const resolutionParam = searchParams.get("imageMinResolution");
    const resolution = resolutionParam === "1920" || resolutionParam === "3840" ? resolutionParam : ALL;
    const toggleMultiParam = (key: string, value: string) => {
        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            const values = new Set(next.getAll(key));
            if (values.has(value)) values.delete(value);
            else values.add(value);
            next.delete(key);
            values.forEach((item) => next.append(key, item));
            return next;
        }, { replace: true });
    };
    const imageParams: BrowseAssetsParams = {
        ...(orientations.length ? { imageOrientation: orientations.map((option) => option.value).join(",") } : {}),
        ...(imageFormats.length ? { imageFormat: imageFormats.map((option) => option.value).join(",") } : {}),
        ...(resolution !== ALL ? { imageMinResolution: Number(resolution) } : {}),
    };
    const videosSelected = selectedCategories.some((option) => option.value === "VIDEO");
    const videoOrientations = ORIENTATION_OPTIONS.filter((option) => searchParams.getAll("videoOrientation").includes(option.value));
    const videoFormats = VIDEO_FORMATS.filter((option) => searchParams.getAll("videoFormat").includes(option.value));
    const videoResolution = VIDEO_RESOLUTIONS.find((option) => option.value === searchParams.get("videoMinResolution"))?.value ?? ALL;
    const frameRateParam = searchParams.get("videoMinFrameRate");
    const frameRate = ["24", "30", "60"].includes(frameRateParam ?? "") ? frameRateParam! : ALL;
    const minDuration = searchParams.get("videoMinDuration") ?? "";
    const maxDuration = searchParams.get("videoMaxDuration") ?? "";
    const debouncedMinDuration = useDebounce(minDuration, 300);
    const debouncedMaxDuration = useDebounce(maxDuration, 300);
    const validMinDuration = debouncedMinDuration.trim() !== "" && Number.isFinite(Number(debouncedMinDuration)) && Number(debouncedMinDuration) >= 0;
    const validMaxDuration = debouncedMaxDuration.trim() !== "" && Number.isFinite(Number(debouncedMaxDuration)) && Number(debouncedMaxDuration) >= 0;
    const videoParams: BrowseAssetsParams = {
        ...(videoOrientations.length ? { videoOrientation: videoOrientations.map((option) => option.value).join(",") } : {}),
        ...(videoFormats.length ? { videoFormat: videoFormats.map((option) => option.value).join(",") } : {}),
        ...(videoResolution !== ALL ? { videoMinResolution: Number(videoResolution) } : {}),
        ...(frameRate !== ALL ? { videoMinFrameRate: Number(frameRate) } : {}),
        ...(validMinDuration ? { videoMinDuration: Number(debouncedMinDuration) } : {}),
        ...(validMaxDuration ? { videoMaxDuration: Number(debouncedMaxDuration) } : {}),
    };
    const audioSelected = selectedCategories.some((option) => option.value === "SOUND_EFFECT");
    const audioTypes = AUDIO_TYPES.filter((option) => searchParams.getAll("audioType").includes(option.value));
    const audioFormats = AUDIO_FORMATS.filter((option) => searchParams.getAll("audioFormat").includes(option.value));
    const audioMinDuration = searchParams.get("audioMinDuration") ?? "";
    const audioMaxDuration = searchParams.get("audioMaxDuration") ?? "";
    const debouncedAudioMinDuration = useDebounce(audioMinDuration, 300);
    const debouncedAudioMaxDuration = useDebounce(audioMaxDuration, 300);
    const validAudioMinDuration = debouncedAudioMinDuration.trim() !== "" && Number.isFinite(Number(debouncedAudioMinDuration)) && Number(debouncedAudioMinDuration) >= 0;
    const validAudioMaxDuration = debouncedAudioMaxDuration.trim() !== "" && Number.isFinite(Number(debouncedAudioMaxDuration)) && Number(debouncedAudioMaxDuration) >= 0;
    const audioParams: BrowseAssetsParams = {
        ...(audioTypes.length ? { audioType: audioTypes.map((option) => option.value).join(",") } : {}),
        ...(audioFormats.length ? { audioFormat: audioFormats.map((option) => option.value).join(",") } : {}),
        ...(validAudioMinDuration ? { audioMinDuration: Number(debouncedAudioMinDuration) } : {}),
        ...(validAudioMaxDuration ? { audioMaxDuration: Number(debouncedAudioMaxDuration) } : {}),
    };
    const fontsSelected = selectedCategories.some((option) => option.value === "FONT");
    const fontFormats = FONT_FORMATS.filter((option) => searchParams.getAll("fontFormat").includes(option.value));
    const fontParams: BrowseAssetsParams = {
        ...(fontFormats.length ? { fontFormat: fontFormats.map((option) => option.value).join(",") } : {}),
    };
    const modelsSelected = selectedCategories.some((option) => option.value === "THREE_D_MODEL");
    const modelFormats = MODEL_FORMATS.filter((option) => searchParams.getAll("modelFormat").includes(option.value));
    const modelParams: BrowseAssetsParams = {
        ...(modelFormats.length ? { modelFormat: modelFormats.map((option) => option.value).join(",") } : {}),
    };
    const animationsSelected = selectedCategories.some((option) => option.value === "ANIMATION");
    const animationFormats = ANIMATION_FORMATS.filter((option) => searchParams.getAll("animationFormat").includes(option.value));
    const animationParams: BrowseAssetsParams = {
        ...(animationFormats.length ? { animationFormat: animationFormats.map((option) => option.value).join(",") } : {}),
    };
    const sortParam = searchParams.get("sort");
    const sort = SORT_OPTIONS.some((option) => option.value === sortParam)
        ? sortParam as BrowseSort : "newest";

    const setBrowseParam = (key: string, value: string) => {
        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            if (!value || value === ALL) next.delete(key);
            else next.set(key, value);
            return next;
        }, { replace: true });
    };
    const [listingType, setListingType] = useState<ListingType | typeof ALL>(ALL);
    const [aiFilter, setAiFilter] = useState<"ALL" | "AI" | "HUMAN">(ALL);
    const [minPrice, setMinPrice] = useState("");
    const [maxPrice, setMaxPrice] = useState("");
    const [filtersOpen, setFiltersOpen] = useState(false);

    const debouncedKeyword = useDebounce(keyword, 300);
    const debouncedMin = useDebounce(minPrice, 300);
    const debouncedMax = useDebounce(maxPrice, 300);

    const params = useMemo(() => {
        const p: BrowseAssetsParams = { sort, pageSize: PAGE_SIZE };
        if (debouncedKeyword.trim()) p.keyword = debouncedKeyword.trim();
        if (listingType !== ALL) p.listingType = listingType;
        if (aiFilter === "AI") p.isAiGenerated = true;
        else if (aiFilter === "HUMAN") p.isAiGenerated = false;
        const min = parseFloat(debouncedMin);
        const max = parseFloat(debouncedMax);
        if (!isNaN(min) && min >= 0) p.minPrice = min;
        if (!isNaN(max) && max >= 0) p.maxPrice = max;
        return p;
    }, [debouncedKeyword, listingType, aiFilter, debouncedMin, debouncedMax, sort]);

    const clearFilters = () => {
        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            next.delete("keyword");
            next.delete("category");
            next.delete("imageOrientation");
            next.delete("imageFormat");
            next.delete("imageMinResolution");
            next.delete("fontFormat");
            next.delete("modelFormat");
            next.delete("animationFormat");
            ["audioType", "audioFormat", "audioMinDuration", "audioMaxDuration"].forEach((key) => next.delete(key));
            ["videoOrientation", "videoFormat", "videoMinResolution", "videoMinFrameRate", "videoMinDuration", "videoMaxDuration"].forEach((key) => next.delete(key));
            return next;
        }, { replace: true });
        setListingType(ALL);
        setAiFilter(ALL);
        setMinPrice("");
        setMaxPrice("");
    };
    const activeFilters = [
        ...(keyword.trim() ? [{ key: "keyword", label: keyword.trim(), remove: () => setBrowseParam("keyword", "") }] : []),
        ...selectedCategories.map((option) => ({ key: option.value, label: option.label, remove: () => setBrowseParam("category", ALL) })),
        ...(imagesSelected ? [
            ...orientations.map((option) => ({ key: `orientation-${option.value}`, label: `Images: ${option.label}`, remove: () => toggleMultiParam("imageOrientation", option.value) })),
            ...imageFormats.map((option) => ({ key: `format-${option.value}`, label: `Images: ${option.label}`, remove: () => toggleMultiParam("imageFormat", option.value) })),
            ...(resolution !== ALL ? [{ key: "resolution", label: `Images: ${resolution === "1920" ? "HD" : "4K"}+`, remove: () => setBrowseParam("imageMinResolution", ALL) }] : []),
        ] : []),
        ...(videosSelected ? [
            ...videoOrientations.map((option) => ({ key: `video-orientation-${option.value}`, label: `Videos: ${option.label}`, remove: () => toggleMultiParam("videoOrientation", option.value) })),
            ...videoFormats.map((option) => ({ key: `video-format-${option.value}`, label: `Videos: ${option.label}`, remove: () => toggleMultiParam("videoFormat", option.value) })),
            ...(videoResolution !== ALL ? [{ key: "video-resolution", label: `Videos: ${VIDEO_RESOLUTIONS.find((option) => option.value === videoResolution)!.label}`, remove: () => setBrowseParam("videoMinResolution", ALL) }] : []),
            ...(frameRate !== ALL ? [{ key: "video-frame-rate", label: `Videos: ${frameRate} fps+`, remove: () => setBrowseParam("videoMinFrameRate", ALL) }] : []),
            ...(minDuration ? [{ key: "video-min-duration", label: `Videos: ${minDuration}s minimum`, remove: () => setBrowseParam("videoMinDuration", "") }] : []),
            ...(maxDuration ? [{ key: "video-max-duration", label: `Videos: ${maxDuration}s maximum`, remove: () => setBrowseParam("videoMaxDuration", "") }] : []),
        ] : []),
        ...(animationsSelected ? animationFormats.map((option) => ({ key: `animation-format-${option.value}`, label: `Animations: ${option.label}`, remove: () => toggleMultiParam("animationFormat", option.value) })) : []),
        ...(modelsSelected ? modelFormats.map((option) => ({ key: `model-format-${option.value}`, label: `3D models: ${option.label}`, remove: () => toggleMultiParam("modelFormat", option.value) })) : []),
        ...(fontsSelected ? fontFormats.map((option) => ({ key: `font-format-${option.value}`, label: `Fonts: ${option.label}`, remove: () => toggleMultiParam("fontFormat", option.value) })) : []),
        ...(audioSelected ? [
            ...audioTypes.map((option) => ({ key: `audio-type-${option.value}`, label: `Audio: ${option.label}`, remove: () => toggleMultiParam("audioType", option.value) })),
            ...audioFormats.map((option) => ({ key: `audio-format-${option.value}`, label: `Audio: ${option.label}`, remove: () => toggleMultiParam("audioFormat", option.value) })),
            ...(audioMinDuration ? [{ key: "audio-min-duration", label: `Audio: ${audioMinDuration}s minimum`, remove: () => setBrowseParam("audioMinDuration", "") }] : []),
            ...(audioMaxDuration ? [{ key: "audio-max-duration", label: `Audio: ${audioMaxDuration}s maximum`, remove: () => setBrowseParam("audioMaxDuration", "") }] : []),
        ] : []),
        ...(listingType !== ALL ? [{ key: "listing", label: listingType === "TRADITIONAL" ? "Traditional" : "Blockchain", remove: () => setListingType(ALL) }] : []),
        ...(aiFilter !== ALL ? [{ key: "source", label: aiFilter === "AI" ? "AI-generated" : "Human-made", remove: () => setAiFilter(ALL) }] : []),
        ...(minPrice ? [{ key: "min", label: `Min price: ${minPrice}`, remove: () => setMinPrice("") }] : []),
        ...(maxPrice ? [{ key: "max", label: `Max price: ${maxPrice}`, remove: () => setMaxPrice("") }] : []),
    ];
    const categoryParams = {
        IMAGE: imageParams, VIDEO: videoParams, SOUND_EFFECT: audioParams,
        FONT: fontParams, THREE_D_MODEL: modelParams, ANIMATION: animationParams,
    };
    const requests = displayedCategories.map(({ value, label }) => ({
        title: label,
        href: categoryLink(value),
        params: { ...params, ...categoryParams[value], category: value },
    }));

    return (
        <main className="min-h-[calc(100dvh-73px)] bg-background text-foreground">
            <header className="border-b border-border bg-brand-peach">
                <div className="home-content py-7 sm:py-10">
                    <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
                        <Link to="/" className={cn("rounded-sm hover:underline", FOCUS)}>Home</Link>
                        <ChevronRight className="size-3" aria-hidden="true" />
                        <span aria-current="page">Marketplace</span>
                    </nav>
                    <h1 className="mb-5 text-4xl font-bold tracking-[-0.04em] sm:text-6xl">Marketplace</h1>
                    <form role="search" aria-label="Search marketplace" onSubmit={(event) => { event.preventDefault(); setBrowseParam("keyword", keyword.trim()); }} className="flex w-full max-w-2xl min-w-0 flex-wrap items-center gap-2 rounded-xl border border-control bg-card p-2">
                        <Select value={selectedCategory?.value ?? ALL} onValueChange={(value) => setBrowseParam("category", value)}>
                            <SelectTrigger aria-label="Marketplace category" className="h-10 w-26 shrink-0 border-0 bg-transparent px-2 text-sm text-foreground shadow-none focus-visible:ring-ring/20 sm:w-[145px] sm:text-sm"><SelectValue /></SelectTrigger>
                            <SelectContent className="bg-background text-foreground">
                                <SelectItem value={ALL}>All assets</SelectItem>
                                {CATEGORY_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <span aria-hidden="true" className="h-7 w-px shrink-0 bg-border" />
                        <Search className="hidden size-[18px] shrink-0 text-muted-foreground sm:block" aria-hidden="true" />
                        <Input type="search" placeholder="Search assets" value={keyword} onChange={(event) => setBrowseParam("keyword", event.target.value)} aria-label="Search marketplace assets" className="h-11 min-w-0 flex-1 rounded-md border-0 bg-transparent px-1 text-base shadow-none md:text-base placeholder:text-muted-foreground focus-visible:ring-ring/20" />
                        <Button type="submit" className="h-11 rounded-lg bg-primary px-3 text-sm font-medium text-white hover:bg-primary-hover motion-reduce:transition-none sm:px-6">Search</Button>
                    </form>
                </div>
            </header>
            <div className="home-content grid lg:min-h-100 lg:grid-cols-[224px_minmax(0,1fr)]">
                <aside aria-label="Marketplace filters" className="border-b border-border lg:border-r lg:border-b-0">
                    <div className="flex items-center justify-between gap-4 py-4 lg:pe-6 lg:py-7">
                        <h2 className="hidden font-semibold lg:block">Filters</h2>
                        <button type="button" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen} aria-controls="marketplace-filters" className={cn("flex min-h-11 items-center gap-2 rounded-sm font-medium lg:hidden", FOCUS)}>
                            <SlidersHorizontal className="size-4" aria-hidden="true" />Filters
                            {activeFilters.length > 0 && <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-brand-link">{activeFilters.length}</span>}
                        </button>
                        <button type="button" onClick={clearFilters} disabled={!activeFilters.length} className={cn("rounded-sm text-xs font-medium text-brand-link hover:underline disabled:opacity-40", FOCUS)}>Clear all</button>
                    </div>
                    <div id="marketplace-filters" className={cn("space-y-7 pb-8 lg:block lg:pe-6", !filtersOpen && "hidden")}>
                        <fieldset>
                            <legend className="mb-4 text-sm font-semibold">Price range</legend>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <Label htmlFor="minPrice" className="mb-2 text-xs text-muted-foreground">Minimum</Label>
                                    <Input id="minPrice" type="number" min="0" placeholder="0" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} className="h-10 border-border bg-white shadow-none focus-visible:ring-ring/20" />
                                </div>
                                <div>
                                    <Label htmlFor="maxPrice" className="mb-2 text-xs text-muted-foreground">Maximum</Label>
                                    <Input id="maxPrice" type="number" min="0" placeholder="Any" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} className="h-10 border-border bg-white shadow-none focus-visible:ring-ring/20" />
                                </div>
                            </div>
                        </fieldset>
                        <fieldset>
                            <legend className="mb-3 text-sm font-semibold">Listing type</legend>
                            <FilterOption label="Traditional" checked={listingType === "TRADITIONAL"} onChange={() => setListingType(listingType === "TRADITIONAL" ? ALL : "TRADITIONAL")} />
                            <FilterOption label="Blockchain" checked={listingType === "BLOCKCHAIN"} onChange={() => setListingType(listingType === "BLOCKCHAIN" ? ALL : "BLOCKCHAIN")} />
                        </fieldset>
                        <fieldset>
                            <legend className="mb-3 text-sm font-semibold">Creation source</legend>
                            <FilterOption label="AI-generated" checked={aiFilter === "AI"} onChange={() => setAiFilter(aiFilter === "AI" ? ALL : "AI")} />
                            <FilterOption label="Human-made" checked={aiFilter === "HUMAN"} onChange={() => setAiFilter(aiFilter === "HUMAN" ? ALL : "HUMAN")} />
                        </fieldset>
                    </div>
                </aside>

                <div className="min-w-0">
                    <section aria-label="Marketplace assets" className="py-6 sm:py-8 lg:ps-8">
                        <div className="mb-7 flex flex-col gap-4">
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                {selectedCategory && <AdvancedFilterDropdown
                                    key={selectedCategory.value}
                                    category={selectedCategory.value}
                                    categoryLabel={selectedCategory.label}
                                    searchParams={searchParams}
                                    onApply={(draft, keys) => setSearchParams((previous) => {
                                        const next = new URLSearchParams(previous);
                                        keys.forEach((key) => {
                                            next.delete(key);
                                            draft.getAll(key).forEach((value) => next.append(key, value));
                                        });
                                        return next;
                                    }, { replace: true })}
                                />}
                                {activeFilters.length > 0 && (
                                    <div aria-label="Active filters" className="flex min-w-0 basis-full flex-wrap items-center gap-2 sm:flex-1">
                                        {activeFilters.map((filter) => (
                                            <button key={filter.key} type="button" onClick={filter.remove} aria-label={`Remove filter: ${filter.label}`} className={cn("inline-flex h-11 max-w-full items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-normal text-brand-link transition-colors hover:bg-muted motion-reduce:transition-none", FOCUS)}>
                                                <span className="truncate">{filter.label}</span><X className="size-3.5 shrink-0" aria-hidden="true" />
                                            </button>
                                        ))}
                                    </div>
                                )}
                                <div className="ml-auto flex shrink-0 items-center gap-3">
                                    <span id="sort-label" className="text-sm font-medium text-muted-foreground">Sort by</span>
                                    <Select value={sort} onValueChange={(value) => setBrowseParam("sort", value)}>
                                        <SelectTrigger aria-labelledby="sort-label" className="h-11 w-40 border-border bg-background px-4 text-sm text-brand-link focus-visible:ring-ring/20 data-[size=default]:h-11"><SelectValue /></SelectTrigger>
                                        <SelectContent className="bg-background text-foreground">{SORT_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </div>

                        <MarketplaceResults
                            key={JSON.stringify(requests.map((request) => request.params))}
                            requests={requests}
                            preview={isCategoryPreview}
                            hasFilters={activeFilters.length > 0}
                            onClearFilters={clearFilters}
                        />
                    </section>
                </div>
            </div>
        </main>
    );
}

type CategoryRequest = { title: string; href: string; params: BrowseAssetsParams };

function MarketplaceResults({ requests, preview, hasFilters, onClearFilters }: {
    requests: CategoryRequest[];
    preview: boolean;
    hasFilters: boolean;
    onClearFilters: () => void;
}) {
    const [page, setPage] = useState(1);
    const queries = useQueries({
        queries: requests.map(({ params }) => browseAssetOptions({
            ...params, page, pageSize: preview ? CATEGORY_PREVIEW_SIZE : PAGE_SIZE,
        })),
    });

    if (queries.every((query) => query.isError && !query.data)) {
        return (
            <div role="alert" className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
                <h2 className="text-xl font-semibold tracking-tight">The marketplace couldn’t load</h2>
                <p className="mt-2 text-sm text-muted-foreground">Your search and filters are still here. Try loading the results again.</p>
                <Button className="mt-5 h-11 px-5" disabled={queries.some((query) => query.isFetching)} onClick={() => void Promise.all(queries.map((query) => query.refetch()))}>Try again</Button>
            </div>
        );
    }

    if (queries.every((query) => query.isSuccess && query.data.total === 0)) {
        return (
            <div className="rounded-2xl border border-dashed border-control px-6 py-12 text-center">
                <Search className="mx-auto mb-3 size-6 text-brand-link" aria-hidden="true" />
                <h2 className="text-xl font-semibold tracking-tight">No assets found</h2>
                <p className="mt-2 text-sm text-muted-foreground">{hasFilters ? "Try a different search or adjust your filters." : "Check back for new listings."}</p>
                {hasFilters && <Button onClick={onClearFilters} className="mt-5 h-11 px-5">Clear filters</Button>}
            </div>
        );
    }

    return (
        <div className="space-y-10">
            {requests.map(({ title, href }, index) => (
                <CategoryResults key={title} title={title} showMoreHref={href} result={queries[index]} preview={preview} page={page} setPage={setPage} />
            ))}
        </div>
    );
}

function CategoryResults({ title, showMoreHref, result, preview, page, setPage }: {
    title: string;
    showMoreHref: string;
    result: UseQueryResult<BrowseAssetsResponse>;
    preview: boolean;
    page: number;
    setPage: (page: number) => void;
}) {
    const { data, isLoading, isFetching, refetch } = result;
    const error = result.isError && !data;
    const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
    const pageNumbers = Array.from(new Set([1, page - 1, page, page + 1, totalPages]))
        .filter((number) => number >= 1 && number <= totalPages).sort((a, b) => a - b);

    if (data && data.total === 0) return null;

    return (
        <section aria-label={title}>
            <h2 className="mb-3 border-b border-border pb-3 text-2xl font-semibold tracking-tight">{title}</h2>
            <div aria-live="polite" aria-atomic="true" className="mb-4 text-xs text-muted-foreground">
                {isLoading ? "Finding creative assets…" : error ? "Assets are currently unavailable" : data ? `${data.total.toLocaleString()} ${data.total === 1 ? "asset" : "assets"} to explore` : ""}
            </div>
            {isLoading && <div aria-hidden="true" className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: preview ? CATEGORY_PREVIEW_SIZE : 6 }).map((_, index) => (
                <div key={index} className="overflow-hidden rounded-xl border border-border bg-white">
                    <div className="aspect-[4/3] animate-pulse bg-muted motion-reduce:animate-none" />
                    <div className="space-y-3 p-4"><div className="h-3 w-3/4 animate-pulse rounded bg-muted motion-reduce:animate-none" /><div className="h-3 w-1/2 animate-pulse rounded bg-muted motion-reduce:animate-none" /></div>
                </div>
            ))}</div>}
            {error && <div role="alert" className="rounded-xl border border-border bg-background px-6 py-12 text-center">
                <p className="text-sm text-muted-foreground">This category couldn’t load.</p>
                <Button variant="outline" onClick={() => void refetch()} disabled={isFetching} className="mt-4 h-11">Try again</Button>
            </div>}
            {data && !error && data.items.length > 0 && <>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">{data.items.map((asset) => asset.category === "SOUND_EFFECT" ? <AudioAssetRow key={asset.id} asset={asset} /> : asset.category === "FONT" ? <FontAssetRow key={asset.id} asset={asset} /> : <AssetCard key={asset.id} asset={asset} variant="compact" catalog />)}</div>
                {preview ? data.total > CATEGORY_PREVIEW_SIZE && (
                    <div className="mt-5 flex justify-center">
                        <Button asChild variant="outline" className="border-border bg-background text-brand-link hover:bg-muted">
                            <Link to={showMoreHref} aria-label={`Show more ${title}`}>Show more<ChevronRight className="size-4" aria-hidden="true" /></Link>
                        </Button>
                    </div>
                ) : <div className="mt-12 border-t border-border pt-8">
                    {totalPages > 1 && <nav aria-label={`${title} pagination`} className="flex items-center justify-center gap-2">
                        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)} className={cn("flex size-10 items-center justify-center rounded-lg bg-muted text-brand-link hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40", FOCUS)}><ChevronLeft className="size-4" aria-hidden="true" /></button>
                        {pageNumbers.map((number, index) => <span key={number} className="flex items-center gap-2">
                            {index > 0 && number - pageNumbers[index - 1] > 1 && <span className="px-1 text-muted-foreground">…</span>}
                            <button type="button" aria-label={`Page ${number}`} aria-current={number === page ? "page" : undefined} onClick={() => setPage(number)} className={cn("size-10 rounded-lg text-sm font-medium", number === page ? "bg-primary text-white shadow-sm" : "border border-border bg-background text-brand-link hover:bg-muted", FOCUS)}>{number}</button>
                        </span>)}
                        <button type="button" aria-label="Next page" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className={cn("flex size-10 items-center justify-center rounded-lg bg-muted text-brand-link hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40", FOCUS)}><ChevronRight className="size-4" aria-hidden="true" /></button>
                    </nav>}
                    <p className="mt-5 text-center text-xs text-muted-foreground">Showing {(data.page - 1) * data.pageSize + 1}–{Math.min(data.page * data.pageSize, data.total)} of {data.total.toLocaleString()} results</p>
                </div>}
            </>}
        </section>
    );
}
