import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
    ArrowUpRight, ChartNoAxesColumn, Clock, CreditCard, LayoutDashboard,
    List, Package, Plus, ReceiptText, Settings, ShoppingBag, Store, Wallet,
} from "lucide-react";
import { Button } from "./ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./ui/chart";
import { useSellerDashboard } from "../hooks/useSellerDashboard";
import { formatPrice, convertFiat, formatLamportsSol } from "../lib/price";
import { useCurrencyStore } from "../stores/currencyStore";
import type { SellerDashboard, RevenuePoint } from "../types/seller";
import SellerRecentOrdersSection from "./SellerRecentOrdersSection";
import SellerStripeReminder from "./SellerStripeReminder";
import "./SellerDashboardSection.css";

const listingStatuses = [
    { key: "PUBLISHED", label: "Published", color: "var(--primary)" },
    { key: "PENDING_REVIEW", label: "Pending review", color: "var(--home-coral)" },
    { key: "DRAFT", label: "Draft", color: "var(--home-lavender)" },
    { key: "REJECTED", label: "Rejected", color: "#bd4360" },
    { key: "TAKEN_DOWN", label: "Taken down", color: "var(--home-control-line)" },
];

function ListingStatus({ data }: { data: SellerDashboard }) {
    let position = 0;
    const segments = listingStatuses.map(({ key, color }) => {
        const start = position;
        position += (data.productsByStatus[key] ?? 0) / (data.productCount || 1) * 100;
        return `${color} ${start}% ${position}%`;
    });

    return (
        <section className="seller-panel flex flex-col" aria-labelledby="listing-status">
            <h2 id="listing-status">Listing status</h2>
            <div className="seller-inventory">
                <div className="seller-ring" style={{ background: data.productCount ? `conic-gradient(${segments.join(", ")})` : "var(--muted)" }}>
                    <div className="flex size-[78%] flex-col items-center justify-center rounded-full bg-white">
                        <strong className="text-3xl tracking-tight">{data.productCount.toLocaleString()}</strong>
                        <span className="text-sm text-muted-foreground">Products</span>
                    </div>
                </div>
                <dl className="min-w-0 flex-1 space-y-3 text-sm">
                    {listingStatuses.map(({ key, label, color }) => (
                        <div key={key} className="flex items-center justify-between gap-2">
                            <dt className="flex items-center gap-2 text-muted-foreground">
                                <span className="size-2.5 shrink-0 rounded-full" style={{ background: color }} />
                                {label}
                            </dt>
                            <dd className="font-semibold tabular-nums">{(data.productsByStatus[key] ?? 0).toLocaleString()}</dd>
                        </div>
                    ))}
                </dl>
            </div>
            <Link to="/seller/listings" className="home-focus inline-flex min-h-11 items-center justify-between gap-2 border-t pt-3 text-sm font-semibold text-brand-link hover:underline">
                Manage listings <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
        </section>
    );
}

const monthLabel = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const compactNumber = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

function MonthlyRevenue({ series }: { series: RevenuePoint[] }) {
    const [table, setTable] = useState(false);
    const currency = useCurrencyStore((s) => s.displayCurrency);
    const price = (amount: number) => formatPrice(amount, currency, currency, { zeroAsFree: false });
    const points = series.map(({ month, revenue }, index) => ({
        month: monthLabel.format(new Date(`${month}-01T00:00:00Z`)),
        revenue: convertFiat(revenue, "USD", currency),
        fill: index === series.length - 1 ? "var(--primary)" : "var(--home-lavender)",
    }));

    return (
        <section aria-labelledby="revenue-heading" className="seller-panel">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 id="revenue-heading">Monthly revenue</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Card payments · {currency}</p>
                </div>
                {points.length > 0 && (
                    <div className="flex rounded-full border bg-background p-0.5" role="group" aria-label="Revenue display">
                        <button type="button" aria-label="Chart view" aria-pressed={!table} className="seller-view home-focus" onClick={() => setTable(false)}><ChartNoAxesColumn size={18} /></button>
                        <button type="button" aria-label="Table view" aria-pressed={table} className="seller-view home-focus" onClick={() => setTable(true)}><List size={18} /></button>
                    </div>
                )}
            </div>
            {!points.length ? (
                <div className="flex h-56 flex-col items-center justify-center gap-2 rounded-2xl bg-background px-4 text-center">
                    <ChartNoAxesColumn className="mb-1 text-primary" aria-hidden="true" />
                    <p className="font-semibold">No card sales yet</p>
                    <p className="text-sm text-muted-foreground">Revenue will appear after your first card sale.</p>
                </div>
            ) : table ? (
                <div className="h-56 overflow-auto" tabIndex={0} role="region" aria-label="Monthly revenue table">
                    <table className="w-full text-left text-sm">
                        <thead className="sticky top-0 bg-background"><tr><th className="p-2">Month</th><th className="p-2 text-right">Revenue</th></tr></thead>
                        <tbody className="divide-y">{points.map((point) => (
                            <tr key={point.month}><td className="p-2">{point.month}</td><td className="p-2 text-right tabular-nums">{price(point.revenue)}</td></tr>
                        ))}</tbody>
                    </table>
                </div>
            ) : (
                <ChartContainer config={{ revenue: { label: "Revenue", color: "var(--primary)" } }} className="h-56 w-full">
                    <BarChart accessibilityLayer data={points} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
                        <CartesianGrid vertical={false} strokeDasharray="4 5" />
                        <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={(n) => compactNumber.format(n)} />
                        <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={9} minTickGap={12} />
                        <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.4 }} content={<ChartTooltipContent formatter={(value) => price(Number(value))} />} />
                        <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[7, 7, 0, 0]} maxBarSize={56} isAnimationActive={false} />
                    </BarChart>
                </ChartContainer>
            )}
        </section>
    );
}

function SellerPerformance() {
    const { data, isLoading, isFetching, refetch } = useSellerDashboard();
    const currency = useCurrencyStore((s) => s.displayCurrency);

    if (isLoading) return (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" role="status">
            <span className="sr-only">Loading dashboard…</span>
            {Array.from({ length: 4 }, (_, i) => <div key={i} className="h-36 rounded-2xl bg-muted motion-safe:animate-pulse" />)}
        </div>
    );
    if (!data) return (
        <div role="alert" className="seller-panel flex flex-wrap items-center justify-between gap-4">
            <p>We couldn’t load seller performance.</p>
            <Button variant="outline" className="rounded-full" disabled={isFetching} onClick={() => void refetch()}>Try again</Button>
        </div>
    );

    const metrics = [
        { label: "Card revenue", icon: CreditCard, amount: formatPrice(data.revenue, "USD", currency, { zeroAsFree: false }), detail: `All time · ${currency}` },
        { label: "SOL earnings", icon: Wallet, amount: formatLamportsSol(data.solRevenueLamports ?? "0"), detail: "Devnet · After 5% commission" },
        { label: "Total sales", icon: ShoppingBag, amount: data.salesCount.toLocaleString(), detail: "Card and SOL purchases" },
        { label: "Pending review", icon: Clock, amount: data.pendingReviewCount.toLocaleString(), detail: "Assets awaiting approval" },
    ];

    return (
        <section aria-label="Seller performance" className="space-y-5">
            <dl className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
                {metrics.map(({ label, icon: Icon, amount, detail }) => (
                    <div className="seller-panel seller-stat" key={label}>
                        <dt className="flex items-center justify-between gap-1 text-sm font-medium text-muted-foreground sm:text-base">
                            {label}
                            <span className="seller-stat-icon"><Icon className="size-5" aria-hidden="true" /></span>
                        </dt>
                        <dd className="mt-2">
                            <strong className="block tracking-tight tabular-nums [overflow-wrap:anywhere]">{amount}</strong>
                            <span className="mt-1 block text-xs text-muted-foreground sm:text-sm">{detail}</span>
                        </dd>
                    </div>
                ))}
            </dl>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(22rem,1fr)]">
                <MonthlyRevenue series={data.revenueSeries} />
                <ListingStatus data={data} />
            </div>
        </section>
    );
}

export default function SellerDashboardSection({ sellerId, email, children }: { sellerId: string; email: string; children?: ReactNode }) {
    const orders = useRef<HTMLDivElement>(null);
    const [showingOrders, setShowingOrders] = useState(false);

    useEffect(() => {
        const update = () => {
            const top = orders.current?.getBoundingClientRect().top ?? Infinity;
            const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
            setShowingOrders(window.scrollY > 0 && (top <= 170 || bottom));
        };
        update();
        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        return () => {
            window.removeEventListener("scroll", update);
            window.removeEventListener("resize", update);
        };
    }, []);

    return (
        <main className="seller-dashboard min-h-[calc(100dvh-73px)]" id="overview">
            <header className="catalog-hero">
                <div className="catalog-content flex flex-wrap items-center justify-between gap-5 py-7 md:py-10">
                    <div className="min-w-0">
                        <h1 className="text-4xl font-bold tracking-[-0.04em] lg:text-5xl">Seller dashboard</h1>
                        <p className="mt-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">{email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <Button asChild variant="outline" className="glass-surface h-12 rounded-full px-4 font-semibold sm:px-6">
                            <Link to="/seller/listings"><Package aria-hidden="true" />My listings</Link>
                        </Button>
                        <Button asChild className="h-12 rounded-full px-4 font-semibold hover:bg-primary-hover sm:px-6">
                            <Link to="/seller/upload"><Plus aria-hidden="true" />Upload asset</Link>
                        </Button>
                    </div>
                </div>
            </header>
            <nav className="sticky top-[73px] z-30 border-b bg-background" aria-label="Seller dashboard">
                <div className="catalog-content seller-nav">
                    <a href="#overview" aria-current={!showingOrders ? "location" : undefined}><LayoutDashboard />Overview</a>
                    <a href="#recent-orders" aria-current={showingOrders ? "location" : undefined}><ReceiptText />Recent orders</a>
                    <Link to="/seller/store" className="seller-store-link ml-auto" title="Store settings">
                        <Settings /><span className="max-md:sr-only">Store settings</span>
                    </Link>
                    <Link to={`/stores/${sellerId}`} className="seller-store-link" title="View store">
                        <Store /><span className="max-md:sr-only">View store</span><ArrowUpRight className="size-4 max-md:hidden" />
                    </Link>
                </div>
            </nav>
            <div className="catalog-content space-y-5 py-6 sm:py-8">
                {children}
                <SellerStripeReminder sellerId={sellerId} />
                <SellerPerformance />
                <div id="recent-orders" ref={orders} className="scroll-mt-40">
                    <SellerRecentOrdersSection />
                </div>
            </div>
        </main>
    );
}
