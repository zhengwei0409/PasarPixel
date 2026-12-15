import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Box, Film, ImageIcon, Layers, Music2, Star, Type } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AiBadge } from "@/components/marketplace/AiBadge";
import StarRating from "@/components/marketplace/StarRating";
import type { BrowseAssetItem, Currency } from "@/types/asset";
import { formatPrice, formatSol } from "@/lib/price";
import { cardThumbnailUrl } from "@/lib/assetThumbnail";
import { shopDisplay } from "@/lib/store";
import { useCurrencyStore } from "@/stores/currencyStore";

const CATEGORIES = {
    THREE_D_MODEL: { label: "3D model", icon: Box, palette: "bg-[var(--home-hero)] text-[var(--home-ink)]" },
    IMAGE: { label: "Image", icon: ImageIcon, palette: "bg-[var(--home-lavender)] text-[var(--home-ink)]" },
    VIDEO: { label: "Video", icon: Film, palette: "bg-[var(--home-accent)] text-white" },
    SOUND_EFFECT: { label: "Audio", icon: Music2, palette: "bg-[var(--home-coral)] text-[var(--home-ink)]" },
    FONT: { label: "Font", icon: Type, palette: "bg-[var(--home-ink)] text-white" },
    ANIMATION: { label: "Animation", icon: Layers, palette: "bg-[var(--home-coral)] text-[var(--home-ink)]" },
} satisfies Record<BrowseAssetItem["category"], { label: string; icon: typeof Box; palette: string }>;

type CardVariant = "default" | "featured" | "compact" | "marketplace" | "list" | "home";

function startingPriceLabel(asset: BrowseAssetItem, displayCurrency: Currency): string {
    if (asset.listingType === "BLOCKCHAIN") {
        return formatSol(asset.priceSol);
    }
    const prices = [asset.pricePersonal, asset.priceCommercial]
        .map((p) => (p === null ? null : parseFloat(p)))
        .filter((n): n is number => n !== null && !isNaN(n));
    if (prices.length === 0) return "—";
    const min = Math.min(...prices);
    if (min === 0) return "Free";
    return `from ${formatPrice(min, asset.currency, displayCurrency)}`;
}

function AssetPreview({ asset, src, variant, catalog, categoryOnly }: {
    asset: BrowseAssetItem;
    src: string | null;
    variant: CardVariant;
    catalog: boolean;
    categoryOnly: boolean;
}) {
    const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");
    const { icon: CategoryIcon, label, palette } = CATEGORIES[asset.category];
    const market = variant === "marketplace" || variant === "list";
    let message = "Loading preview…";
    if (categoryOnly || !src) message = categoryOnly || variant === "home" || market ? label : "No image preview";
    else if (status === "failed") message = "Preview unavailable";

    return (
        <div className={cn(
            "relative w-full shrink-0 overflow-hidden",
            !catalog && "bg-muted text-muted-foreground",
            catalog && palette,
            (variant === "home" || market) && "aspect-[10/7] rounded-xl sm:rounded-2xl",
            market && status !== "loaded" && "bg-linear-to-br from-brand-peach via-muted to-brand-lavender/70 text-brand-link",
            variant === "list" && "w-24 sm:w-44",
            variant === "default" && "aspect-square",
            variant === "compact" && "aspect-[4/3]",
            variant === "featured" && "aspect-[16/9]",
        )}>
            {status !== "loaded" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3 text-center">
                    <CategoryIcon className={market ? "size-7 sm:size-10" : "size-12"} strokeWidth={1.5} aria-hidden="true" />
                    <span className={cn("font-medium", catalog && !market ? "text-base" : "text-sm", variant === "list" && "sr-only")}>{message}</span>
                </div>
            )}
            {src && status !== "failed" && (
                <img
                    src={src}
                    alt=""
                    loading="lazy"
                    onLoad={() => setStatus("loaded")}
                    onError={() => setStatus("failed")}
                    className={cn(
                        "absolute inset-0 size-full",
                        variant === "default" ? "object-contain" : "object-cover",
                        (!catalog || variant === "home" || market) && "motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105",
                        status !== "loaded" && "opacity-0",
                    )}
                />
            )}
            {asset.isAiGenerated && variant !== "list" && <AiBadge className="absolute start-2 top-2" />}
        </div>
    );
}

export default function AssetCard({ asset, variant = "default", catalog = false, useCategoryIcon = false }: {
    asset: BrowseAssetItem;
    variant?: CardVariant;
    catalog?: boolean;
    useCategoryIcon?: boolean;
}) {
    const isMarketplace = variant === "marketplace" || variant === "list";
    const usesCatalogStyle = catalog || variant === "home" || isMarketplace;
    const isCatalogCompact = catalog && variant === "compact";
    const categoryOnly = useCategoryIcon && (asset.category === "FONT" || asset.category === "SOUND_EFFECT");
    const thumbnailUrl = categoryOnly ? null : cardThumbnailUrl(asset);
    const displayCurrency = useCurrencyStore((s) => s.displayCurrency);
    const shop = shopDisplay(asset.seller);
    const navigate = useNavigate();

    return (
        <Link
            to={`/assets/${asset.id}`}
            className={cn(
                "group block overflow-hidden rounded-lg border bg-card transition-shadow motion-reduce:transition-none",
                usesCatalogStyle
                    ? "home-focus rounded-2xl border-[var(--home-line)] bg-white text-[var(--home-ink)] hover:border-[var(--home-accent)]"
                    : "hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
                isCatalogCompact && "flex w-full flex-col",
                (variant === "home" || isMarketplace) && "w-full border-0 bg-transparent motion-safe:transition-transform motion-safe:hover:-translate-y-1",
                variant === "list" && "flex items-center gap-3 p-2 hover:bg-white sm:gap-6 sm:p-3",
                !usesCatalogStyle && variant !== "default" && "rounded-xl border-border bg-white text-foreground hover:border-brand-lavender",
            )}
        >
            <AssetPreview
                key={`${asset.id}:${thumbnailUrl ?? ""}`}
                asset={asset}
                src={thumbnailUrl}
                variant={variant}
                catalog={usesCatalogStyle}
                categoryOnly={categoryOnly}
            />
            {variant === "home" || isMarketplace ? (
                <div className="@container min-w-0 flex-1">
                    <div className={cn("grid grid-cols-[minmax(0,1fr)] items-baseline gap-x-2 px-1 @min-[16rem]:grid-cols-[minmax(0,1fr)_auto]", variant !== "list" && "mt-2")}>
                        <h3 className="truncate font-bold tracking-tight @min-[16rem]:text-lg">{asset.title}</h3>
                        <p className="row-start-3 text-sm font-bold tabular-nums @min-[16rem]:col-start-2 @min-[16rem]:row-start-1 @min-[16rem]:text-base">{startingPriceLabel(asset, displayCurrency)}</p>
                        <div className="col-span-full mt-0.5 flex min-w-0 items-center justify-between gap-2 text-sm text-muted-foreground @min-[16rem]:text-base">
                            <p className="truncate">by {shop.name}</p>
                            {isMarketplace && asset.reviewCount > 0 && (
                                <span className="inline-flex shrink-0 items-center gap-1 text-sm" aria-label={`${asset.averageRating.toFixed(1)} out of 5 stars`}>
                                    <Star className="size-3.5 fill-primary text-primary" aria-hidden="true" />
                                    {asset.averageRating.toFixed(1)}
                                </span>
                            )}
                        </div>
                        {variant === "list" && asset.isAiGenerated && <AiBadge className="col-span-full mt-1 justify-self-start" />}
                    </div>
                </div>
            ) : usesCatalogStyle ? (
                <div className={cn(
                    "flex gap-y-2 px-4 py-3.5 text-base leading-6 sm:px-5",
                    isCatalogCompact ? "flex-1 flex-col" : "flex-wrap items-start justify-between gap-x-4",
                )}>
                    <div className={cn("min-w-0 space-y-1", !isCatalogCompact && "flex-1 basis-28")}>
                        <h3 className="line-clamp-2 text-lg leading-6 font-semibold tracking-[-0.015em] [overflow-wrap:anywhere]">{asset.title}</h3>
                        <p className="line-clamp-2 text-[var(--home-muted)] [overflow-wrap:anywhere]">By {shop.name}</p>
                    </div>
                    <div className={cn(
                        "text-[var(--home-muted)]",
                        isCatalogCompact ? "mt-auto flex flex-wrap items-baseline gap-x-2" : "space-y-1 text-right",
                    )}>
                        <p className="font-semibold tabular-nums text-[var(--home-ink)]">{startingPriceLabel(asset, displayCurrency)}</p>
                        {asset.listingType === "BLOCKCHAIN" && <p>Solana</p>}
                    </div>
                    <div className={cn("flex items-center justify-between gap-3 text-[var(--home-muted)]", !isCatalogCompact && "basis-full")}>
                        <span>{CATEGORIES[asset.category].label}</span>
                        {asset.reviewCount > 0 && (
                            <span className="inline-flex items-center gap-1" aria-label={`${asset.averageRating.toFixed(1)} out of 5 stars`}>
                                <Star className="size-4 fill-[var(--home-accent-text)] text-[var(--home-accent-text)]" aria-hidden="true" />
                                {asset.averageRating.toFixed(1)}
                            </span>
                        )}
                    </div>
                </div>
            ) : variant !== "default" ? (
                <div className={cn("space-y-2.5", variant === "featured" ? "p-5" : "p-4")}>
                    <div className="flex items-start justify-between gap-3">
                        <h3 className="min-w-0 truncate text-sm font-medium tracking-[-0.02em]">{asset.title}</h3>
                        <span className="shrink-0 text-xs font-semibold text-brand-link">{startingPriceLabel(asset, displayCurrency)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                        <span className="min-w-0 truncate">By {shop.name}</span>
                        {asset.reviewCount > 0 && (
                            <span className="flex shrink-0 items-center gap-1" aria-label={`${asset.averageRating.toFixed(1)} out of 5 stars`}>
                                <Star className="size-3 fill-brand-lavender text-brand-lavender" aria-hidden="true" />
                                {asset.averageRating.toFixed(1)}
                            </span>
                        )}
                    </div>
                    {variant === "compact" && <p className="text-[10px] tracking-wide text-muted-foreground">{CATEGORIES[asset.category].label}</p>}
                </div>
            ) : (
                <div className="space-y-1 p-3">
                    <div className="flex items-start justify-between gap-2">
                        <h3 className="line-clamp-1 text-sm font-medium">{asset.title}</h3>
                        <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
                            {CATEGORIES[asset.category].label}
                        </span>
                    </div>
                    <div
                        role="link"
                        tabIndex={0}
                        onClick={(e) => {
                            e.preventDefault();
                            navigate(`/stores/${asset.seller.userId}`);
                        }}
                        className="flex w-fit items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground hover:underline"
                    >
                        <Avatar size="sm">
                            {shop.logoUrl && <AvatarImage src={shop.logoUrl} alt={shop.name} />}
                            <AvatarFallback>{shop.initial}</AvatarFallback>
                        </Avatar>
                        <span className="truncate">{shop.name}</span>
                    </div>
                    <p className="text-sm font-semibold">{startingPriceLabel(asset, displayCurrency)}</p>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        {asset.reviewCount > 0 ? (
                            <>
                                <StarRating value={asset.averageRating} size={12} />
                                <span>
                                    {asset.averageRating.toFixed(1)} ({asset.reviewCount})
                                </span>
                            </>
                        ) : (
                            <span className="text-muted-foreground/60">No reviews</span>
                        )}
                    </div>
                </div>
            )}
        </Link>
    );
}
