import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownToLine, ArrowRight, ClipboardCheck, Flag, Package, ReceiptText, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { Button } from "./ui/button";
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
    { to: "/admin/applications", label: "Seller applications", field: "pendingApplications", icon: Users },
    { to: "/admin/assets/pending", label: "Assets", field: "pendingAssets", icon: ClipboardCheck },
    { to: "/admin/reports", label: "Reports", field: "pendingReports", icon: Flag },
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

function ReviewQueues({ data }: { data?: DashboardStats }) {
    return (
        <nav aria-labelledby="admin-review-heading" className="space-y-3">
            <h2 id="admin-review-heading" className="text-xl font-semibold tracking-tight">Review queues</h2>
            <ul className="grid divide-y divide-border rounded-xl border border-border bg-muted/55 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {reviewQueues.map(({ to, label, field, icon: Icon }) => {
                    const count = data?.[field];
                    return (
                        <li key={to} className="min-w-0">
                            <Link
                                to={to}
                                aria-label={count === undefined ? `${label}, count unavailable` : `${label}, ${count.toLocaleString()} pending`}
                                className="relative flex min-h-18 items-center gap-3 px-4 py-3 hover:bg-muted focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:min-h-24 sm:gap-4 sm:px-5"
                            >
                                <Icon className="size-5 shrink-0 text-brand-link" aria-hidden="true" />
                                <span className="min-w-0 flex-1 text-base leading-6 font-semibold">{label}</span>
                                <span
                                    aria-hidden="true"
                                    className="max-w-[35%] text-end text-xl font-semibold text-brand-link tabular-nums [overflow-wrap:anywhere] sm:text-2xl"
                                >
                                    {count?.toLocaleString() ?? "—"}
                                </span>
                                <ArrowRight className="size-4 shrink-0 text-brand-link" aria-hidden="true" />
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}

function RecentSystemLogs() {
    const activity = useAdminActivity({});
    const logs = activity.data?.items.slice(0, 5) ?? [];
    const unavailable = activity.isError && !activity.data;

    return (
        <section aria-labelledby="admin-activity-heading">
            <Card className="gap-0 rounded-xl py-0 text-base ring-border">
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3 sm:px-6">
                    <h2 id="admin-activity-heading" className="text-xl font-semibold tracking-tight">Recent admin activity</h2>
                    <div className="flex flex-wrap items-center gap-1">
                        <Button variant="ghost" size="icon" className="size-11" disabled={activity.isFetching} onClick={() => void activity.refetch()} aria-label="Refresh admin activity">
                            <RefreshCw className={activity.isFetching ? "motion-safe:animate-spin" : undefined} aria-hidden="true" />
                        </Button>
                        <Button asChild variant="ghost" className="min-h-11 h-auto px-3 text-brand-link max-w-full whitespace-normal py-2 text-base leading-6">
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
                                <p className="px-4 py-6 text-base text-muted-foreground sm:px-6">No admin activity yet.</p>
                            ) : (
                                <ul className="divide-y divide-border">
                                    {logs.map((log) => (
                                        <li key={log.id} className="grid gap-y-1.5 px-4 py-4 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_auto] md:gap-x-5">
                                            <p className="text-base font-semibold [overflow-wrap:anywhere]">{log.action}</p>
                                            <div className="min-w-0 space-y-1 text-base [overflow-wrap:anywhere]">
                                                <p>By {log.actorName || log.actorEmail || `User #${log.actorId}`}</p>
                                                {log.targetLabel && <p className="text-muted-foreground">Subject: {log.targetLabel}</p>}
                                                {log.reason && <p className="whitespace-pre-line text-muted-foreground">Reason: {log.reason}</p>}
                                            </div>
                                            <time dateTime={log.createdAt} className="text-base text-muted-foreground md:text-end">{activityDate.format(new Date(log.createdAt))} UTC</time>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </>
                    )}
                </CardContent>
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
                <h2 id="admin-analytics-heading" className="text-xl font-semibold tracking-tight">Marketplace analytics</h2>
                <div role="group" aria-label="Chart period" className="flex flex-wrap rounded-xl border border-control bg-card p-1">
                    {["3", "6"].map((period) => (
                        <Button
                            key={period}
                            type="button"
                            variant="ghost"
                            aria-pressed={months === period}
                            disabled={points.length === 0}
                            onClick={() => setMonths(period)}
                            className="min-h-11 h-auto rounded-lg px-3 text-base leading-6 whitespace-normal text-muted-foreground aria-pressed:bg-muted aria-pressed:text-brand-link"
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
                            <Card key={metric} className="min-w-0 gap-4 rounded-xl py-5 ring-border">
                                <CardHeader className="px-4 sm:px-6">
                                    <h3 className="text-lg font-semibold tracking-tight">{metric === "users" ? "New users per month" : `Monthly sales (${currency})`}</h3>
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
                                                    <Bar dataKey="users" fill="var(--color-users)" radius={[4, 4, 0, 0]} maxBarSize={52} isAnimationActive={false} />
                                                </BarChart>
                                            ) : (
                                                <LineChart accessibilityLayer={false} data={chartData} margin={{ top: 10, right: 8, bottom: 4, left: 0 }}>
                                                    <CartesianGrid vertical={false} strokeDasharray="3 5" />
                                                    <XAxis dataKey="label" axisLine={false} tickLine={false} tickMargin={10} tick={{ fontSize: 14, fill: "var(--muted-foreground)" }} />
                                                    <YAxis width={48} domain={[0, (max: number) => Math.max(1, max)]} axisLine={false} tickLine={false} tick={{ fontSize: 14, fill: "var(--muted-foreground)" }} tickFormatter={(value) => compactNumber.format(value)} />
                                                    <ChartTooltip isAnimationActive={false} content={<ChartTooltipContent labelFormatter={(_, payload) => payload[0]?.payload.period} formatter={(value) => money.format(Number(value))} />} />
                                                    <Line type="linear" dataKey="revenue" stroke="var(--color-revenue)" strokeWidth={2.5} dot={{ r: 3, fill: "var(--color-revenue)", strokeWidth: 0 }} isAnimationActive={false} />
                                                </LineChart>
                                            )}
                                        </ChartContainer>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                    <details className="rounded-xl border border-border bg-card">
                        <summary className="min-h-11 cursor-pointer rounded-xl px-4 py-3 text-base font-semibold text-brand-link focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5">View monthly data</summary>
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

export default function AdminDashboardSection() {
    const { data, isLoading, isError, refetch, isFetching } = useDashboardStats();
    const displayCurrency = useCurrencyStore((s) => s.displayCurrency);
    const [months, setMonths] = useState("6");
    const revenueCurrency = data?.revenueCurrency ?? "USD";
    const money = new Intl.NumberFormat(undefined, { style: "currency", currency: displayCurrency });
    const monthly = (data?.monthlyTrends ?? []).slice(-Number(months));
    const totalSales = data?.totalRevenue == null ? "Unavailable" : money.format(convertFiat(data.totalRevenue, revenueCurrency, displayCurrency));
    const missingSales = data?.totalRevenue === null;
    const statsUnavailable = isError && !data;
    const overview = data ? [
        { label: "Total users", value: data.totalUsers.toLocaleString() },
        { label: "Published assets", value: data.totalAssets.toLocaleString() },
        { label: `Total sales (${displayCurrency})`, value: totalSales },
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
        <section aria-labelledby="admin-dashboard-heading" className="space-y-8 sm:space-y-10">
            <header className="flex flex-wrap items-center justify-between gap-4">
                <h1 id="admin-dashboard-heading" className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Admin dashboard</h1>
                <Button className="min-h-11 h-auto gap-2 px-4 max-w-full whitespace-normal py-2 text-base leading-6" onClick={exportReport} disabled={!data}><ArrowDownToLine className="size-4" aria-hidden="true" />Export CSV</Button>
            </header>

            {statsUnavailable && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-base sm:px-5">
                    <p role="alert">Marketplace statistics couldn’t load.</p>
                    <Button variant="outline" className="min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" onClick={() => void refetch()} disabled={isFetching} aria-label="Retry marketplace statistics">Try again</Button>
                </div>
            )}

            <ReviewQueues data={data} />

            <nav aria-labelledby="admin-management-heading" className="space-y-3">
                <h2 id="admin-management-heading" className="text-xl font-semibold tracking-tight">Manage marketplace</h2>
                <ul className="grid grid-cols-1 gap-x-5 sm:grid-cols-2 lg:grid-cols-4">
                    {managementLinks.map(({ to, label, icon: Icon }) => (
                        <li key={to} className="min-w-0 border-b border-border">
                            <Link to={to} className="flex min-h-12 items-center gap-3 rounded-sm py-2 text-base font-medium hover:bg-accent/40 hover:text-brand-link focus-visible:outline-2 focus-visible:outline-ring">
                                <Icon className="size-4 shrink-0 text-brand-link" aria-hidden="true" />
                                <span className="flex-1">{label}</span>
                                <ArrowRight className="size-4 shrink-0 text-brand-link" aria-hidden="true" />
                            </Link>
                        </li>
                    ))}
                </ul>
            </nav>

            {(data || isLoading) && (
                <section aria-labelledby="admin-overview-heading" className="space-y-3">
                    <h2 id="admin-overview-heading" className="text-xl font-semibold tracking-tight">Marketplace overview</h2>
                    {isLoading && <p role="status" className="rounded-xl border border-border bg-card p-5 text-base text-muted-foreground">Loading marketplace statistics…</p>}
                    {data && (isError || missingSales) && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-base sm:px-5">
                            <p role="status">{isError ? "Couldn’t refresh statistics. Showing the last loaded figures." : "Sales totals are unavailable because the exchange rate could not be loaded."}</p>
                            <Button variant="outline" className="min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" onClick={() => void refetch()} disabled={isFetching} aria-label="Retry marketplace statistics">Try again</Button>
                        </div>
                    )}
                    {data && (
                        <div className="rounded-xl border border-border bg-card">
                            <dl className="grid divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                                {overview.map(({ label, value }) => (
                                    <div key={label} className="min-w-0 px-4 py-4 sm:px-5 sm:py-5">
                                        <dt className="text-base text-muted-foreground">{label}</dt>
                                        <dd className="mt-1 text-2xl font-semibold tracking-tight tabular-nums [overflow-wrap:anywhere] sm:text-3xl">{value}</dd>
                                    </div>
                                ))}
                            </dl>
                            <dl aria-label="SOL sales summary" className="grid divide-y divide-border border-t border-border bg-muted/30 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                                {solTotals.map(({ label, value }) => (
                                    <div key={label} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
                                        <dt className="text-base text-muted-foreground">{label}</dt>
                                        <dd className="min-w-0 text-lg font-semibold text-brand-link tabular-nums [overflow-wrap:anywhere]">{value}</dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    )}
                </section>
            )}

            {data && (
                <Analytics
                    points={monthly.map((point) => ({
                        ...point,
                        revenue: point.revenue === null ? null : convertFiat(point.revenue, revenueCurrency, displayCurrency),
                    }))}
                    currency={displayCurrency}
                    months={months}
                    setMonths={setMonths}
                />
            )}
            <RecentSystemLogs />
        </section>
    );
}
