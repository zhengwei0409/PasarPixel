import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
    Activity, ArrowDownToLine, ArrowRight, ArrowUpRight, ChartNoAxesColumn, ClipboardCheck,
    CreditCard, Flag, LayoutDashboard, Package, ReceiptText, RefreshCw, ShieldCheck, Users, Wallet,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { Button } from "./ui/button";
import { PageControls } from "./ui/Pagination";
import { ADMIN_ACTIVITY_PAGE_SIZE } from "../../../shared/types/adminActivityLog";
import { Card, CardContent, CardHeader } from "./ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./ui/chart";
import { useDashboardStats } from "../hooks/useDashboardStats";
import { useAdminActivity } from "../hooks/useAdminActivity";
import { useCurrencyStore } from "../stores/currencyStore";
import { convertFiat, formatLamportsSol } from "../lib/price";
import type { Currency } from "../types/asset";
import type { DashboardStats } from "../types/dashboard";

const managementLinks = [
    { to: "/admin/users", label: "Manage users", icon: Users },
    { to: "/admin/sellers", label: "Manage sellers", icon: ShieldCheck },
    { to: "/admin/assets", label: "View all assets", icon: Package },
    { to: "/admin/transactions", label: "View transactions", icon: ReceiptText },
];

const reviewQueues = [
    { to: "/admin/applications", label: "Seller applications", field: "pendingApplications", icon: Users, tint: "bg-muted/55 hover:bg-muted" },
    { to: "/admin/assets/pending", label: "Assets", field: "pendingAssets", icon: ClipboardCheck, tint: "bg-brand-peach/40 hover:bg-brand-peach/70" },
    { to: "/admin/reports", label: "Reports", field: "pendingReports", icon: Flag, tint: "bg-brand-coral/10 hover:bg-brand-coral/20" },
] as const;

const chartConfig = {
    users: { label: "New users", color: "var(--chart-1)" },
    revenue: { label: "Sales", color: "var(--chart-3)" },
};

const activityDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
const shortMonth = new Intl.DateTimeFormat(undefined, { month: "short", timeZone: "UTC" });
const fullMonth = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
const compactNumber = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });

type MonthlyPoint = NonNullable<DashboardStats["monthlyTrends"]>[number];

const panelClass = "min-w-0 rounded-3xl border bg-white p-5 shadow-xs sm:p-6";
const titleClass = "text-xl font-bold tracking-tight sm:text-2xl";

function ReviewQueues({ data }: { data?: DashboardStats }) {
    return (
        <nav aria-labelledby="admin-review-heading" className={`${panelClass} flex flex-col gap-4`}>
            <h2 id="admin-review-heading" className={titleClass}>Review queues</h2>
            <ul className="grid flex-1 gap-3 sm:grid-cols-3">
                {reviewQueues.map(({ to, label, field, icon: Icon, tint }) => {
                    const count = data?.[field];
                    return (
                        <li key={to} className="min-w-0">
                            <Link
                                to={to}
                                aria-label={count === undefined ? `${label}, count unavailable` : `${label}, ${count.toLocaleString()} pending`}
                                className={`home-focus grid h-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 rounded-2xl p-3 transition-colors sm:grid-cols-[1fr_auto] sm:grid-rows-[auto_auto_1fr] sm:gap-y-3 sm:p-4 ${tint}`}
                            >
                                <span className="grid size-9 place-items-center rounded-xl bg-white/80 text-brand-link">
                                    <Icon className="size-5" aria-hidden="true" />
                                </span>
                                <span className="min-w-0 font-semibold leading-tight wrap-anywhere sm:col-span-2 sm:row-start-3 sm:self-start">{label}</span>
                                <span aria-hidden="true" className="text-xl font-bold tracking-tight tabular-nums wrap-anywhere max-sm:max-w-20 sm:col-span-2 sm:row-start-2 sm:text-3xl">
                                    {count?.toLocaleString() ?? "—"}
                                </span>
                                <ArrowUpRight className="size-5 text-brand-link sm:col-start-2 sm:row-start-1" aria-hidden="true" />
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}

function MarketplaceLinks() {
    return (
        <nav aria-labelledby="admin-management-heading" className={`${panelClass} flex flex-col gap-4`}>
            <h2 id="admin-management-heading" className={titleClass}>Manage marketplace</h2>
            <ul className="grid flex-1 gap-3 sm:grid-cols-2">
                {managementLinks.map(({ to, label, icon: Icon }) => (
                    <li key={to} className="min-w-0">
                        <Link to={to} className="home-focus group flex h-full min-h-16 items-center gap-3 rounded-2xl border p-3 font-semibold lg:max-xl:gap-2 lg:max-xl:px-2 transition-colors hover:border-brand-lavender hover:bg-muted/30">
                            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-brand-link">
                                <Icon className="size-5" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1 leading-tight wrap-anywhere">{label}</span>
                            <ArrowRight className="size-4 shrink-0 text-brand-link lg:max-xl:hidden motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}

const RECENT_PAGE_SIZE = 5;
// Reuse the full activity log's cached batches for the smaller dashboard pages.
const PAGES_PER_BATCH = ADMIN_ACTIVITY_PAGE_SIZE / RECENT_PAGE_SIZE;

function RecentSystemLogs() {
    const [requestedPage, setPage] = useState(1);
    const batch = Math.floor((requestedPage - 1) / PAGES_PER_BATCH);
    const activity = useAdminActivity({}, batch + 1);
    const items = activity.data?.items ?? [];
    const firstPage = batch * PAGES_PER_BATCH + 1;
    const lastPage = firstPage + Math.max(0, Math.ceil(items.length / RECENT_PAGE_SIZE) - 1);
    const page = Math.min(requestedPage, lastPage);
    const offset = (page - firstPage) * RECENT_PAGE_SIZE;
    const logs = items.slice(offset, offset + RECENT_PAGE_SIZE);
    const unavailable = activity.isError && !activity.data;

    return (
        <section aria-labelledby="admin-activity-heading">
            <Card className="gap-0 rounded-3xl py-0 text-base shadow-xs ring-border">
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-5 py-4 sm:px-6">
                    <h2 id="admin-activity-heading" className={titleClass}>Recent admin activity</h2>
                    <div className="flex flex-wrap items-center gap-1">
                        <Button variant="ghost" size="icon" className="size-11 rounded-full bg-muted text-brand-link hover:bg-brand-lavender/50" disabled={activity.isFetching} onClick={() => void activity.refetch()} aria-label="Refresh admin activity">
                            <RefreshCw className={activity.isFetching ? "motion-safe:animate-spin" : undefined} aria-hidden="true" />
                        </Button>
                        <Button asChild variant="ghost" className="min-h-11 h-auto max-w-full rounded-full px-3 py-2 text-base font-semibold whitespace-normal text-brand-link">
                            <Link to="/admin/activity-log">View all activity<ArrowRight aria-hidden="true" /></Link>
                        </Button>
                    </div>
                </CardHeader>
                <CardContent className="px-0">
                    {activity.isPending ? (
                        <p role="status" className="px-4 py-6 text-base text-muted-foreground sm:px-6">Loading admin activity…</p>
                    ) : unavailable ? (
                        <p role="alert" className="px-4 py-6 text-base text-destructive sm:px-6">Activity couldn’t load. Use Refresh to try again.</p>
                    ) : (
                        <>
                            {activity.isError && <p role="status" className="border-b border-border bg-muted/45 px-4 py-3 text-base text-muted-foreground sm:px-6">Couldn’t refresh. Showing the last loaded activity.</p>}
                            {logs.length === 0 ? (
                                <p className="px-4 py-6 text-base text-muted-foreground sm:px-6">{page > 1 ? "No activity on this page." : "No admin activity yet."}</p>
                            ) : (
                                <ul className="divide-y divide-border">
                                    {logs.map((log) => (
                                        <li key={log.id} className="grid gap-y-1.5 px-5 py-5 hover:bg-muted/20 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_auto] md:gap-x-5">
                                            <p className="text-base font-semibold [overflow-wrap:anywhere]">{log.action}</p>
                                            <div className="min-w-0 space-y-1 text-base [overflow-wrap:anywhere]">
                                                <p>By {log.actorName || log.actorEmail || `User #${log.actorId}`}</p>
                                                {log.targetLabel && <p className="text-muted-foreground">Subject: {log.targetLabel}</p>}
                                                {log.reason && <p className="whitespace-pre-line text-muted-foreground">Reason: {log.reason}</p>}
                                            </div>
                                            <time dateTime={log.createdAt} className="text-sm leading-6 text-muted-foreground md:text-end">{activityDate.format(new Date(log.createdAt))} UTC</time>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </>
                    )}
                </CardContent>
                {!activity.isPending && (lastPage > 1 || activity.data?.hasNextPage) && (
                    <footer className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 sm:px-6">
                        <span role="status" className="text-base text-muted-foreground">Page {page}</span>
                        <PageControls label="Recent admin activity pages" page={page} totalPages={lastPage}
                            hasMore={activity.data?.hasNextPage} disabled={activity.isFetching} setPage={setPage} scrollTarget="#activity" />
                    </footer>
                )}
            </Card>
        </section>
    );
}

function Analytics({ points, currency, months, setMonths }: {
    points: MonthlyPoint[];
    currency: Currency;
    months: string;
    setMonths: (months: string) => void;
}) {
    const chartData = points.map((point) => {
        const date = new Date(`${point.month}-01T00:00:00Z`);
        return { ...point, label: shortMonth.format(date), period: fullMonth.format(date) };
    });
    const money = new Intl.NumberFormat(undefined, { style: "currency", currency });
    const hasSalesGaps = points.some((point) => point.revenue === null);
    const hasSalesData = points.some((point) => point.revenue !== null);

    return (
        <section aria-labelledby="admin-analytics-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="admin-analytics-heading" className={titleClass}>Marketplace analytics</h2>
                <div role="group" aria-label="Chart period" className="flex flex-wrap rounded-full border bg-white p-1 shadow-xs">
                    {["3", "6"].map((period) => (
                        <Button
                            key={period}
                            type="button"
                            variant="ghost"
                            aria-pressed={months === period}
                            disabled={points.length === 0}
                            onClick={() => setMonths(period)}
                            className="min-h-11 h-auto rounded-full px-4 text-base font-semibold whitespace-normal text-muted-foreground aria-pressed:bg-primary aria-pressed:text-white"
                        >
                            {period} months
                        </Button>
                    ))}
                </div>
            </div>
            {points.length === 0 ? (
                <p role="status" className="rounded-xl border border-border bg-card p-5 text-base text-muted-foreground">Monthly analytics are unavailable.</p>
            ) : (
                <>
                    {hasSalesGaps && hasSalesData && <p role="status" className="text-base text-muted-foreground">Some months are missing sales figures.</p>}
                    <div className="grid gap-4 lg:grid-cols-2">
                        {(["users", "revenue"] as const).map((metric) => (
                            <Card key={metric} className="min-w-0 gap-4 rounded-3xl py-6 shadow-xs ring-border">
                                <CardHeader className="px-4 sm:px-6">
                                    <h3 className="text-xl font-bold tracking-tight">{metric === "users" ? "New users per month" : `Monthly sales (${currency})`}</h3>
                                </CardHeader>
                                <CardContent className="px-3 sm:px-5">
                                    {metric === "revenue" && !hasSalesData ? (
                                        <p className="grid h-52 place-items-center px-4 text-center text-base text-muted-foreground sm:h-60">No sales figures are available for this period.</p>
                                    ) : (
                                        <ChartContainer aria-hidden="true" config={chartConfig} className="h-52 w-full sm:h-60">
                                            {metric === "users" ? (
                                                <BarChart accessibilityLayer={false} data={chartData} margin={{ top: 10, right: 6, bottom: 4, left: 0 }}>
                                                    <CartesianGrid vertical={false} strokeDasharray="3 5" />
                                                    <XAxis dataKey="label" axisLine={false} tickLine={false} tickMargin={10} tick={{ fontSize: 14, fill: "var(--muted-foreground)" }} />
                                                    <YAxis width={40} allowDecimals={false} domain={[0, (max: number) => Math.max(1, max)]} axisLine={false} tickLine={false} tick={{ fontSize: 14, fill: "var(--muted-foreground)" }} tickFormatter={(value) => compactNumber.format(value)} />
                                                    <ChartTooltip isAnimationActive={false} content={<ChartTooltipContent labelFormatter={(_, payload) => payload[0]?.payload.period} />} />
                                                    <Bar dataKey="users" fill="var(--color-users)" radius={[7, 7, 0, 0]} maxBarSize={52} isAnimationActive={false} />
                                                </BarChart>
                                            ) : (
                                                <LineChart accessibilityLayer={false} data={chartData} margin={{ top: 10, right: 16, bottom: 4, left: 0 }}>
                                                    <CartesianGrid vertical={false} strokeDasharray="3 5" />
                                                    <XAxis dataKey="label" axisLine={false} tickLine={false} tickMargin={10} tick={{ fontSize: 14, fill: "var(--muted-foreground)" }} />
                                                    <YAxis width={48} domain={[0, (max: number) => Math.max(1, max)]} axisLine={false} tickLine={false} tick={{ fontSize: 14, fill: "var(--muted-foreground)" }} tickFormatter={(value) => compactNumber.format(value)} />
                                                    <ChartTooltip isAnimationActive={false} content={<ChartTooltipContent labelFormatter={(_, payload) => payload[0]?.payload.period} formatter={(value) => money.format(Number(value))} />} />
                                                    <Line type="linear" dataKey="revenue" stroke="var(--color-revenue)" strokeWidth={3} dot={{ r: 4, fill: "var(--color-revenue)", strokeWidth: 0 }} isAnimationActive={false} />
                                                </LineChart>
                                            )}
                                        </ChartContainer>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                    <details className="overflow-hidden rounded-2xl border bg-white shadow-xs">
                        <summary className="min-h-11 cursor-pointer rounded-2xl px-4 py-4 text-base font-semibold text-brand-link hover:bg-muted/30 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5">View monthly data</summary>
                        <table className="w-full table-fixed border-t border-border text-base tabular-nums">
                            <caption className="sr-only">Monthly marketplace analytics, grouped by UTC month</caption>
                            <thead className="bg-muted/55 text-muted-foreground">
                                <tr>
                                    <th scope="col" className="w-[35%] px-2 py-3 text-start font-medium sm:px-5">Month</th>
                                    <th scope="col" className="w-[25%] px-2 py-3 text-end font-medium sm:px-5">New users</th>
                                    <th scope="col" className="px-2 py-3 text-end font-medium [overflow-wrap:anywhere] sm:px-5">Sales ({currency})</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {chartData.map(({ month, period, users, revenue }) => (
                                    <tr key={month}>
                                        <th scope="row" className="px-2 py-3 text-start font-medium [overflow-wrap:anywhere] sm:px-5">{period}</th>
                                        <td className="px-2 py-3 text-end [overflow-wrap:anywhere] sm:px-5">{users.toLocaleString()}</td>
                                        <td className="px-2 py-3 text-end [overflow-wrap:anywhere] sm:px-5">{revenue === null ? "Unavailable" : money.format(revenue)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </details>
                </>
            )}
        </section>
    );
}

export default function AdminDashboardSection({ email, children }: { email?: string; children?: ReactNode }) {
    const { data, isLoading, isError, refetch, isFetching } = useDashboardStats();
    const displayCurrency = useCurrencyStore((s) => s.displayCurrency);
    const [months, setMonths] = useState("6");
    const analytics = useRef<HTMLDivElement>(null);
    const activity = useRef<HTMLDivElement>(null);
    const [current, setCurrent] = useState("overview");

    useEffect(() => {
        const update = () => {
            const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
            const activityTop = activity.current?.getBoundingClientRect().top ?? Infinity;
            const analyticsTop = analytics.current?.getBoundingClientRect().top ?? Infinity;
            if (window.scrollY > 0 && (activityTop <= 170 || atEnd)) setCurrent("activity");
            else if (analyticsTop <= 170) setCurrent("analytics");
            else setCurrent("overview");
        };
        update();
        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        return () => {
            window.removeEventListener("scroll", update);
            window.removeEventListener("resize", update);
        };
    }, [data]);

    const revenueCurrency = data?.revenueCurrency ?? "USD";
    const money = new Intl.NumberFormat(undefined, { style: "currency", currency: displayCurrency });
    const monthly = (data?.monthlyTrends ?? []).slice(-Number(months));
    const totalSales = data?.totalRevenue == null ? "Unavailable" : money.format(convertFiat(data.totalRevenue, revenueCurrency, displayCurrency));
    const missingSales = data?.totalRevenue === null;
    const statsUnavailable = isError && !data;
    const overview = data ? [
        { label: "Total users", value: data.totalUsers.toLocaleString(), icon: Users, tint: "bg-muted" },
        { label: "Published assets", value: data.totalAssets.toLocaleString(), icon: Package, tint: "bg-brand-peach/75" },
        { label: `Total sales (${displayCurrency})`, value: totalSales, icon: CreditCard, tint: "bg-brand-coral/20" },
    ] : [];
    const solTotals = data ? [
        { label: "Total SOL sales", value: formatLamportsSol(data.solVolumeLamports) },
        { label: "Platform fees from SOL sales", value: formatLamportsSol(data.solCommissionLamports) },
    ] : [];

    function exportReport() {
        if (!data) return;
        const exportMoney = (value: number | null) =>
            value === null ? "" : convertFiat(value, revenueCurrency, displayCurrency).toFixed(2);
        const rows = [
            ["Metric", "Value", "Currency"], ["Total users", data.totalUsers, ""], ["Published assets", data.totalAssets, ""],
            [`Total sales (${displayCurrency})`, exportMoney(data.totalRevenue), displayCurrency],
            ["Seller applications to review", data.pendingApplications, ""], ["Assets awaiting review", data.pendingAssets, ""], ["Reports awaiting review", data.pendingReports, ""],
            ["Total SOL sales (lamports)", data.solVolumeLamports, "SOL lamports"], ["Platform fees from SOL sales (lamports)", data.solCommissionLamports, "SOL lamports"],
            [], ["Month (UTC)", "New users", `Sales (${displayCurrency})`],
            ...monthly.map((point) => [point.month, point.users, exportMoney(point.revenue)]),
        ];
        const csvCell = (value: string | number | undefined) => {
            const text = String(value ?? "");
            return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        };
        const blob = new Blob([rows.map((row) => row.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `pasarpixel-report-${new Date().toISOString().slice(0, 10)}.csv`;
        anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    return (
        <main id="overview" aria-labelledby="admin-dashboard-heading" className="min-h-[calc(100dvh-73px)] scroll-mt-[73px]">
            <header className="catalog-hero">
                <div className="catalog-content flex flex-wrap items-center justify-between gap-5 py-7 md:py-10">
                    <div className="min-w-0">
                        <h1 id="admin-dashboard-heading" className="text-4xl font-bold tracking-[-0.04em] lg:text-5xl">Admin dashboard</h1>
                        {email && <p className="mt-2 text-sm text-muted-foreground wrap-anywhere">{email}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <Button variant="outline" className="glass-surface home-focus h-12 rounded-full px-4 font-semibold hover:[--glass-opacity:75%] sm:px-6"
                            onClick={() => void refetch()} disabled={isFetching} aria-label="Refresh marketplace statistics">
                            <RefreshCw className={isFetching ? "motion-safe:animate-spin" : undefined} aria-hidden="true" />Refresh
                        </Button>
                        <Button className="h-12 rounded-full px-4 font-semibold hover:bg-primary-hover sm:px-6" onClick={exportReport} disabled={!data}>
                            <ArrowDownToLine aria-hidden="true" />Export CSV
                        </Button>
                    </div>
                </div>
            </header>
            <nav className="sticky top-[73px] z-30 border-b bg-background" aria-label="Admin dashboard">
                <div className="catalog-content flex gap-1 py-3 sm:gap-2">
                    {[
                        { id: "overview", label: "Overview", icon: LayoutDashboard },
                        { id: "analytics", label: "Analytics", icon: ChartNoAxesColumn },
                        { id: "activity", label: "Activity", icon: Activity },
                    ].map(({ id, label, icon: Icon }) => (id !== "analytics" || data) && (
                        <a key={id} href={`#${id}`} aria-current={current === id ? "location" : undefined}
                            className="home-focus inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-1 text-sm font-medium hover:bg-muted aria-[current=location]:bg-muted aria-[current=location]:text-brand-link max-sm:flex-1 sm:px-4 sm:text-base">
                            <Icon className="hidden size-5 text-primary sm:block" aria-hidden="true" />{label}
                        </a>
                    ))}
                </div>
            </nav>
            <div className="catalog-content space-y-6 py-6 sm:space-y-8 sm:py-8">
                {children}
                {(isError || missingSales) && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-5">
                        <p role={statsUnavailable ? "alert" : "status"}>
                            {statsUnavailable ? "Marketplace statistics couldn’t load." : isError
                                ? "Couldn’t refresh statistics. Showing the last loaded figures."
                                : "Sales totals are unavailable because the exchange rate could not be loaded."}
                        </p>
                        <Button variant="outline" className="h-11 rounded-full px-5 font-semibold text-brand-link" onClick={() => void refetch()} disabled={isFetching} aria-label="Retry marketplace statistics">Try again</Button>
                    </div>
                )}
                <div className="grid gap-5 lg:grid-cols-2">
                    <ReviewQueues data={data} />
                    <MarketplaceLinks />
                </div>

                {(data || isLoading) && (
                    <section aria-labelledby="admin-overview-heading" className="space-y-4">
                        <h2 id="admin-overview-heading" className={titleClass}>Marketplace overview</h2>
                        {isLoading && (
                            <div role="status" className="grid gap-4 sm:grid-cols-3">
                                <span className="sr-only">Loading marketplace statistics…</span>
                                {[0, 1, 2].map((index) => <div key={index} className="h-32 rounded-3xl bg-muted/60 motion-safe:animate-pulse" />)}
                            </div>
                        )}
                        {data && (
                            <>
                                <dl className="grid gap-4 sm:grid-cols-3">
                                    {overview.map(({ label, value, icon: Icon, tint }) => (
                                        <div key={label} className={panelClass}>
                                            <dt className="flex items-center justify-between gap-2 font-medium text-muted-foreground">
                                                {label}
                                                <span className={`grid size-10 shrink-0 place-items-center rounded-full text-brand-link ${tint}`}>
                                                    <Icon className="size-5" aria-hidden="true" />
                                                </span>
                                            </dt>
                                            <dd className="mt-1 text-2xl font-bold tracking-tight tabular-nums wrap-anywhere lg:text-3xl">{value}</dd>
                                        </div>
                                    ))}
                                </dl>
                                <dl aria-label="SOL sales summary" className="grid divide-y rounded-2xl border bg-muted/45 md:grid-cols-2 md:divide-x md:divide-y-0">
                                    {solTotals.map(({ label, value }) => (
                                        <div key={label} className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-4 sm:px-6">
                                            <dt className="inline-flex items-center gap-2 font-medium text-muted-foreground">
                                                <Wallet className="size-5 shrink-0 text-brand-link" aria-hidden="true" />{label}
                                            </dt>
                                            <dd className="min-w-0 text-lg font-bold text-brand-link tabular-nums wrap-anywhere">{value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </>
                        )}
                    </section>
                )}

                {data && (
                    <div id="analytics" ref={analytics} className="scroll-mt-40">
                        <Analytics
                            points={monthly.map((point) => ({
                                ...point,
                                revenue: point.revenue === null ? null : convertFiat(point.revenue, revenueCurrency, displayCurrency),
                            }))}
                            currency={displayCurrency}
                            months={months}
                            setMonths={setMonths}
                        />
                    </div>
                )}
                <div id="activity" ref={activity} className="scroll-mt-40">
                    <RecentSystemLogs />
                </div>
            </div>
        </main>
    );
}
