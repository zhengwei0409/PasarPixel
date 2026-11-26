import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, ChevronDown, Search } from "lucide-react";
import AssetSection from "@/components/home/AssetSection";
import AssetCard from "@/components/marketplace/AssetCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBrowseAssets } from "@/hooks/useAsset";
import { cn } from "@/lib/utils";
import type { AssetCategory } from "@/types/asset";
import "./HomePage.css";

const CATEGORIES = [
    { value: "ALL", label: "All assets" },
    { value: "THREE_D_MODEL", label: "3D models" },
    { value: "IMAGE", label: "Images" },
    { value: "VIDEO", label: "Videos" },
    { value: "SOUND_EFFECT", label: "Audio" },
    { value: "FONT", label: "Fonts" },
    { value: "ANIMATION", label: "Animations" },
] satisfies { value: AssetCategory | "ALL"; label: string }[];

const TRENDING_LIMIT = 4;
const NEW_RELEASES_LIMIT = 12;

export default function HomePage() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const keyword = searchParams.get("keyword") ?? "";
    const category = CATEGORIES.find(({ value }) => value === searchParams.get("category"))?.value ?? "ALL";
    const trending = useBrowseAssets({ sort: "best_selling", page: 1, pageSize: TRENDING_LIMIT });
    const newReleases = useBrowseAssets({ sort: "newest", page: 1, pageSize: NEW_RELEASES_LIMIT });
    const latest = newReleases.data?.items[0];

    function updateSearchDraft(field: "keyword" | "category", value: string) {
        const next = new URLSearchParams(searchParams);
        if (!value || (field === "category" && value === "ALL")) next.delete(field);
        else next.set(field, value);
        setSearchParams(next, { replace: true, preventScrollReset: true });
    }

    return (
        <main className="home-page min-h-[calc(100dvh-73px)]">
            <section aria-labelledby="home-heading" className="border-b border-[var(--home-line)] bg-[var(--home-hero)]">
                <div className={cn("home-content grid items-center gap-9 py-10 sm:gap-12 sm:py-14 lg:py-16",
                    (latest || newReleases.isPending) && "lg:grid-cols-[minmax(0,1.22fr)_minmax(0,0.78fr)]")}>
                    <div className="min-w-0">
                        <h1 id="home-heading" className="max-w-[680px] text-balance text-[clamp(2.5rem,6.4vw,5.25rem)] leading-[1.02] font-bold tracking-[-0.04em]">
                            Digital assets for <span className="text-[var(--home-accent)]">your next project.</span>
                        </h1>
                        <p className="mt-5 max-w-[46ch] text-lg leading-7 text-[var(--home-muted)]">
                            Shop 3D models, images, videos, audio, fonts and animations.
                        </p>

                        <form
                            role="search"
                            aria-label="Find digital assets"
                            className="mt-7 max-w-[33rem] sm:mt-8"
                            onSubmit={(event) => {
                                event.preventDefault();
                                const params = new URLSearchParams();
                                const term = keyword.trim();
                                if (term) params.set("keyword", term);
                                if (category !== "ALL") params.set("category", category);
                                navigate({ pathname: "/marketplace", search: params.toString() });
                            }}
                        >
                            <div className="flex items-center gap-2 rounded-xl border border-[var(--home-control-line)] bg-white p-1.5 sm:gap-3">
                                <Search className="ms-2 size-5 shrink-0 text-[var(--home-muted)]" aria-hidden="true" />
                                <Input
                                    type="search"
                                    aria-label="Search assets"
                                    placeholder="Search assets"
                                    value={keyword}
                                    onChange={(event) => updateSearchDraft("keyword", event.target.value)}
                                    className="h-11 min-w-0 flex-1 rounded-md border-0 bg-white px-1 text-base shadow-none placeholder:text-[var(--home-muted)] focus-visible:ring-2 focus-visible:ring-[var(--home-accent)] md:text-base"
                                />
                                <Button type="submit" className="h-11 shrink-0 rounded-lg bg-[var(--home-accent)] px-4 text-base font-semibold text-white hover:bg-[var(--home-accent-hover)] focus-visible:ring-[var(--home-accent)] sm:px-6">
                                    Search
                                </Button>
                            </div>
                            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-4">
                                <label className="flex min-w-0 items-center gap-2 text-base font-medium text-[var(--home-muted)]">
                                    <span className="shrink-0">Search in</span>
                                    <span className="relative">
                                        <select
                                            value={category}
                                            onChange={(event) => updateSearchDraft("category", event.target.value)}
                                            className="home-focus min-h-11 w-36 cursor-pointer appearance-none rounded-lg border border-[var(--home-control-line)] bg-white py-2 ps-3 pe-8 text-base font-semibold text-[var(--home-ink)]"
                                        >
                                            {CATEGORIES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute end-2.5 top-1/2 size-4 -translate-y-1/2 text-[var(--home-accent)]" aria-hidden="true" />
                                    </span>
                                </label>
                                <Link to="/marketplace" aria-label="Browse all assets" className="home-link home-focus inline-flex min-h-11 items-center gap-1.5 rounded-sm text-base font-semibold">
                                    Browse all <ArrowRight className="size-4" aria-hidden="true" />
                                </Link>
                            </div>
                        </form>
                    </div>

                    {latest ? (
                        <section aria-labelledby="latest-release-heading" className="min-w-0">
                            <h2 id="latest-release-heading" className="mb-2.5 text-xl font-semibold tracking-[-0.02em]">
                                Latest release
                            </h2>
                            <AssetCard asset={latest} variant="showcase" />
                        </section>
                    ) : newReleases.isPending ? (
                        <div aria-hidden="true" className="aspect-[4/3] rounded-2xl bg-[var(--home-tint)] motion-safe:animate-pulse" />
                    ) : null}
                </div>
            </section>

            <AssetSection title="Trending" sort="best_selling" layout="grid" limit={TRENDING_LIMIT} query={trending} />
            <AssetSection title="New releases" sort="newest" layout="scroller" limit={NEW_RELEASES_LIMIT} query={newReleases} />

            <footer className="bg-[var(--home-ink)] text-white">
                <div className="home-content flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-5">
                    <p className="text-base font-semibold">PasarPixel</p>
                    <Link to="/verify" className="inline-flex min-h-11 items-center gap-2 rounded-sm text-base font-medium text-[var(--home-coral)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4">
                        Verify a license <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                </div>
            </footer>
        </main>
    );
}
