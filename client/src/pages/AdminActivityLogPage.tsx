import { useState, type FormEvent } from "react";
import { ArrowDownToLine, ArrowLeft, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { ACTIVITY_CATEGORIES, type ActivityCategory, type AdminActivityEntry, type AdminActivityFilters } from "../../../shared/types/adminActivityLog";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { useAdminActivity } from "../hooks/useAdminActivity";
import apiClient from "../lib/apiClient";

const categories = Object.keys(ACTIVITY_CATEGORIES) as ActivityCategory[];
const utcDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

function FilterForm({ filters, apply, clear }: {
    filters: AdminActivityFilters;
    apply: (filters: URLSearchParams) => void;
    clear: () => void;
}) {
    const [dateError, setDateError] = useState(false);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const next = new URLSearchParams();
        for (const [key, value] of new FormData(event.currentTarget)) {
            if (typeof value === "string" && value.trim()) next.set(key, value.trim());
        }
        const from = next.get("from");
        const to = next.get("to");
        if (from && to && from > to) {
            setDateError(true);
            return;
        }
        apply(next);
    }

    return (
        <form aria-label="Search and filter activity" onSubmit={submit} onChange={() => setDateError(false)} className="border-b border-border p-4 sm:p-5">
            <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto_auto_auto]">
                <label className="grid gap-1.5 text-base font-medium">
                    Search
                    <span className="relative">
                        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input name="search" type="search" defaultValue={filters.search} maxLength={200} placeholder="Action, actor, subject or reason" className="h-11 bg-background pl-9 border-control md:text-base" />
                    </span>
                </label>
                <label className="grid gap-1.5 text-base font-medium">
                    Category
                    <select name="category" defaultValue={filters.category ?? ""} className="h-11 w-full rounded-md border border-control bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-ring">
                        <option value="">All categories</option>
                        {categories.map((category) => <option key={category} value={category}>{ACTIVITY_CATEGORIES[category]}</option>)}
                    </select>
                </label>
                <label className="grid gap-1.5 text-base font-medium">From (UTC)
                    <Input type="date" name="from" max="9999-12-31" defaultValue={filters.from} className="h-11 min-w-0 w-full bg-background border-control md:text-base" />
                </label>
                <label className="grid gap-1.5 text-base font-medium">To (UTC)
                    <Input type="date" name="to" aria-invalid={dateError || undefined} aria-describedby={dateError ? "admin-log-date-error" : undefined} max="9999-12-31" defaultValue={filters.to} className="h-11 min-w-0 w-full bg-background border-control md:text-base" />
                </label>
                <div className="flex gap-2 sm:col-span-2 xl:col-span-1">
                    <Button type="submit" variant="outline" className="min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control">Apply</Button>
                    <Button type="button" variant="ghost" className="min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6" onClick={(event) => { event.currentTarget.form?.reset(); setDateError(false); clear(); }}>Clear</Button>
                </div>
            </div>
            {dateError && <p id="admin-log-date-error" role="alert" className="mt-3 text-base text-destructive">The end date must be on or after the start date.</p>}
        </form>
    );
}

const activityColumns = "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1.5fr)_minmax(8rem,0.8fr)]";

function ActivityEntries({ items }: { items: AdminActivityEntry[] }) {
    const columnLabel = "text-base font-medium text-muted-foreground lg:sr-only";

    return (
        <>
            <div aria-hidden="true" className={`hidden gap-x-4 border-b border-border bg-muted/45 px-5 py-3 text-base font-medium text-muted-foreground lg:grid ${activityColumns}`}>
                <span>Action</span><span>Actor</span><span>Subject</span><span>Reason</span><span>Time (UTC)</span>
            </div>
            <ol role="list" aria-label="Recorded activity, newest first" className="divide-y divide-border">
                {items.map((entry) => (
                    <li key={entry.id} className={`grid min-w-0 gap-x-4 gap-y-3 px-4 py-4 text-base [overflow-wrap:anywhere] sm:grid-cols-2 sm:px-5 ${activityColumns}`}>
                        <div>
                            <p className="font-semibold">{entry.action}</p>
                            <p className="mt-0.5 text-base text-muted-foreground">{ACTIVITY_CATEGORIES[entry.category]}</p>
                        </div>
                        <div>
                            <p className={columnLabel}>Actor</p>
                            <p>{entry.actorName || entry.actorEmail || `User #${entry.actorId}`}</p>
                            {entry.actorName && entry.actorEmail && <p className="text-base text-muted-foreground">{entry.actorEmail}</p>}
                        </div>
                        <div>
                            <p className={columnLabel}>Subject</p>
                            <p>{entry.targetLabel ?? "—"}</p>
                        </div>
                        <div>
                            <p className={columnLabel}>Reason</p>
                            <p className="whitespace-pre-line text-muted-foreground">{entry.reason || "—"}</p>
                        </div>
                        <div>
                            <p className={columnLabel}>Time</p>
                            <time dateTime={entry.createdAt} className="text-muted-foreground">{utcDate.format(new Date(entry.createdAt))} UTC</time>
                        </div>
                    </li>
                ))}
            </ol>
        </>
    );
}

export default function AdminActivityLogPage() {
    const [params, setParams] = useSearchParams();
    const [exporting, setExporting] = useState(false);
    const [exportError, setExportError] = useState(false);
    const rawPage = params.get("page") ?? "1";
    const page = /^[1-9]\d{0,6}$/.test(rawPage) && Number(rawPage) <= 1_000_000 ? Number(rawPage) : 1;
    const filters: AdminActivityFilters = {
        search: params.get("search")?.trim().slice(0, 200) || undefined,
        category: categories.find((category) => category === params.get("category")),
        from: params.get("from") || undefined,
        to: params.get("to") || undefined,
    };
    const activity = useAdminActivity(filters, page);
    const items = activity.data?.items ?? [];
    const filtered = Boolean(filters.search || filters.category || filters.from || filters.to);

    function setPage(next: number) {
        const updated = new URLSearchParams(params);
        if (next === 1) updated.delete("page");
        else updated.set("page", String(next));
        setParams(updated, { preventScrollReset: true });
    }

    async function exportCsv() {
        setExporting(true);
        setExportError(false);
        try {
            const { data } = await apiClient.get<Blob>("/logs/activity/export", { params: filters, responseType: "blob" });
            const url = URL.createObjectURL(data);
            const link = document.createElement("a");
            link.href = url;
            link.download = `pasarpixel-activity-log-${new Date().toISOString().slice(0, 10)}.csv`;
            link.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch {
            setExportError(true);
        } finally {
            setExporting(false);
        }
    }

    return (
        <main className="min-h-[calc(100dvh-73px)] bg-background py-5 text-foreground sm:py-9 text-base">
            <div className="home-content space-y-5 sm:space-y-6">
                <Link to="/dashboard" className="inline-flex min-h-11 items-center gap-2 rounded-sm font-medium text-brand-link hover:underline focus-visible:outline-2 focus-visible:outline-ring"><ArrowLeft className="size-3.5" aria-hidden="true" />Back to dashboard</Link>
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Activity log</h1>
                    <Button className="min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6" disabled={exporting || activity.isPending || activity.isError || (!items.length && page === 1)} onClick={() => void exportCsv()}>
                        <ArrowDownToLine className="size-4" aria-hidden="true" />{exporting ? "Exporting…" : "Export CSV"}
                    </Button>
                </header>
                {exportError && <p role="alert" className="text-base text-destructive">Unable to export activity. Try again.</p>}
                <section aria-label="Activity entries" className="overflow-hidden rounded-xl border border-border bg-card">
                    <FilterForm key={JSON.stringify(filters)} filters={filters} apply={(next) => setParams(next)} clear={() => setParams({})} />
                    {activity.isError && activity.data && (
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/45 px-4 py-3 sm:px-5">
                            <p role="status" className="text-base text-muted-foreground">Couldn’t refresh. Showing the last loaded activity.</p>
                            <Button variant="outline" className="min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" disabled={activity.isFetching} onClick={() => void activity.refetch()}>Try again</Button>
                        </div>
                    )}
                    {activity.isPending ? <p role="status" className="p-8 text-center text-base text-muted-foreground">Loading activity…</p>
                        : activity.isError && !activity.data ? <div role="alert" className="grid justify-items-center gap-3 p-8 text-center text-base">
                            <p>Unable to load activity. Check your filters or try again.</p><Button variant="outline" className="min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" disabled={activity.isFetching} onClick={() => void activity.refetch()}>Try again</Button>
                        </div>
                        : items.length === 0 ? <p role="status" className="p-8 text-center text-base text-muted-foreground">
                            {page > 1 ? "No activity on this page." : filtered ? "No activity matches these filters." : "No activity has been recorded yet."}
                        </p> : <ActivityEntries items={items} />}
                    {!activity.isPending && !activity.isError && (page > 1 || activity.data?.hasNextPage) && (
                        <nav aria-label="Activity log pages" className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-4 py-3 sm:px-5">
                            <span className="mr-2 text-base text-muted-foreground">Page {page}</span>
                            <Button variant="outline" size="icon" className="size-11 border-control" aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft aria-hidden="true" /></Button>
                            <Button variant="outline" size="icon" className="size-11 border-control" aria-label="Next page" disabled={!activity.data?.hasNextPage} onClick={() => setPage(page + 1)}><ChevronRight aria-hidden="true" /></Button>
                        </nav>
                    )}
                </section>
            </div>
        </main>
    );
}
