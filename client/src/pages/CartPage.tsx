import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import FloatingShapes from "@/components/home/FloatingShapes";
import { isAxiosError } from "axios";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Box, CreditCard, Download, Info, LockKeyhole, Music, ShieldCheck, ShoppingBag, Trash2, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart, useUpdateCartItemLicense, useRemoveFromCart } from "@/hooks/useCart";
import { useCheckout } from "@/hooks/useCheckout";
import { formatPrice, convertFiat } from "@/lib/price";
import { useCurrencyStore } from "@/stores/currencyStore";
import type { AssetCategory, Currency } from "@/types/asset";
import type { CartItemWithAsset, LicenseType } from "@/types/cart";

const CATEGORY_LABELS: Record<AssetCategory, string> = {
    THREE_D_MODEL: "3D model",
    IMAGE: "Image",
    VIDEO: "Video",
    SOUND_EFFECT: "Audio",
    FONT: "Font",
    ANIMATION: "Animation",
};

const pageClass = "relative isolate min-h-[calc(100dvh-73px)] bg-background text-foreground";
const focusClass = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

function itemPrice(item: CartItemWithAsset): string | null {
    return item.licenseType === "PERSONAL" ? item.asset.pricePersonal : item.asset.priceCommercial;
}

function itemPriceIn(item: CartItemWithAsset, currency: Currency): number {
    const raw = itemPrice(item);
    if (raw === null) return 0;
    const n = parseFloat(raw);
    if (isNaN(n)) return 0;
    return convertFiat(n, item.asset.currency, currency);
}

export default function CartPage() {
    const { data, isLoading, error, refetch } = useCart();
    const updateLicense = useUpdateCartItemLicense();
    const removeItem = useRemoveFromCart();
    const checkout = useCheckout();
    const currency = useCurrencyStore((s) => s.displayCurrency);
    const cartBusy = updateLicense.isPending || removeItem.isPending || checkout.isPending;
    // Newly added assets are selected by default; deselections survive cart refetches.
    const [excludedItemIds, setExcludedItemIds] = useState<Set<number>>(() => new Set());
    const items = data?.items ?? [];
    const selectedItems = items.filter((item) => !excludedItemIds.has(item.id));
    const allSelected = items.length > 0 && selectedItems.length === items.length;
    const sellerGroups = new Map<number, CartItemWithAsset[]>();
    for (const item of selectedItems) {
        const group = sellerGroups.get(item.asset.sellerId);
        if (group) group.push(item);
        else sellerGroups.set(item.asset.sellerId, [item]);
    }
    const checkoutError = isAxiosError<{ error?: string }>(checkout.error) ? checkout.error.response?.data?.error : undefined;

    function toggleItem(itemId: number) {
        setExcludedItemIds((previous) => {
            const next = new Set(previous);
            if (next.has(itemId)) next.delete(itemId);
            else next.add(itemId);
            return next;
        });
    }

    function handleCheckout(sellerItems: CartItemWithAsset[]) {
        if (cartBusy || sellerItems.length === 0) return;
        checkout.mutate({ currency, cartItemIds: sellerItems.map((item) => item.id) }, {
            onSuccess: (url) => {
                window.location.href = url;
            },
        });
    }

    if (isLoading) {
        return (
            <main className={pageClass} aria-busy="true" aria-label="Loading your shopping cart">
                <FloatingShapes />
                <div className="relative z-10">
                    <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8 lg:py-16">
                        <div className="h-9 w-64 animate-pulse rounded bg-muted motion-reduce:animate-none" />
                        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
                            <div className="space-y-6">
                                {[0, 1, 2].map((i) => (
                                    <div key={i} className="h-44 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
                                ))}
                            </div>
                            <div className="h-96 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
                        </div>
                    </div>
                </div>
            </main>
        );
    }

    if (error) {
        return (
            <main className={`${pageClass} px-5 py-24 text-center`}>
                <FloatingShapes />
                <div className="relative z-10">
                    <h1 className="text-2xl font-semibold tracking-tight">Couldn’t load your cart</h1>
                    <p role="alert" className="mt-3 text-sm text-muted-foreground">Please try again to see your saved assets.</p>
                    <Button onClick={() => void refetch()} className="mt-6 h-11 bg-primary px-6 text-white hover:bg-primary-hover">Try again</Button>
                </div>
            </main>
        );
    }

    if (items.length === 0) {
        return (
            <main className={`${pageClass} px-5 py-24 text-center sm:py-32`}>
                <FloatingShapes />
                <div className="relative z-10">
                    <div className="mx-auto mb-6 flex size-20 items-center justify-center rounded-full bg-muted text-brand-link">
                        <ShoppingBag className="size-8" aria-hidden="true" />
                    </div>
                    <h1 className="text-3xl font-semibold tracking-[-0.04em]">Your cart is empty</h1>
                    <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-muted-foreground">Discover creative assets and find the perfect finishing touch for your next project.</p>
                    <Button asChild className="mt-7 h-11 bg-primary px-6 text-white hover:bg-primary-hover">
                        <Link to="/marketplace">Explore the marketplace</Link>
                    </Button>
                </div>
            </main>
        );
    }

    const subtotal = selectedItems.reduce((sum, item) => sum + itemPriceIn(item, currency), 0);
    const totalLabel = formatPrice(subtotal, currency, currency, { zeroAsFree: false });

    return (
        <main className={pageClass}>
            <FloatingShapes />
            <div className="relative z-10">
                <div className="mx-auto max-w-[1200px] px-5 py-10 sm:px-8 sm:py-14 lg:py-16">
                    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-12 xl:gap-16">
                        <section aria-labelledby="cart-heading" className="min-w-0">
                            <h1 id="cart-heading" className="text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">
                                Your Shopping Cart <span className="whitespace-nowrap">({items.length} {items.length === 1 ? "Item" : "Items"})</span>
                            </h1>
                            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                                <label className="inline-flex cursor-pointer items-center gap-2 py-2">
                                    <input
                                        type="checkbox"
                                        checked={allSelected}
                                        ref={(input) => { if (input) input.indeterminate = selectedItems.length > 0 && !allSelected; }}
                                        disabled={cartBusy}
                                        onChange={(event) => setExcludedItemIds(event.target.checked ? new Set() : new Set(items.map((item) => item.id)))}
                                        className={`size-4 cursor-pointer rounded accent-primary disabled:cursor-wait ${focusClass}`}
                                    />
                                    Select all
                                </label>
                                <p aria-live="polite">{selectedItems.length} of {items.length} selected</p>
                            </div>

                            <ul className="mt-3 space-y-4">
                                {items.map((item) => {
                                    const asset = item.asset;
                                    const CategoryIcon = asset.category === "FONT" ? Type : asset.category === "SOUND_EFFECT" ? Music : null;
                                    const thumbnail = CategoryIcon ? undefined : asset.files.find((f) => f.purpose === "PREVIEW" && f.fileType.startsWith("image/"))
                                        ?? asset.files.find((f) => f.fileType.startsWith("image/"));

                                    return (
                                        <li
                                            key={item.id}
                                            className={`grid grid-cols-[16px_64px_minmax(0,1fr)] items-center gap-3 rounded-xl border bg-white p-3 shadow-[0_4px_16px_-8px_rgba(37,40,35,0.12)] transition-colors motion-reduce:transition-none sm:grid-cols-[16px_128px_minmax(0,1fr)] sm:gap-5 sm:p-5 ${
                                                excludedItemIds.has(item.id) ? "border-border" : "border-brand-lavender"
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                aria-label={`Select ${asset.title} for checkout`}
                                                checked={!excludedItemIds.has(item.id)}
                                                disabled={cartBusy}
                                                onChange={() => toggleItem(item.id)}
                                                className={`size-4 cursor-pointer rounded accent-primary disabled:cursor-wait ${focusClass}`}
                                            />
                                            <Link to={`/assets/${asset.id}`} className={`aspect-square overflow-hidden rounded-lg bg-muted ${focusClass}`} aria-label={`View ${asset.title}`}>
                                                {CategoryIcon ? (
                                                    <div className="flex h-full items-center justify-center text-brand-link">
                                                        <CategoryIcon className="size-8 sm:size-12" aria-hidden="true" />
                                                    </div>
                                                ) : (
                                                    <ImageWithFallback src={thumbnail?.previewUrl ?? thumbnail?.fileUrl} alt={asset.title} className="size-full object-cover" loading="lazy"
                                                        fallback={<div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
                                                            <Box className="size-7" aria-hidden="true" />
                                                            <span className="text-xs">No preview</span>
                                                        </div>}
                                                    />
                                                )}
                                            </Link>
                                            <div className="min-w-0">
                                                <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                                                    <h2 className="min-w-0 text-sm leading-6 font-semibold sm:text-base">
                                                        <Link to={`/assets/${asset.id}`} className={`rounded-sm hover:text-brand-link ${focusClass}`}>{asset.title}</Link>
                                                    </h2>
                                                    <p className="shrink-0 text-base font-semibold tabular-nums">{formatPrice(itemPrice(item), asset.currency, currency)}</p>
                                                </div>
                                                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
                                                    <select
                                                        aria-label={`License for ${asset.title}`}
                                                        value={item.licenseType}
                                                        disabled={cartBusy}
                                                        onChange={(event) => updateLicense.mutate({ cartItemId: item.id, licenseType: event.target.value as LicenseType })}
                                                        className="max-w-full cursor-pointer rounded-md border border-border bg-muted px-2 py-1.5 text-[11px] text-brand-link focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-60"
                                                    >
                                                        <option value="PERSONAL" disabled={asset.pricePersonal === null}>Personal License</option>
                                                        <option value="COMMERCIAL" disabled={asset.priceCommercial === null}>Commercial License</option>
                                                    </select>
                                                    <span className="hidden size-1 rounded-full bg-muted-foreground sm:block" aria-hidden="true" />
                                                    <span>{CATEGORY_LABELS[asset.category]}</span>
                                                </div>
                                                <button type="button" onClick={() => removeItem.mutate(item.id)} disabled={cartBusy} className={`mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-sm py-1 text-xs text-muted-foreground transition-colors hover:text-destructive disabled:cursor-wait disabled:opacity-50 motion-reduce:transition-none ${focusClass}`}>
                                                    <Trash2 className="size-3.5" aria-hidden="true" />
                                                    {removeItem.isPending && removeItem.variables === item.id ? "Removing…" : "Remove"}
                                                    <span className="sr-only"> {asset.title}</span>
                                                </button>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                            {(updateLicense.isError || removeItem.isError) && (
                                <p role="alert" className="mt-3 text-sm text-destructive">Could not {updateLicense.isError ? "update the license" : "remove the item"}. Please try again.</p>
                            )}
                            <Link to="/marketplace" className={`mt-6 inline-flex items-center gap-2 rounded-sm py-2 text-sm font-medium text-brand-link hover:text-foreground ${focusClass}`}>
                                <ArrowLeft className="size-4" aria-hidden="true" /> Continue Shopping
                            </Link>
                        </section>

                        <aside aria-labelledby="summary-heading" className="lg:sticky lg:top-8">
                            <div className="rounded-xl border border-border bg-white p-6 shadow-[0_16px_48px_-24px_rgba(37,40,35,0.15)] sm:p-7">
                                <h2 id="summary-heading" className="text-xl font-semibold tracking-[-0.035em]">Order Summary</h2>
                                <dl className="mt-7 space-y-4 text-sm">
                                    <div className="flex items-center justify-between gap-3">
                                        <dt className="text-muted-foreground">Subtotal <span className="text-xs">({selectedItems.length} {selectedItems.length === 1 ? "item" : "items"})</span></dt>
                                        <dd className="font-medium tabular-nums">{totalLabel}</dd>
                                    </div>
                                    <div className="flex items-center justify-between gap-3">
                                        <dt className="text-muted-foreground">Delivery</dt>
                                        <dd className="text-xs font-medium text-brand-link">Digital download</dd>
                                    </div>
                                    <div className="flex items-center justify-between gap-3 border-t border-border pt-5">
                                        <dt className="font-semibold">Total <span className="text-xs font-normal text-muted-foreground">({currency})</span></dt>
                                        <dd className="text-2xl font-semibold tracking-tight tabular-nums" aria-live="polite">{totalLabel}</dd>
                                    </div>
                                </dl>
                                {sellerGroups.size > 1 && <p className="mt-4 text-xs leading-5 text-muted-foreground">Each seller is paid separately. Other items stay in your cart.</p>}
                                <div className="mt-6 space-y-2">
                                    {Array.from(sellerGroups, ([sellerId, sellerItems]) => {
                                        const firstItem = sellerItems[0];
                                        const extraItems = sellerItems.length - 1;
                                        const groupLabel = extraItems > 0 ? `${firstItem.asset.title} + ${extraItems} more` : firstItem.asset.title;
                                        const redirecting = checkout.isPending && checkout.variables?.cartItemIds[0] === sellerItems[0].id;
                                        return (
                                            <div key={sellerId} className="space-y-1.5">
                                                {sellerGroups.size > 1 && (
                                                    <div id={`checkout-group-${sellerId}`} className="flex items-baseline justify-between gap-2 text-xs">
                                                        <span className="min-w-0 break-words text-muted-foreground">{groupLabel}</span>
                                                        <span className="shrink-0 font-medium tabular-nums">
                                                            {formatPrice(sellerItems.reduce((sum, item) => sum + itemPriceIn(item, currency), 0), currency, currency, { zeroAsFree: false })}
                                                        </span>
                                                    </div>
                                                )}
                                                <Button size="lg" onClick={() => handleCheckout(sellerItems)} disabled={cartBusy}
                                                    aria-describedby={sellerGroups.size > 1 ? `checkout-group-${sellerId}` : undefined}
                                                    className="min-h-12 w-full gap-2 rounded-lg bg-primary text-white hover:bg-primary-hover focus-visible:ring-ring/40">
                                                    <LockKeyhole className="size-4 shrink-0" aria-hidden="true" />
                                                    {redirecting ? "Redirecting…" : "Pay"}
                                                </Button>
                                            </div>
                                        );
                                    })}
                                </div>
                                {selectedItems.length === 0 && <p className="mt-3 text-center text-xs text-muted-foreground">Select at least one asset to check out.</p>}
                                {checkout.isError && <p role="alert" className="mt-3 text-xs leading-5 text-destructive">{checkoutError ?? "Could not start checkout. Please try again."}</p>}
                                <p className="mt-4 text-center text-[9px] font-medium tracking-[0.14em] text-muted-foreground">SECURE PAYMENTS POWERED BY STRIPE</p>
                                <div className="mt-3 flex items-center justify-center gap-5 text-muted-foreground" aria-hidden="true">
                                    <CreditCard className="size-5" />
                                    <LockKeyhole className="size-5" />
                                    <ShieldCheck className="size-5" />
                                </div>
                                <div className="mt-7 flex items-start gap-3 rounded-lg bg-muted p-4">
                                    <Info className="mt-0.5 size-4 shrink-0 text-brand-link" aria-hidden="true" />
                                    <div>
                                        <h3 className="text-xs font-medium">Instant Digital Delivery</h3>
                                        <p className="mt-1 text-[11px] leading-[1.6] text-muted-foreground">Your assets will be available in your purchase history after payment is complete.</p>
                                    </div>
                                </div>
                            </div>
                            <p className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                                <Download className="size-3.5" aria-hidden="true" /> Great finds. Ready for your next idea.
                            </p>
                        </aside>
                    </div>
                </div>
                <footer className="border-t border-border px-5 py-7 sm:px-8">
                    <p className="mx-auto max-w-[1136px] text-xs text-muted-foreground">PasarPixel <span className="mx-2 text-brand-lavender">/</span> Creative assets. New possibilities.</p>
                </footer>
            </div>
        </main>
    );
}
