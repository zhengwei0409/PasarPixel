import AccountHeader from "@/components/layout/AccountHeader";
import Pagination from "@/components/ui/Pagination";
import OrderThumbnail from "@/components/orders/OrderThumbnail";
import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Package, Search } from "lucide-react";
import { useOrders } from "@/hooks/useOrders";
import { useDebounce } from "@/hooks/useDebounce";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import OrderStatus from "@/components/orders/OrderStatus";
import { formatPrice, formatLamportsSol } from "@/lib/price";
import type { Order, PaymentStatus } from "@/types/order";

const STATUS_OPTIONS: { value: PaymentStatus; label: string }[] = [
    { value: "COMPLETED", label: "Completed" },
    { value: "PENDING", label: "Pending" },
    { value: "FAILED", label: "Failed" },
];
const PAGE_SIZE = 20;

function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function orderItemCount(order: Order): string {
    const n = order.orderItems.length;
    return `${n} ${n === 1 ? "asset" : "assets"}`;
}

export default function PurchaseHistoryPage() {
    const [keyword, setKeyword] = useState("");
    const [status, setStatus] = useState<PaymentStatus>("COMPLETED");
    const [page, setPage] = useState(1);
    const debouncedKeyword = useDebounce(keyword, 300);
    const filterKey = JSON.stringify([debouncedKeyword, status]);
    const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
    if (filterKey !== prevFilterKey) {
        setPrevFilterKey(filterKey);
        setPage(1);
    }

    const params = useMemo(() => ({
        paymentStatus: status,
        page,
        pageSize: PAGE_SIZE,
        ...(debouncedKeyword.trim() ? { keyword: debouncedKeyword.trim() } : {}),
    }), [debouncedKeyword, status, page]);
    const { data, isLoading, error, refetch } = useOrders(params);
    const hasSearch = Boolean(debouncedKeyword.trim());

    return (
        <main className="min-h-[calc(100dvh-73px)]">
            <AccountHeader title="Purchase history" back={{ to: "/marketplace", label: "Marketplace" }}>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                    <div className="glass-surface relative flex-1 rounded-full border focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary">
                        <Search className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                        <Input type="search" aria-label="Search orders by asset title" placeholder="Search by asset title…" value={keyword} onChange={(e) => setKeyword(e.target.value)} className="h-12 rounded-full border-0 pr-5 pl-13 shadow-none focus-visible:ring-0 md:text-base" />
                    </div>
                    <Select value={status} onValueChange={(value) => setStatus(value as PaymentStatus)}>
                        <SelectTrigger aria-label="Filter orders by payment status" className="home-focus w-full rounded-full bg-white px-5 text-base font-medium shadow-none data-[size=default]:h-12.5 sm:w-48">
                            <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent className="rounded-2xl">
                            {STATUS_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
            </AccountHeader>
            <div className="catalog-content py-6 sm:py-8">
                <p className="sr-only" aria-live="polite">
                    {data && data.total > 0 && `Page ${page} of ${Math.ceil(data.total / data.pageSize)}`}
                </p>
                {isLoading && (
                    <div role="status" aria-label="Loading orders" className="space-y-3">
                        {[0, 1, 2].map((i) => <div key={i} className="h-36 rounded-3xl border bg-muted/50 motion-safe:animate-pulse" />)}
                    </div>
                )}
                {error && (
                    <div role="alert" className="rounded-3xl border bg-white px-6 py-12 text-center">
                        <h2 className="text-2xl font-bold">Couldn’t load your orders</h2>
                        <p className="mt-2 text-sm text-muted-foreground">Please try again to see your purchase history.</p>
                        <Button onClick={() => void refetch()} className="mt-5 h-12 rounded-full text-base font-semibold px-5 hover:bg-primary-hover">Try again</Button>
                    </div>
                )}
                {!error && data && data.items.length === 0 && (
                    <div className="rounded-3xl border border-dashed border-brand-lavender bg-white px-6 py-16 text-center">
                        <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-full bg-secondary text-ring"><Package className="size-5" aria-hidden="true" /></div>
                        <h2 className="text-2xl font-bold tracking-tight">{hasSearch ? "No matching orders" : `No ${status.toLowerCase()} orders yet`}</h2>
                        <p className="mx-auto mt-2 max-w-sm leading-6 text-muted-foreground">{hasSearch ? "Try a different asset title or change the status filter." : "Explore the marketplace to find something for your next project."}</p>
                        <Button asChild className="mt-6 h-12 rounded-full text-base font-semibold gap-2 px-5 hover:bg-primary-hover"><Link to="/marketplace">Browse marketplace <ArrowUpRight className="size-3.5" aria-hidden="true" /></Link></Button>
                    </div>
                )}
                {!error && data && data.items.length > 0 && (
                    <>
                        <div className="mb-4 flex items-center justify-between px-1 text-sm text-muted-foreground">
                            <p>{data.total} {data.total === 1 ? "order" : "orders"}</p>
                            <p>Most recent first</p>
                        </div>
                        <ul className="space-y-4">
                            {data.items.map((order) => (
                                <li key={order.id}>
                                    <Link to={`/orders/${order.id}`} className="home-focus group grid items-center gap-4 rounded-3xl border bg-white p-4 shadow-xs transition-colors hover:border-brand-lavender sm:grid-cols-[minmax(0,1fr)_auto] sm:p-5">
                                        <div className="flex min-w-0 items-center gap-3 sm:gap-5">
                                            <div className="size-16 shrink-0 sm:size-24">
                                                <OrderThumbnail item={order.orderItems[0]} />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                                    <h2 className="text-lg font-bold tracking-tight group-hover:text-brand-link sm:text-xl">Order #{order.id}</h2>
                                                    <OrderStatus status={order.paymentStatus} className="text-sm" />
                                                </div>
                                                <p className="mt-1.5 truncate font-medium">{order.orderItems.map((item) => item.asset.title).join(", ")}</p>
                                                <p className="mt-1 text-sm text-muted-foreground">{formatDate(order.createdAt)} · {orderItemCount(order)}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center justify-between gap-4 max-sm:border-t max-sm:pt-3 sm:gap-6">
                                            <div className="sm:text-right">
                                                <p className="text-sm text-muted-foreground">Order total{order.paymentMethod === "SOL" ? " · Devnet" : ""}</p>
                                                <p className="text-xl font-bold tracking-tight text-brand-link tabular-nums [overflow-wrap:anywhere] sm:max-w-52 sm:text-2xl">
                                                    {order.paymentMethod === "SOL" ? formatLamportsSol(order.totalLamports) : formatPrice(order.totalAmount, order.currency)}
                                                </p>
                                            </div>
                                            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-brand-link transition-colors group-hover:bg-primary group-hover:text-white">
                                                <ArrowUpRight size={20} aria-hidden="true" />
                                            </span>
                                        </div>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        <Pagination title="Purchase history" total={data.total} page={page} pageSize={data.pageSize} setPage={setPage} />
                    </>
                )}
            </div>
        </main>
    );
}
