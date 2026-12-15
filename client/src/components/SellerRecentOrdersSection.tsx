import { useState } from "react";
import { ChevronDown, Download, Search, ShoppingBag } from "lucide-react";
import { Button } from "./ui/button";
import { useSellerRecentOrders } from "../hooks/useSellerDashboard";
import { useCurrencyStore } from "../stores/currencyStore";
import { convertFiat, formatPrice, formatLamportsSol } from "../lib/price";
import { serializeCsv } from "../lib/csv";
import type { PaymentStatus } from "../types/order";

const statusLabels: Record<PaymentStatus, string> = {
    COMPLETED: "Completed", PENDING: "Pending", FAILED: "Failed", REFUNDED: "Refunded",
};

const statusStyles: Record<PaymentStatus, string> = {
    COMPLETED: "bg-muted text-primary-hover",
    PENDING: "bg-amber-50 text-amber-800",
    FAILED: "bg-red-50 text-red-700",
    REFUNDED: "bg-secondary text-secondary-foreground",
};

export default function SellerRecentOrdersSection() {
    const { data, isLoading, isError, isFetching, refetch } = useSellerRecentOrders();
    const displayCurrency = useCurrencyStore((s) => s.displayCurrency);
    const [query, setQuery] = useState("");
    const [status, setStatus] = useState("ALL");
    const term = query.trim().toLowerCase();
    const orders = data?.items ?? [];
    const items = orders.filter((item) =>
        (status === "ALL" || status === item.paymentStatus) &&
        [item.buyerName, item.product, `#${item.orderId}`].some((value) => value.toLowerCase().includes(term))
    );

    function exportCsv() {
        const rows = [
            ["Order ID", "Buyer", "Product", "License type", "Date (UTC)", "Amount", "Currency", "Payment status"],
            ...items.map((item) => [
                String(item.orderId), item.buyerName, item.product, item.licenseType,
                new Date(item.createdAt).toISOString(),
                item.paymentMethod === "SOL" ? formatLamportsSol(item.priceLamports).replace(" SOL", "") : convertFiat(Number(item.amount), item.currency, displayCurrency).toFixed(2),
                item.paymentMethod === "SOL" ? "SOL (Devnet)" : displayCurrency, item.paymentStatus,
            ]),
        ];
        const url = URL.createObjectURL(new Blob([serializeCsv(rows)], { type: "text/csv;charset=utf-8;" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "pasarpixel-recent-orders.csv";
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    return (
        <section className="seller-panel seller-orders" aria-labelledby="orders-heading">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 id="orders-heading">Recent orders</h2>
                    <p className="mt-1 text-sm text-muted-foreground" role="status">
                        {term || status !== "ALL" ? `Showing ${items.length} of ${orders.length} purchases` : "Your latest 10 asset purchases"}
                    </p>
                </div>
                <div className="seller-order-controls">
                    <label className="glass-surface flex h-11 min-w-0 items-center gap-2 rounded-full border px-4 focus-within:ring-2 focus-within:ring-primary">
                        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
                            placeholder="Search orders" aria-label="Search by buyer, product or order number"
                            className="w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground sm:text-sm" />
                    </label>
                    <div className="relative min-w-0">
                        <select className="home-focus h-11 w-full cursor-pointer appearance-none rounded-full border bg-white pr-8 pl-4 text-sm font-medium"
                            aria-label="Payment status" value={status} onChange={(event) => setStatus(event.target.value)}>
                            <option value="ALL">All statuses</option>
                            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                        <ChevronDown className="pointer-events-none absolute top-3.5 right-3 size-4 text-primary" aria-hidden="true" />
                    </div>
                    <Button onClick={exportCsv} disabled={!items.length} className="h-11 rounded-full bg-muted px-4 font-semibold text-brand-link hover:bg-brand-lavender/60">
                        <Download className="size-4" aria-hidden="true" />Export CSV
                    </Button>
                </div>
            </div>
            {isLoading ? (
                <p role="status" className="py-8 text-sm text-muted-foreground">Loading recent orders…</p>
            ) : isError && !data ? (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-4 py-6 text-sm">
                    <p>We couldn’t load recent orders.</p>
                    <Button className="rounded-full" variant="outline" disabled={isFetching} onClick={() => void refetch()}>Try again</Button>
                </div>
            ) : !items.length ? (
                <div className="flex flex-col items-center gap-2 rounded-2xl bg-background px-4 py-8 text-center">
                    <ShoppingBag className="mb-1 size-6 text-primary" aria-hidden="true" />
                    {orders.length ? <>
                        <p className="font-semibold">No matching orders</p>
                        <Button className="rounded-full" onClick={() => { setQuery(""); setStatus("ALL"); }}>Clear filters</Button>
                    </> : <>
                        <p className="font-semibold">No orders yet</p>
                        <p className="text-sm text-muted-foreground">New purchases of your assets will appear here.</p>
                    </>}
                </div>
            ) : (
                <table className="seller-order-table w-full text-left text-sm">
                    <caption className="sr-only">Recent asset purchases matching the selected filters</caption>
                    <thead>
                        <tr>{["Buyer", "Product", "License", "Date", "Amount", "Status"].map((label) => <th key={label} scope="col">{label}</th>)}</tr>
                    </thead>
                    <tbody>
                        {items.map((item) => (
                            <tr key={item.id}>
                                <td className="seller-buyer">
                                    <p className="font-semibold">{item.buyerName}</p>
                                    <p className="mt-0.5 text-xs text-muted-foreground">Order #{item.orderId}</p>
                                </td>
                                <td className="seller-product font-medium">{item.product}</td>
                                <td className="seller-license text-muted-foreground">{item.licenseType === "COMMERCIAL" ? "Commercial" : "Personal"}</td>
                                <td className="seller-date text-muted-foreground">
                                    <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" })}</time>
                                </td>
                                <td className="seller-amount font-semibold tabular-nums">
                                    {item.paymentMethod === "SOL" ? `${formatLamportsSol(item.priceLamports)} (Devnet)` : formatPrice(item.amount, item.currency, displayCurrency, { zeroAsFree: false })}
                                </td>
                                <td className="seller-status">
                                    <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[item.paymentStatus]}`}>{statusLabels[item.paymentStatus]}</span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </section>
    );
}
