import { isAxiosError } from "axios";
import OrderThumbnail from "@/components/orders/OrderThumbnail";
import AccountHeader from "@/components/layout/AccountHeader";
import { Link, useParams } from "react-router-dom";
import { ArrowUpRight, Download, FileCheck2, Package, ShieldCheck } from "lucide-react";
import { useOrder, useDownloadOrder, useDownloadCertificate } from "@/hooks/useOrders";
import { Button } from "@/components/ui/button";
import OrderStatus from "@/components/orders/OrderStatus";
import { formatPrice, formatLamportsSol } from "@/lib/price";

const historyLink = { to: "/orders", label: "Purchase history" };

function formatDateTime(iso: string): string {
    return new Date(iso).toLocaleString(undefined, {
        year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
    });
}

export default function OrderDetailPage() {
    const { id } = useParams<{ id: string }>();
    const orderId = Number(id);
    const { data: order, isLoading, error, isFetching, refetch } = useOrder(Number.isSafeInteger(orderId) ? orderId : NaN);
    const download = useDownloadOrder();
    const certificate = useDownloadCertificate();

    if (isLoading) {
        return (
            <main aria-busy="true" aria-label="Loading order details">
                <AccountHeader title="Order details" back={historyLink} />
                <div className="catalog-content grid gap-6 py-6 sm:py-8 motion-safe:animate-pulse lg:grid-cols-[minmax(0,1fr)_22rem]">
                    <div className="h-80 rounded-3xl bg-muted/50" />
                    <div className="h-72 rounded-3xl bg-muted/50" />
                </div>
            </main>
        );
    }

    if (!order) {
        const notFound = !Number.isSafeInteger(orderId) || orderId < 1 || (isAxiosError(error) && error.response?.status === 404);
        return (
            <main>
                <AccountHeader title={notFound ? "Order not found" : "Order unavailable"} back={historyLink} />
                <div className="catalog-content py-6 sm:py-8">
                    <div className="rounded-3xl border bg-white px-5 py-16 text-center">
                        <Package className="mx-auto size-8 text-brand-link" aria-hidden="true" />
                        <p role="alert" className="mt-3 text-muted-foreground">{notFound ? "Return to your purchase history to find an order." : "We couldn’t load this order. Try again in a moment."}</p>
                        {!notFound && <Button className="mt-6 h-12 rounded-full px-6 text-base hover:bg-primary-hover" disabled={isFetching} onClick={() => void refetch()}>Try again</Button>}
                    </div>
                </div>
            </main>
        );
    }

    const completed = order.paymentStatus === "COMPLETED";
    const itemCount = order.orderItems.length;

    return (
        <main className="min-h-[calc(100dvh-73px)]">
            <AccountHeader
                title={`Order #${order.id}`}
                badge={<OrderStatus status={order.paymentStatus} className="text-sm" />}
                description={`Placed on ${formatDateTime(order.createdAt)}`}
                back={historyLink}
            />
            <div className="catalog-content py-6 sm:py-8">
                <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
                    <section aria-labelledby="order-assets-heading" className="min-w-0">
                        <div className="mb-4 flex items-center justify-between gap-3">
                            <h2 id="order-assets-heading" className="text-2xl font-bold tracking-tight">Your assets</h2>
                            <span className="text-muted-foreground">{itemCount} {itemCount === 1 ? "asset" : "assets"}</span>
                        </div>
                        <ul className="space-y-4">
                            {order.orderItems.map((item) => {
                                const preparingCertificate = certificate.isPending && certificate.variables?.itemId === item.id;
                                return (
                                    <li key={item.id} className="rounded-3xl border bg-white p-4 shadow-xs sm:p-6">
                                        <div className="flex gap-4">
                                            <Link to={`/assets/${item.asset.id}`} aria-label={`View ${item.asset.title}`} className="home-focus size-20 shrink-0 rounded-2xl sm:size-32">
                                                <OrderThumbnail item={item} />
                                            </Link>
                                            <div className="min-w-0 flex-1">
                                                <Link to={`/assets/${item.asset.id}`} className="rounded-sm text-lg font-bold tracking-tight [overflow-wrap:anywhere] sm:text-xl hover:text-brand-link hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">{item.asset.title}</Link>
                                                <p className="mt-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">by {item.asset.seller.name}</p>
                                                <div className="mt-3 flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                                                    <span className="rounded-full bg-secondary px-3 py-1 text-sm font-medium text-brand-link">{item.licenseType === "PERSONAL" ? "Personal" : "Commercial"} license</span>
                                                    <p className="text-lg font-semibold tabular-nums [overflow-wrap:anywhere]">{order.paymentMethod === "SOL" ? formatLamportsSol(item.priceLamports) : formatPrice(item.price, order.currency)}</p>
                                                </div>
                                            </div>
                                        </div>
                                        {item.licenseAssetAddress && <div className="mt-4 space-y-2 text-sm text-brand-link">
                                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                                                <a href={`https://explorer.solana.com/address/${item.licenseAssetAddress}?cluster=devnet`} target="_blank" rel="noreferrer" className="whitespace-nowrap underline">View License NFT</a>
                                                <a href={`https://explorer.solana.com/address/${item.masterAssetAddress}?cluster=devnet`} target="_blank" rel="noreferrer" className="whitespace-nowrap underline">View linked Master NFT</a>
                                            </div>
                                            {item.accessRevokedAt && <p role="alert" className="text-red-700">Download access revoked. The NFT remains as a purchase record.</p>}
                                        </div>}
                                        <div className="mt-5 rounded-2xl bg-muted/45 px-3.5 py-3">
                                            <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground">LICENSE KEY</p>
                                            <p className="mt-1.5 font-mono text-sm leading-5 break-all text-brand-link">{item.licenseKey}</p>
                                        </div>
                                        {completed && (
                                            <Button variant="outline" className="mt-4 min-h-11 h-auto gap-2 rounded-full bg-white px-4 py-2 font-semibold whitespace-normal text-brand-link" onClick={() => certificate.mutate({ orderId, itemId: item.id, licenseKey: item.licenseKey })} disabled={certificate.isPending}>
                                                <FileCheck2 className="size-3.5" aria-hidden="true" /> {preparingCertificate ? "Preparing…" : "License certificate (PDF)"}
                                            </Button>
                                        )}
                                        {certificate.isError && certificate.variables?.itemId === item.id && <p role="alert" className="mt-2 text-sm text-destructive">Certificate download failed. Please try again.</p>}
                                    </li>
                                );
                            })}
                        </ul>
                    </section>

                    <aside aria-labelledby="order-summary-heading" className="min-w-0 rounded-3xl border bg-white p-5 shadow-xs sm:p-6 lg:sticky lg:top-24">
                        <h2 id="order-summary-heading" className="text-2xl font-bold tracking-tight">Order summary</h2>
                        <dl className="mt-6 space-y-4">
                            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Order number</dt><dd>#{order.id}</dd></div>
                            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Assets</dt><dd>{itemCount}</dd></div>
                            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Currency</dt><dd>{order.paymentMethod === "SOL" ? "SOL · Devnet" : order.currency}</dd></div>
                            <div className="flex flex-wrap items-baseline justify-between gap-3 border-t pt-5"><dt className="text-lg font-semibold">Total</dt><dd className="text-2xl font-bold tracking-tight text-brand-link [overflow-wrap:anywhere]">{order.paymentMethod === "SOL" ? formatLamportsSol(order.totalLamports) : formatPrice(order.totalAmount, order.currency)}</dd></div>
                        </dl>
                        {completed ? (
                            <>
                                <Button className="mt-6 min-h-12 h-auto w-full gap-2 rounded-full py-3 text-base font-semibold whitespace-normal hover:bg-primary-hover" onClick={() => download.mutate(orderId)} disabled={download.isPending}><Download className="size-4" aria-hidden="true" />{download.isPending ? "Preparing download…" : "Download all assets (.zip)"}</Button>
                                {download.isError && <p role="alert" className="mt-3 text-sm text-destructive">Download failed. Please try again.</p>}
                                <p className="mt-4 flex items-center justify-center gap-1.5 text-sm text-muted-foreground"><ShieldCheck className="size-3.5 text-ring" aria-hidden="true" /> License certificates available per asset</p>
                            </>
                        ) : <p className="mt-6 rounded-2xl bg-secondary p-3 text-sm leading-5 text-muted-foreground">Downloads are available for completed orders.</p>}
                    </aside>
                </div>
                <div className="mt-10 border-t pt-6"><Link to="/marketplace" className="home-focus inline-flex items-center gap-2 rounded-sm font-semibold text-brand-link hover:underline">Find something for your next project <ArrowUpRight className="size-3.5" aria-hidden="true" /></Link></div>
            </div>
        </main>
    );
}
