import { ChevronDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATEGORIES } from "@/lib/catalogCategories";

interface CatalogSearchProps {
    keyword: string;
    category: string;
    onChange: (field: "keyword" | "category", value: string) => void;
    onSubmit: () => void;
}

export default function CatalogSearch({ keyword, category, onChange, onSubmit }: CatalogSearchProps) {
    return (
        <form
            role="search"
            aria-label="Find digital assets"
            className="catalog-search glass-surface flex items-center gap-1 rounded-full border p-1.5 ps-3 @md:gap-3"
            onSubmit={(event) => { event.preventDefault(); onSubmit(); }}
        >
            <div className="relative shrink-0">
                <select
                    aria-label="Search category"
                    value={category}
                    onChange={(event) => onChange("category", event.target.value)}
                    className="home-focus h-11 cursor-pointer appearance-none rounded-full bg-transparent ps-1 pe-5 text-sm font-semibold @md:ps-3 @md:pe-8 @md:text-base"
                >
                    <option value="ALL">All assets</option>
                    {CATEGORIES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute end-0 top-1/2 size-4 -translate-y-1/2 text-primary @md:end-2" aria-hidden="true" />
            </div>
            <span className="h-6 border-s border-control/40" aria-hidden="true" />
            <Search className="hidden size-5 shrink-0 text-muted-foreground @lg:block" aria-hidden="true" />
            <Input
                type="search"
                aria-label="Search assets"
                placeholder="Search assets"
                value={keyword}
                onChange={(event) => onChange("keyword", event.target.value)}
                className="h-11 flex-1 rounded-md border-0 px-1 shadow-none focus-visible:ring-2 md:text-base"
            />
            <Button type="submit" aria-label="Search" className="size-11 rounded-full px-0 text-base font-semibold hover:bg-primary-hover @sm:w-auto @sm:px-5">
                <Search className="size-5 @sm:hidden" aria-hidden="true" />
                <span className="hidden @sm:inline">Search</span>
            </Button>
        </form>
    );
}
