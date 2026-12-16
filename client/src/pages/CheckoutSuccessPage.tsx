import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { useEffect, useState } from "react";
import axios from "axios";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Box, Check, ChevronDown, Download, FileText, Info, LoaderCircle, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDownloadCertificate, useDownloadOrder, useDownloadOrderItem, useDownloadReceipt } from "@/hooks/useOrders";
import { useSubmitReview } from "@/hooks/useAsset";
import { formatPrice } from "@/lib/price";
import { verifyCheckout } from "@/services/checkoutService";
import { getOrderById } from "@/services/orderService";
import type { Order, OrderItem } from "@/types/order";

const primaryButton = "home-focus min-h-12 h-auto rounded-xl bg-primary px-5 py-2 text-base font-semibold whitespace-normal text-white hover:bg-primary-hover";
const secondaryButton = "home-focus min-h-12 h-auto rounded-xl border-border bg-white px-4 py-2 text-base font-semibold whitespace-normal text-brand-link hover:bg-muted";
const downloadButton = "home-focus inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md text-base font-semibold text-brand-link hover:underline disabled:cursor-wait disabled:opacity-60";

function PurchasedAssetRow({ item, order }: { item: OrderItem; order: Order }) {
    const { id: orderId, buyerId, currency } = order;
    const download = useDownloadOrderItem();
    const certificate = useDownloadCertificate();
    const review = useSubmitReview();
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState("");
    const reviewRestriction = item.asset.sellerId === buyerId
        ? "You can’t review your own asset. Reviews are available for assets you purchase from other sellers."
        : item.asset.isDeleted || item.asset.status !== "PUBLISHED"
            ? "Reviews are unavailable because this asset is no longer published."
            : null;
    const responseError = axios.isAxiosError<{ error?: string }>(review.error) ? review.error.response?.data?.error : undefined;
    const reviewError = review.isError
        ? typeof responseError === "string" ? responseError : "Could not save your review. Please try again."
        : null;
    const thumbnail = item.asset.files.find((file) => file.purpose === "PREVIEW" && file.fileType.startsWith("image/"))
        ?? item.asset.files.find((file) => file.fileType.startsWith("image/"));

    return (
        <li>
            <details className="group">
                <summary className="home-focus grid cursor-pointer list-none grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-md py-4 sm:grid-cols-[4.5rem_minmax(0,1fr)_auto_auto] sm:gap-x-5 [&::-webkit-details-marker]:hidden">
                    <span className="row-span-2 grid aspect-square place-items-center overflow-hidden rounded-xl bg-linear-to-br from-brand-peach via-muted to-brand-lavender/70 text-brand-link sm:row-span-1">
                        <ImageWithFallback src={thumbnail?.previewUrl ?? thumbnail?.fileUrl} alt="" className="size-full object-cover" loading="lazy" fallback={<Box className="size-7" aria-hidden="true" />} />
                    </span>
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                        <span className="block text-lg leading-tight font-bold tracking-tight group-hover:text-brand-link sm:text-xl">{item.asset.title}</span>
                        <span className="mt-1 block text-base leading-snug text-muted-foreground">
                            {item.licenseType === "PERSONAL" ? "Personal" : "Commercial"} license
                            <span className="max-sm:block"><span className="max-sm:hidden"> · </span>{item.asset.seller.name}</span>
                        </span>
                    </span>
                    <span className="col-start-2 text-lg font-semibold tabular-nums [overflow-wrap:anywhere] sm:col-start-auto sm:max-w-48 sm:text-right sm:text-xl">
                        {formatPrice(item.price, currency, currency, { zeroAsFree: false })}
                    </span>
                    <ChevronDown aria-hidden="true" className="col-start-3 row-span-2 row-start-1 size-5 text-muted-foreground group-open:rotate-180 sm:col-start-4 sm:row-span-1" />
                    <span className="sr-only">Downloads and review</span>
                </summary>
                <div className="mb-5 min-w-0 rounded-2xl border border-white/70 bg-white/45 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-3">
                        <Button onClick={() => download.mutate({ orderId, itemId: item.id })} disabled={download.isPending} className={`max-sm:w-full ${primaryButton}`}>
                            <Download aria-hidden="true" />{download.isPending ? "Preparing download…" : "Download Asset"}
                        </Button>
                        <Button variant="outline" onClick={() => certificate.mutate({ orderId, itemId: item.id, licenseKey: item.licenseKey })} disabled={certificate.isPending} className={`max-sm:w-full ${secondaryButton}`}>
                            <FileText aria-hidden="true" />{certificate.isPending ? "Preparing certificate…" : "License certificate (PDF)"}
                        </Button>
                        <Link to={`/assets/${item.assetId}`} className="home-focus inline-flex min-h-11 items-center gap-1 rounded-sm font-medium text-brand-link hover:underline max-sm:mx-auto sm:ml-auto">
                            View asset <ArrowUpRight size={17} />
                        </Link>
                    </div>
                    {download.isError && <p role="alert" className="mt-2 text-destructive">Download failed. Please try again.</p>}
                    {certificate.isError && <p role="alert" className="mt-2 text-destructive">Could not download the certificate. Please try again.</p>}
                    {reviewRestriction ? (
                        <p className="mt-4 border-t pt-4 leading-6 text-muted-foreground">{reviewRestriction}</p>
                    ) : (
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                if (rating === 0 || review.isPending) return;
                                review.mutate({ assetId: item.assetId, payload: { rating, comment: comment.trim() || undefined } });
                            }}
                        >
                            <fieldset className="mt-5 min-w-0" disabled={review.isPending}>
                                <legend className="text-lg font-semibold">Leave a review</legend>
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <div className="flex">
                                        {[1, 2, 3, 4, 5].map((value) => (
                                            <label key={value} className="relative grid size-9 cursor-pointer place-items-center rounded-sm text-ring has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
                                                <input type="radio" name={`rating-${item.id}`} value={value} checked={rating === value} onChange={() => { setRating(value); review.reset(); }} aria-label={`${value} ${value === 1 ? "star" : "stars"} for ${item.asset.title}`} className="sr-only" />
                                                <Star className={`size-6 ${value <= rating ? "fill-ring" : "fill-transparent"}`} aria-hidden="true" />
                                            </label>
                                        ))}
                                    </div>
                                    <span className="text-base text-muted-foreground">{rating ? `${rating} of 5 stars` : "Select rating"}</span>
                                </div>
                                <label htmlFor={`comment-${item.id}`} className="sr-only">Review comment for {item.asset.title} (optional)</label>
                                <textarea id={`comment-${item.id}`} value={comment} maxLength={2000} onChange={(event) => { setComment(event.target.value); review.reset(); }} placeholder="Share your thoughts on this asset…" rows={3} className="mt-3 w-full resize-y rounded-xl border border-border bg-white px-4 py-3 text-base leading-5 text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring" />
                                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                                    <p className="text-base leading-6 text-muted-foreground">A star rating is required.<br />Your comment is optional.</p>
                                    <Button type="submit" variant="outline" disabled={rating === 0 || review.isPending || review.isSuccess} className={secondaryButton}>
                                        {review.isPending ? "Submitting…" : review.isSuccess ? "Review Saved" : "Submit Review"}
                                    </Button>
                                </div>
                            </fieldset>
                            {review.isSuccess && <p role="status" className="mt-2 flex items-center gap-1 text-base text-brand-link"><Check className="size-3" aria-hidden="true" />Thank you! Your review has been saved.</p>}
                            {reviewError && <p role="alert" className="mt-2 text-base text-destructive">{reviewError}</p>}
                        </form>
                    )}
                </div>
            </details>
        </li>
    );
}

export default function CheckoutSuccessPage() {
    const [params] = useSearchParams();
    const orderId = Number(params.get("orderId"));
    const validOrderId = Number.isSafeInteger(orderId) && orderId > 0;
    const queryClient = useQueryClient();
    const downloadAll = useDownloadOrder();
    const receipt = useDownloadReceipt();
    const verification = useQuery({
        queryKey: ["checkout", "verify", orderId],
        queryFn: () => verifyCheckout(orderId),
        enabled: validOrderId,
        refetchInterval: (query) => query.state.data && query.state.data !== "PENDING" ? false : 2000,
    });
    const status = verification.data;
    const completed = status === "COMPLETED";
    const orderQuery = useQuery({
        queryKey: ["orders", orderId],
        queryFn: () => getOrderById(orderId),
        enabled: validOrderId && completed,
    });
    const order = orderQuery.data;

    useEffect(() => {
        if (status && status !== "PENDING") {
            void queryClient.invalidateQueries({ queryKey: ["cart"] });
            void queryClient.invalidateQueries({ queryKey: ["orders"] });
        }
    }, [status, queryClient]);

    const failed = status === "FAILED" || status === "REFUNDED";
    const hasError = !validOrderId || verification.isError;
    if (hasError || !completed) {
        const title = hasError ? "Unable to confirm your order" : failed ? (status === "REFUNDED" ? "Order refunded" : "Payment not completed") : "Confirming your payment…";
        const description = hasError
            ? "Check your purchase history or try confirming your payment again."
            : failed ? "You can view your order details in your purchase history."
            : "We’re checking your payment. Your downloads will be ready as soon as it’s confirmed.";
        return (
            <main className="catalog-hero flex min-h-[calc(100dvh-73px)] items-center justify-center py-12">
                <div className="home-content flex flex-col items-center gap-5 text-center" aria-live="polite">
                    <div className="glass-surface grid size-20 place-items-center rounded-3xl border text-brand-link">
                        {hasError || failed ? <Info size={36} aria-hidden="true" /> : <LoaderCircle className="size-9 motion-safe:animate-spin" aria-hidden="true" />}
                    </div>
                    <h1 className="text-3xl leading-tight font-bold tracking-[-0.04em] text-balance sm:text-5xl">{title}</h1>
                    <p className="max-w-xl text-lg text-balance text-muted-foreground">{description}</p>
                    {(hasError || failed) && (
                        <div className="flex flex-wrap justify-center gap-3">
                            {validOrderId && verification.isError && <Button onClick={() => void verification.refetch()} className={primaryButton}>Try again</Button>}
                            <Button asChild variant="outline" className="glass-surface h-12 rounded-full px-5 text-base font-semibold"><Link to="/orders">Purchase history</Link></Button>
                        </div>
                    )}
                </div>
            </main>
        );
    }

    return (
        <main className="catalog-hero min-h-[calc(100dvh-73px)] px-4 py-8 sm:px-6 lg:py-10">
            <div className="mx-auto max-w-3xl">
                <header className="text-center" aria-live="polite">
                    <div className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/20 ring-4 ring-white/50 sm:size-18">
                        <Check className="size-9 sm:size-12" strokeWidth={2.25} aria-hidden="true" />
                    </div>
                    <h1 className="text-[clamp(2rem,4vw,3.25rem)] leading-[1.1] font-bold tracking-[-0.045em] text-balance">
                        Thank you for <span className="text-primary">your purchase</span>
                    </h1>
                    <p className="mt-3 text-lg leading-snug text-balance text-muted-foreground sm:text-xl">
                        Payment confirmed.{order?.paymentStatus === "COMPLETED" && " Your files are ready to download."}
                    </p>
                    <p className="mt-1 text-lg text-muted-foreground sm:text-xl">
                        Your order number is{" "}
                        <Link to={`/orders/${orderId}`} className="home-focus rounded-sm font-semibold text-brand-link underline decoration-brand-link/40 underline-offset-4 hover:decoration-brand-link">
                            <span className="sr-only">View order details for </span>#{String(orderId).padStart(6, "0")}
                        </Link>
                    </p>
                </header>

                <section
                    aria-labelledby="receipt-heading"
                    className="glass-surface mt-7 rounded-3xl border bg-linear-to-br from-white/35 via-transparent to-white/15 px-4 pt-5 pb-3 [--glass-blur:22px] [--glass-opacity:42%] sm:px-8 sm:pt-6 sm:pb-4"
                >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <h2 id="receipt-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">Order summary</h2>
                        {order && <time dateTime={order.createdAt} className="text-base text-muted-foreground sm:text-lg">
                            {new Date(order.createdAt).toLocaleDateString("en-MY", { timeZone: "Asia/Kuala_Lumpur", year: "numeric", month: "long", day: "numeric" })}
                        </time>}
                    </div>
                    {orderQuery.isPending ? (
                        <div role="status" className="mt-5 space-y-3">
                            <span className="sr-only">Loading your purchased assets</span>
                            {[0, 1].map((index) => <div key={index} className="h-24 rounded-xl bg-muted motion-safe:animate-pulse" />)}
                        </div>
                    ) : orderQuery.isError || !order || order.paymentStatus !== "COMPLETED" ? (
                        <div className="mt-5 text-center">
                            <p role="alert" className="text-lg text-muted-foreground">We couldn’t load your order details.</p>
                            <Button onClick={() => void orderQuery.refetch()} className={`mt-4 ${primaryButton}`}>Reload order</Button>
                        </div>
                    ) : (
                        <>
                            <ul className="mt-2 divide-y divide-foreground/15 border-b border-foreground/15">
                                {order.orderItems.map((item) => <PurchasedAssetRow key={item.id} item={item} order={order} />)}
                            </ul>
                            <div className="flex flex-wrap items-baseline justify-between gap-x-4 pt-4 sm:pr-10">
                                <h3 className="text-xl font-bold tracking-tight sm:text-2xl">Total <span className="text-base font-medium text-muted-foreground">({order.currency})</span></h3>
                                <p className="text-2xl font-bold tracking-tight text-brand-link tabular-nums [overflow-wrap:anywhere] sm:text-3xl">
                                    {formatPrice(order.totalAmount, order.currency, order.currency, { zeroAsFree: false })}
                                </p>
                            </div>
                            <div className="mt-4 flex flex-wrap justify-between gap-x-4 border-t border-foreground/15 pt-2">
                                <button type="button" onClick={() => downloadAll.mutate(orderId)} disabled={downloadAll.isPending} className={downloadButton}>
                                    <Download size={19} />{downloadAll.isPending ? "Preparing downloads…" : "Download all assets (.zip)"}
                                </button>
                                <button type="button" onClick={() => receipt.mutate(orderId)} disabled={receipt.isPending} className={downloadButton}>
                                    <FileText size={19} />{receipt.isPending ? "Preparing receipt…" : "Download receipt (PDF)"}
                                </button>
                            </div>
                            {downloadAll.isError && <p role="alert" className="mt-2 text-destructive">Download failed. Please try again.</p>}
                            {receipt.isError && <p role="alert" className="mt-2 text-destructive">Could not download the receipt. Please try again.</p>}
                        </>
                    )}
                </section>

                <div className="mt-6 flex flex-col items-center gap-2">
                    <Button asChild variant="outline" className="glass-surface home-focus h-13 rounded-full px-9 text-lg font-semibold text-brand-link hover:[--glass-opacity:75%]">
                        <Link to="/">Back to home</Link>
                    </Button>
                    <nav aria-label="After purchase" className="flex flex-wrap justify-center gap-x-6 text-base font-medium text-brand-link">
                        <Link to="/marketplace" className="home-focus inline-flex min-h-11 items-center rounded-sm hover:underline">Continue shopping</Link>
                        <Link to="/orders" className="home-focus inline-flex min-h-11 items-center rounded-sm hover:underline">Purchase history</Link>
                    </nav>
                </div>
            </div>
        </main>
    );
}
