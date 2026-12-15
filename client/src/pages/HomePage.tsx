import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import AssetSection from "@/components/home/AssetSection";
import FeaturedCarousel from "@/components/home/FeaturedCarousel";
import CatalogSearch from "@/components/marketplace/CatalogSearch";
import { CATEGORIES } from "@/lib/catalogCategories";
import { useBrowseAssets } from "@/hooks/useAsset";
import "./HomePage.css";

const TRENDING_LIMIT = 4;
const NEW_RELEASES_LIMIT = 12;

function HomeSearch() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const keyword = searchParams.get("keyword") ?? "";
    const category = CATEGORIES.find(({ value }) => value === searchParams.get("category"))?.value ?? "ALL";

    function updateSearchDraft(field: "keyword" | "category", value: string) {
        const next = new URLSearchParams(searchParams);
        if (!value || (field === "category" && value === "ALL")) next.delete(field);
        else next.set(field, value);
        setSearchParams(next, { replace: true, preventScrollReset: true });
    }

    return (
        <div className="@container min-w-0">
            <h1 id="home-heading" className="font-bold tracking-[-0.045em]">
                Digital assets for <span className="block text-primary">your next project.</span>
            </h1>
            <div className="mt-6 @md:mt-8">
                <CatalogSearch
                    keyword={keyword}
                    category={category}
                    onChange={updateSearchDraft}
                    onSubmit={() => {
                        const params = new URLSearchParams();
                        if (keyword.trim()) params.set("keyword", keyword.trim());
                        if (category !== "ALL") params.set("category", category);
                        navigate({ pathname: "/marketplace", search: params.toString() });
                    }}
                />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 text-sm font-semibold sm:mt-3 sm:gap-x-5 sm:text-base">
                <span>Popular</span>
                {["Textures", "Icons", "Mockups"].map((term) => (
                    <Link key={term} to={`/marketplace?keyword=${term}`} className="home-link home-focus inline-flex min-h-11 items-center rounded-sm underline">
                        {term}
                    </Link>
                ))}
            </div>
        </div>
    );
}

export default function HomePage() {
    const trending = useBrowseAssets({ sort: "best_selling", page: 1, pageSize: TRENDING_LIMIT });
    const newReleases = useBrowseAssets({ sort: "newest", page: 1, pageSize: NEW_RELEASES_LIMIT });

    return (
        <main className="home-page min-h-[calc(100dvh-73px)]">
            <section aria-labelledby="home-heading" className="home-hero">
                <div className="catalog-content home-hero-content">
                    <HomeSearch />
                    <FeaturedCarousel assets={newReleases.data?.items ?? []} />
                </div>
            </section>
            <nav aria-label="Asset categories" className="border-b">
                <div className="catalog-content grid grid-cols-3 py-2 md:grid-cols-6">
                    {CATEGORIES.map(({ value, label, icon: Icon }) => (
                        <Link key={value} to={`/marketplace?category=${value}`}
                            className="home-category home-focus flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-sm font-medium hover:text-brand-link md:flex-row md:gap-2 md:text-base lg:gap-3 lg:text-lg">
                            <Icon aria-hidden="true" className="size-5 text-primary lg:size-7" strokeWidth={1.75} />
                            {label}
                        </Link>
                    ))}
                </div>
            </nav>

            <AssetSection title="Trending" sort="best_selling" layout="grid" limit={TRENDING_LIMIT} query={trending} />
            <AssetSection title="New releases" sort="newest" layout="scroller" limit={NEW_RELEASES_LIMIT} query={newReleases} />

            <footer className="bg-[var(--home-ink)] text-white">
                <div className="catalog-content flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-5">
                    <p className="text-base font-semibold">PasarPixel</p>
                    <Link to="/verify" className="inline-flex min-h-11 items-center gap-2 rounded-sm text-base font-medium text-[var(--home-coral)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4">
                        Verify a license <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                </div>
            </footer>
        </main>
    );
}
