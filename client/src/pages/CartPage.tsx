import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { isAxiosError } from "axios";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Box, ChevronDown, Download, LockKeyhole, Music, ShieldCheck, ShoppingBag, Trash2, Type } from "lucide-react";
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

    const subtotal = selectedItems.reduce((sum, item) => sum + itemPriceIn(item, currency), 0);
    const totalLabel = formatPrice(subtotal, currency, currency, { zeroAsFree: false });

    return (
        <main className="min-h-[calc(100dvh-73px)]">
            <header className="catalog-hero">
                <div className="catalog-content flex flex-wrap items-center justify-between gap-4 py-7 md:py-10">
                    <h1 id="cart-heading" className="flex items-baseline gap-3 text-4xl font-bold tracking-[-0.04em] lg:text-5xl">
                        Shopping cart
                        {!isLoading && !error && <span className="text-xl tracking-tight text-brand-link sm:text-2xl">({items.length})</span>}
                    </h1>
                    {!!items.length && (
                        <Button asChild variant="outline" className="glass-surface h-12 rounded-full px-5 font-semibold">
                            <Link to="/marketplace"><ArrowLeft />Continue shopping</Link>
                        </Button>
                    )}
                </div>
            </header>
            <div className="catalog-content py-6 sm:py-8">
                {isLoading ? (
                    <div role="status" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
                        <span className="sr-only">Loading your shopping cart…</span>
                        <div className="space-y-4">
                            {[0, 1, 2].map((i) => <div key={i} className="h-40 rounded-2xl bg-muted motion-safe:animate-pulse" />)}
                        </div>
                        <div className="h-96 rounded-2xl bg-muted motion-safe:animate-pulse" />
                    </div>
                ) : error ? (
                    <div className="rounded-3xl border bg-white px-5 py-16 text-center">
                        <h2 className="text-2xl font-bold tracking-tight">Couldn’t load your cart</h2>
                        <p role="alert" className="mt-3 text-sm text-muted-foreground">Please try again to see your saved assets.</p>
                        <Button onClick={() => void refetch()} className="mt-6 h-11 rounded-full px-6">Try again</Button>
                    </div>
                ) : !items.length ? (
                    <div className="rounded-3xl border border-dashed border-brand-lavender bg-white px-5 py-16 text-center sm:py-24">
                        <div className="mx-auto mb-5 grid size-16 place-items-center rounded-full bg-muted text-brand-link">
                            <ShoppingBag className="size-7" aria-hidden="true" />
                        </div>
                        <h2 className="text-3xl font-bold tracking-tight">Your cart is empty</h2>
                        <p className="mt-3 text-muted-foreground">Add an asset from the marketplace to get started.</p>
                        <Button asChild className="mt-6 h-12 rounded-full px-6 font-semibold hover:bg-primary-hover">
                            <Link to="/marketplace">Explore the marketplace</Link>
                        </Button>
                    </div>
                ) : (
                    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(21rem,32%)] lg:gap-8">
                        <section aria-labelledby="cart-heading" className="min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-3 text-sm font-medium text-muted-foreground">
                                <label className="inline-flex cursor-pointer items-center gap-2 py-2">
                                    <input
                                        type="checkbox"
                                        checked={allSelected}
                                        ref={(input) => { if (input) input.indeterminate = selectedItems.length > 0 && !allSelected; }}
                                        disabled={cartBusy}
                                        onChange={(event) => setExcludedItemIds(event.target.checked ? new Set() : new Set(items.map((item) => item.id)))}
                                        className={`size-[18px] cursor-pointer rounded accent-primary disabled:cursor-wait ${focusClass}`}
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
                                            className={`grid grid-cols-[auto_4.25rem_minmax(0,1fr)] items-center gap-3 rounded-[1.25rem] border bg-white p-3 shadow-xs sm:grid-cols-[auto_8rem_minmax(0,1fr)] sm:gap-x-5 sm:p-5 xl:grid-cols-[auto_10rem_minmax(0,1fr)] ${
                                                excludedItemIds.has(item.id) ? "border-border/60" : "border-brand-lavender"
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                aria-label={`Select ${asset.title} for checkout`}
                                                checked={!excludedItemIds.has(item.id)}
                                                disabled={cartBusy}
                                                onChange={() => toggleItem(item.id)}
                                                className={`size-[18px] cursor-pointer rounded accent-primary disabled:cursor-wait sm:row-span-2 ${focusClass}`}
                                            />
                                            <Link to={`/assets/${asset.id}`} className={`grid aspect-square place-items-center overflow-hidden rounded-xl bg-linear-to-br from-brand-peach via-muted to-brand-lavender/70 text-brand-link sm:row-span-2 sm:aspect-[5/4] sm:rounded-2xl ${focusClass}`} aria-label={`View ${asset.title}`}>
                                                {CategoryIcon ? <CategoryIcon className="size-7 sm:size-10" aria-hidden="true" /> : (
                                                    <ImageWithFallback src={thumbnail?.previewUrl ?? thumbnail?.fileUrl} alt={asset.title} className="size-full object-cover" loading="lazy"
                                                        fallback={<Box className="size-7" aria-hidden="true" />} />
                                                )}
                                            </Link>
                                            <div className="flex min-w-0 flex-col items-start justify-between gap-x-3 gap-y-1 [overflow-wrap:anywhere] sm:flex-row sm:flex-wrap">
                                                <div className="min-w-0">
                                                    <h2 className="text-base font-bold tracking-tight sm:text-xl">
                                                        <Link to={`/assets/${asset.id}`} className={`rounded-sm hover:text-brand-link ${focusClass}`}>{asset.title}</Link>
                                                    </h2>
                                                    <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{CATEGORY_LABELS[asset.category]}</p>
                                                </div>
                                                <p className="font-bold tabular-nums sm:text-lg">{formatPrice(itemPrice(item), asset.currency, currency)}</p>
                                            </div>
                                            <div className="col-span-full flex min-w-0 flex-wrap items-center justify-between gap-2 sm:col-span-1">
                                                <div className="relative min-w-0">
                                                    <select
                                                        aria-label={`License for ${asset.title}`}
                                                        value={item.licenseType}
                                                        disabled={cartBusy}
                                                        onChange={(event) => updateLicense.mutate({ cartItemId: item.id, licenseType: event.target.value as LicenseType })}
                                                        className="home-focus h-11 max-w-full cursor-pointer appearance-none rounded-full border border-border bg-background pr-8 pl-3 text-sm font-medium disabled:cursor-wait"
                                                    >
                                                        <option value="PERSONAL" disabled={asset.pricePersonal === null}>Personal license</option>
                                                        <option value="COMMERCIAL" disabled={asset.priceCommercial === null}>Commercial license</option>
                                                    </select>
                                                    <ChevronDown className="pointer-events-none absolute top-3.5 right-3 size-4 text-primary" aria-hidden="true" />
                                                </div>
                                                <button type="button" onClick={() => removeItem.mutate(item.id)} disabled={cartBusy}
                                                    className="home-focus ml-auto inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full text-sm text-muted-foreground hover:text-destructive disabled:cursor-wait disabled:opacity-50">
                                                    <Trash2 size={16} aria-hidden="true" />
                                                    <span className="max-[26rem]:sr-only">{removeItem.isPending && removeItem.variables === item.id ? "Removing…" : "Remove"}</span>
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
                        </section>

                        <aside aria-labelledby="summary-heading" className="min-w-0 rounded-3xl border border-border/60 bg-linear-to-br from-muted via-white to-brand-peach/40 p-2 shadow-sm lg:sticky lg:top-24">
                            <div className="glass-surface rounded-[1.125rem] border p-4 [--glass-opacity:65%] sm:p-6">
                                <h2 id="summary-heading" className="text-2xl font-bold tracking-tight">Order summary</h2>
                                <dl className="mt-6 space-y-4 text-sm [overflow-wrap:anywhere]">
                                    <div className="flex items-center justify-between gap-3">
                                        <dt className="text-muted-foreground">Subtotal <span className="text-xs">({selectedItems.length} {selectedItems.length === 1 ? "item" : "items"})</span></dt>
                                        <dd className="font-medium tabular-nums">{totalLabel}</dd>
                                    </div>
                                    <div className="flex items-center justify-between gap-3">
                                        <dt className="text-muted-foreground">Delivery</dt>
                                        <dd className="text-xs font-medium text-brand-link">Digital download</dd>
                                    </div>
                                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
                                        <dt className="font-semibold">Total <span className="text-xs font-normal text-muted-foreground">({currency})</span></dt>
                                        <dd className="text-2xl font-semibold tracking-tight tabular-nums" aria-live="polite">{totalLabel}</dd>
                                    </div>
                                </dl>
                                {sellerGroups.size > 1 && <p className="mt-4 text-xs leading-5 text-muted-foreground">Each seller is paid separately. Other items stay in your cart.</p>}
                                <div className="mt-6 space-y-4">
                                    {Array.from(sellerGroups, ([sellerId, sellerItems]) => {
                                        const firstItem = sellerItems[0];
                                        const extraItems = sellerItems.length - 1;
                                        const groupLabel = extraItems > 0 ? `${firstItem.asset.title} + ${extraItems} more` : firstItem.asset.title;
                                        const groupTotal = sellerItems.reduce((sum, item) => sum + itemPriceIn(item, currency), 0);
                                        const redirecting = checkout.isPending && checkout.variables?.cartItemIds[0] === firstItem.id;
                                        return (
                                            <div key={sellerId} className="space-y-2">
                                                {sellerGroups.size > 1 && (
                                                    <p id={`checkout-group-${sellerId}`} className="text-sm font-medium text-muted-foreground [overflow-wrap:anywhere]">{groupLabel}</p>
                                                )}
                                                <Button size="lg" onClick={() => handleCheckout(sellerItems)} disabled={cartBusy}
                                                    aria-describedby={sellerGroups.size > 1 ? `checkout-group-${sellerId}` : undefined}
                                                    className="h-auto min-h-12 w-full gap-2 rounded-full py-2 text-base font-semibold whitespace-normal [overflow-wrap:anywhere] hover:bg-primary-hover">
                                                    <LockKeyhole className="size-4" aria-hidden="true" />
                                                    {redirecting ? "Redirecting…" : `Pay ${formatPrice(groupTotal, currency, currency, { zeroAsFree: false })}`}
                                                </Button>
                                            </div>
                                        );
                                    })}
                                </div>
                                {selectedItems.length === 0 && <p className="mt-3 text-center text-xs text-muted-foreground">Select at least one asset to check out.</p>}
                                {checkout.isError && <p role="alert" className="mt-3 text-xs leading-5 text-destructive">{checkoutError ?? "Could not start checkout. Please try again."}</p>}
                                <p className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                                    <ShieldCheck size={16} aria-hidden="true" />Payments powered by Stripe
                                </p>
                            </div>
                            <div className="flex items-start gap-3 px-4 py-5">
                                <Download className="mt-0.5 size-4 shrink-0 text-brand-link" aria-hidden="true" />
                                <p className="text-sm leading-5 text-muted-foreground">Download your assets from your purchase history after payment.</p>
                            </div>
                        </aside>
                    </div>
                )}
            </div>
        </main>
    );
}
