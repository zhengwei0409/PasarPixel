import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Check, ChevronLeft, ChevronRight, Flag, Loader2, Search } from "lucide-react";
import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import ReasonPicker from "../components/ReasonPicker";
import { useReports, useResolveReport } from "../hooks/useReport";
import { getErrorMessage } from "../lib/errors";
import { ASSET_TAKEDOWN_REASONS } from "../lib/reportReasons";
import type { AdminReport, ReportStatus } from "../types/report";

type ReportFilter = "PENDING" | "RESOLVED" | "ALL";
type ReviewStep = "review" | "take_down" | "dismiss";
const PAGE_SIZE = 10;
const STATUS_LABELS: Record<ReportStatus, string> = { PENDING: "Pending", TAKEN_DOWN: "Taken down", DISMISSED: "Dismissed" };
const STATUS_STYLES: Record<ReportStatus, string> = {
    PENDING: "bg-accent text-primary-hover",
    TAKEN_DOWN: "bg-red-50 text-red-700",
    DISMISSED: "bg-secondary text-secondary-foreground",
};
const listingTitle = (report: AdminReport) => report.asset.title || (report.asset.status === null ? "Listing unavailable" : "Untitled listing");
const reporterName = (report: AdminReport) => report.reporter.name || report.reporter.email || "Unknown reporter";
const dateLabel = (date: string) => new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function ReportStatusBadge({ status }: { status: ReportStatus }) {
    return <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-base font-medium ${STATUS_STYLES[status]}`}><span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />{STATUS_LABELS[status]}</span>;
}

export default function AdminReportsPage() {
    const reports = useReports();
    const resolve = useResolveReport();
    const searchRef = useRef<HTMLInputElement>(null);
    const actionButtonRef = useRef<HTMLButtonElement | null>(null);
    const [filter, setFilter] = useState<ReportFilter>("PENDING");
    const [search, setSearch] = useState("");
    const [sort, setSort] = useState("newest");
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState<AdminReport | null>(null);
    const [step, setStep] = useState<ReviewStep>("review");
    const [reason, setReason] = useState("");
    const [notice, setNotice] = useState("");
    const pendingCount = reports.data?.filter((report) => report.status === "PENDING").length;
    const counts = { PENDING: pendingCount, RESOLVED: reports.data ? reports.data.length - (pendingCount ?? 0) : undefined, ALL: reports.data?.length };
    const query = search.trim().toLowerCase();
    const filtered = (reports.data ?? []).filter((report) => (filter === "ALL" || (filter === "RESOLVED" ? report.status !== "PENDING" : report.status === "PENDING"))
        && `${report.id} ${report.asset.title ?? ""} ${report.reason} ${report.reporter.name ?? ""} ${report.reporter.email ?? ""}`.toLowerCase().includes(query))
        .sort((a, b) => (Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id - b.id) * (sort === "oldest" ? 1 : -1));
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const start = (currentPage - 1) * PAGE_SIZE;
    const visible = filtered.slice(start, start + PAGE_SIZE);
    const listingExists = selected !== null && selected.asset.status !== null;
    const canViewListing = listingExists && selected?.asset.status !== "TAKEN_DOWN";

    function openReport(report: AdminReport, button: HTMLButtonElement) {
        actionButtonRef.current = button;
        resolve.reset();
        setReason("");
        setStep("review");
        setNotice("");
        setSelected(report);
    }

    function changeStep(next: ReviewStep) {
        resolve.reset();
        if (next === "take_down") setReason("");
        setStep(next);
    }

    function confirmResolution() {
        if (!selected || selected.status !== "PENDING" || resolve.isPending || step === "review") return;
        if (step === "take_down" && (!reason.trim() || !listingExists)) return;
        resolve.mutate({ reportId: selected.id, action: step, ...(step === "take_down" ? { reason: reason.trim() } : {}) }, {
            onSuccess: () => {
                setNotice(`Report #${selected.id} ${step === "take_down" ? "resolved. Listing taken down." : "dismissed."}`);
                setSelected(null);
                setReason("");
            },
        });
    }

    return (
        <main className="min-h-[calc(100dvh-73px)] bg-background py-5 text-foreground sm:py-9 text-base">
            <div className="home-content space-y-5 sm:space-y-6">
                <Link to="/dashboard" className="inline-flex min-h-11 items-center gap-2 rounded-sm font-medium text-brand-link transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring motion-reduce:transition-none"><ArrowLeft className="size-3.5" aria-hidden="true" />Back to dashboard</Link>
                <header className="flex min-h-11 items-center pb-2"><h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Reports</h1></header>
                <div role="status" aria-live="polite" className={notice ? "flex items-center gap-2 rounded-lg bg-accent px-4 py-3 text-base text-primary-hover" : "sr-only"}>{notice && <><Check className="size-4 shrink-0" aria-hidden="true" /><p className="min-w-0 [overflow-wrap:anywhere]">{notice}</p></>}</div>
                <Tabs value={filter} onValueChange={(value) => { setFilter(value as ReportFilter); setPage(1); }} className="gap-0 overflow-hidden rounded-xl border border-border bg-card">
                    <div className="@container flex flex-col gap-4 border-b border-border px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
                        <TabsList aria-label="Report status" className="group-data-horizontal/tabs:h-auto grid w-full min-w-0 grid-cols-3 gap-1 bg-muted/75 p-1 @min-[36rem]:flex @min-[36rem]:w-fit">
                            {([{ value: "PENDING", label: "Pending" }, { value: "RESOLVED", label: "Resolved" }, { value: "ALL", label: "All" }] as const).map(({ value, label }) => <TabsTrigger key={value} value={value} className="h-auto min-h-11 min-w-0 flex-col gap-1 px-1 py-2 text-center text-base leading-6 whitespace-normal text-muted-foreground data-active:bg-card data-active:text-brand-link motion-reduce:transition-none [overflow-wrap:anywhere] @min-[36rem]:flex-none @min-[36rem]:flex-row @min-[36rem]:gap-2 @min-[36rem]:px-3 @min-[36rem]:whitespace-nowrap">{label}<span className="rounded-md bg-secondary px-1.5 py-0.5 text-base tabular-nums text-secondary-foreground">{counts[value]?.toLocaleString() ?? "—"}</span></TabsTrigger>)}
                        </TabsList>
                        <div className="flex min-w-0 flex-col gap-3 sm:flex-row">
                            <div className="relative min-w-0 sm:w-64"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /><Input ref={searchRef} type="search" aria-label="Search reports" placeholder="Search reports…" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} className="h-11 bg-background/60 pl-9 border-control md:text-base" /></div>
                            <Select value={sort} onValueChange={(value) => { setSort(value); setPage(1); }}><SelectTrigger aria-label="Sort reports" className="h-auto min-h-11 w-full bg-background/60 sm:w-40 data-[size=default]:h-auto text-base min-w-0 border-control whitespace-normal text-left [overflow-wrap:anywhere] [&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]]:line-clamp-none"><SelectValue /></SelectTrigger><SelectContent className="max-w-[calc(100vw-2rem)] [&_[data-slot=select-item]]:min-h-11 [&_[data-slot=select-item]]:[overflow-wrap:anywhere] [&_[data-slot=select-item]]:text-base"><SelectItem value="newest">Newest first</SelectItem><SelectItem value="oldest">Oldest first</SelectItem></SelectContent></Select>
                        </div>
                    </div>
                    <TabsContent value={filter} className="@container m-0" aria-busy={reports.isLoading}>
                        {reports.isLoading ? <div role="status" className="flex min-h-64 items-center justify-center gap-2 text-base text-muted-foreground"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Loading reports…</div>
                            : reports.error || !reports.data ? <div role="alert" className="flex min-h-64 flex-col items-center justify-center gap-4 px-6 text-center"><p className="text-base">Unable to load reports.</p><Button variant="outline" className="min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" disabled={reports.isFetching} onClick={() => void reports.refetch()}>Try again</Button></div>
                            : visible.length === 0 ? <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center"><Flag className="mb-4 size-8 text-ring" strokeWidth={1.5} aria-hidden="true" /><h2 className="text-xl font-medium">{query ? "No reports found" : filter === "PENDING" ? "No pending reports" : filter === "RESOLVED" ? "No resolved reports" : "No reports yet"}</h2>{query && <Button variant="outline" className="mt-4 min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" onClick={() => { setSearch(""); setPage(1); }}>Clear search</Button>}</div>
                            : <table className="w-full table-fixed text-left text-base">
                                <caption className="sr-only">Marketplace reports and their status</caption>
                                <thead className="border-b border-border bg-muted/45 text-base text-muted-foreground"><tr>
                                    <th scope="col" className="px-4 py-3 font-medium sm:px-6">Listing &amp; reason</th>
                                    <th scope="col" className="hidden w-44 px-4 py-3 font-medium @min-[57rem]:table-cell">Reported by</th>
                                    <th scope="col" className="hidden w-32 px-4 py-3 font-medium @min-[36rem]:table-cell">Status</th>
                                    <th scope="col" className="hidden w-36 px-4 py-3 font-medium @min-[43rem]:table-cell">Reported</th>
                                    <th scope="col" className="w-[min(31%,7rem)] px-4 py-3 text-right font-medium @min-[36rem]:w-28 sm:px-6"><span className="sr-only">Actions</span></th>
                                </tr></thead>
                                <tbody className="divide-y divide-border">{visible.map((report) => <tr key={report.id} className="transition-colors hover:bg-muted/25 focus-within:bg-muted/25 motion-reduce:transition-none">
                                    <th scope="row" className="px-4 py-5 font-normal sm:px-6"><p className="[overflow-wrap:anywhere] font-semibold leading-5 tracking-tight">{listingTitle(report)}</p><p className="mt-1.5 line-clamp-2 [overflow-wrap:anywhere] text-base leading-5 text-muted-foreground">{report.reason}</p><p className="mt-2 [overflow-wrap:anywhere] text-base text-muted-foreground @min-[57rem]:hidden">{reporterName(report)}<span className="@min-[43rem]:hidden"> · {dateLabel(report.createdAt)}</span></p><div className="mt-2 @min-[36rem]:hidden"><ReportStatusBadge status={report.status} /></div></th>
                                    <td className="hidden [overflow-wrap:anywhere] px-4 py-5 text-base @min-[57rem]:table-cell">{reporterName(report)}</td>
                                    <td className="hidden px-4 py-5 @min-[36rem]:table-cell"><ReportStatusBadge status={report.status} /></td>
                                    <td className="hidden px-4 py-5 text-base text-muted-foreground @min-[43rem]:table-cell"><time dateTime={report.createdAt}>{dateLabel(report.createdAt)}</time></td>
                                    <td className="px-4 py-5 text-right sm:px-6"><Button variant="outline" className="min-h-11 h-auto bg-card px-3 text-base motion-reduce:transition-none max-w-full whitespace-normal py-2 leading-6 border-control" aria-haspopup="dialog" aria-label={`${report.status === "PENDING" ? "Review" : "View"} report ${report.id}`} disabled={resolve.isPending || reports.isFetching} onClick={(event) => openReport(report, event.currentTarget)}>{report.status === "PENDING" ? "Review" : "View"}</Button></td>
                                </tr>)}</tbody>
                            </table>}
                        {!reports.isLoading && !reports.error && reports.data && <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-4 sm:px-6"><p role="status" className="text-base text-muted-foreground">{filtered.length ? `${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)} of ${filtered.length.toLocaleString()}` : "0"} {filtered.length === 1 ? "report" : "reports"}</p>{totalPages > 1 && <nav aria-label="Report pages" className="flex items-center gap-2"><span className="mr-2 text-base text-muted-foreground">Page {currentPage} of {totalPages}</span><Button variant="outline" size="icon" className="size-11 border-control" aria-label="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft aria-hidden="true" /></Button><Button variant="outline" size="icon" className="size-11 border-control" aria-label="Next page" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}><ChevronRight aria-hidden="true" /></Button></nav>}</footer>}
                    </TabsContent>
                </Tabs>
            </div>
            <Dialog open={selected !== null} onOpenChange={(open) => { if (!open && !resolve.isPending) setSelected(null); }}>
                <DialogContent className="max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto p-6 sm:max-w-xl text-base [&>[data-slot=dialog-close]]:size-11" showCloseButton={!resolve.isPending} {...(step === "review" ? { "aria-describedby": undefined } : {})} onCloseAutoFocus={(event) => { event.preventDefault(); if (actionButtonRef.current?.isConnected) actionButtonRef.current.focus(); else searchRef.current?.focus(); }} onEscapeKeyDown={(event) => { if (resolve.isPending) event.preventDefault(); }} onInteractOutside={(event) => { if (resolve.isPending) event.preventDefault(); }}>
                    <DialogHeader className="gap-3"><DialogTitle className="text-xl font-semibold tracking-tight pr-10 leading-snug">{step === "review" ? `Report #${selected?.id}` : step === "take_down" ? "Take down this listing?" : "Dismiss this report?"}</DialogTitle>{step !== "review" && <DialogDescription className="text-base leading-6">{step === "take_down" ? "Removes the listing from the marketplace and sends your reason to the seller." : "Closes only the report."}</DialogDescription>}</DialogHeader>
                    {selected && <>
                        <div className="min-w-0"><div className="mb-3"><ReportStatusBadge status={selected.status} /></div><h2 className="[overflow-wrap:anywhere] text-xl font-semibold leading-7 tracking-tight">{listingTitle(selected)}</h2>{canViewListing ? <Link to={`/admin/assets/${selected.asset.id}/review?from=all`} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-sm text-base font-medium text-brand-link hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">View listing<ArrowUpRight className="size-3.5" aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></Link> : <p className="mt-2 text-base text-muted-foreground">{listingExists ? "Listing taken down" : "This listing is no longer available."}</p>}</div>
                        {step === "review" ? <>
                            <dl className="grid grid-cols-2 gap-4 border-t border-border pt-5 text-base"><div className="min-w-0"><dt className="text-base text-muted-foreground">Reported by</dt><dd className="mt-2 [overflow-wrap:anywhere] font-medium">{reporterName(selected)}</dd></div><div><dt className="text-base text-muted-foreground">Reported</dt><dd className="mt-2 font-medium"><time dateTime={selected.createdAt}>{dateLabel(selected.createdAt)}</time></dd></div></dl>
                            <section aria-label="Report reason" className="min-w-0 rounded-lg bg-secondary/60 p-4"><h3 className="text-base font-semibold">Report reason</h3><p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere] text-base leading-6">{selected.reason}</p></section>
                        </> : step === "take_down" && <fieldset disabled={resolve.isPending} className="min-w-0 space-y-2"><legend className="mb-2 text-base font-medium">Takedown reason</legend><ReasonPicker key={selected.id} presets={ASSET_TAKEDOWN_REASONS} onChange={setReason} placeholder="Choose a reason" /></fieldset>}
                        {resolve.error && <p role="alert" className="text-base text-red-700">{getErrorMessage(resolve.error, "Unable to resolve this report. Please try again.")}</p>}
                        <DialogFooter className="m-0 gap-3 rounded-none border-0 bg-transparent p-0 flex-wrap">
                            {step === "review" ? selected.status === "PENDING" ? <><Button variant="outline" className="min-h-11 h-auto px-4 max-w-full whitespace-normal py-2 text-base leading-6 border-control" onClick={() => changeStep("dismiss")}>Dismiss report</Button><Button variant="destructive" className="min-h-11 h-auto px-4 max-w-full whitespace-normal py-2 text-base leading-6" disabled={!listingExists} onClick={() => changeStep("take_down")}>Take down listing</Button></> : <Button variant="outline" className="min-h-11 h-auto px-4 max-w-full whitespace-normal py-2 text-base leading-6 border-control" onClick={() => setSelected(null)}>Close</Button>
                                : <><Button variant="outline" className="min-h-11 h-auto px-4 max-w-full whitespace-normal py-2 text-base leading-6 border-control" disabled={resolve.isPending} onClick={() => changeStep("review")}>Back</Button><Button variant={step === "take_down" ? "destructive" : "default"} className="min-h-11 h-auto px-4 hover:opacity-90 max-w-full whitespace-normal py-2 text-base leading-6" disabled={resolve.isPending || (step === "take_down" && (!reason.trim() || !listingExists))} onClick={confirmResolution}>{resolve.isPending && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}{resolve.isPending ? (step === "take_down" ? "Taking down…" : "Dismissing…") : step === "take_down" ? "Take down listing" : "Dismiss report"}</Button></>}
                        </DialogFooter>
                    </>}
                </DialogContent>
            </Dialog>
        </main>
    );
}
