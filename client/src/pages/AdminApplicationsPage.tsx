import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Check, ChevronLeft, ChevronRight, ClipboardCheck, Loader2, Search } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "../components/ui/avatar";
import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import ReasonPicker from "../components/ReasonPicker";
import { APPLICATION_REJECT_REASONS } from "../lib/adminReasons";
import { getErrorMessage } from "../lib/errors";
import { useListApplications, useApproveApplication, useRejectApplication } from "../hooks/useSellerApplication";
import type { SellerApplicationStatus, SellerApplicationWithUser } from "../types/sellerApplication";

type ApplicationFilter = "PENDING" | "REVIEWED" | "ALL";
type ReviewStep = "review" | "approve" | "reject";
const PAGE_SIZE = 10;
const STATUS_LABELS: Record<SellerApplicationStatus, string> = { PENDING: "Pending", APPROVED: "Approved", REJECTED: "Rejected", REVOKED: "Removed" };
const STATUS_STYLES: Record<SellerApplicationStatus, string> = {
    PENDING: "bg-secondary text-secondary-foreground", APPROVED: "bg-accent text-primary-hover", REJECTED: "bg-red-50 text-red-700", REVOKED: "bg-secondary text-secondary-foreground",
};
const dateLabel = (date: string) => new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function portfolioUrl(value: string | null): string | null {
    if (!value) return null;
    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
    } catch { return null; }
}

function ApplicationStatus({ status }: { status: SellerApplicationStatus }) {
    return <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-base font-medium ${STATUS_STYLES[status]}`}><span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />{STATUS_LABELS[status]}</span>;
}

export default function AdminApplicationsPage() {
    const applications = useListApplications();
    const approve = useApproveApplication();
    const reject = useRejectApplication();
    const searchRef = useRef<HTMLInputElement>(null);
    const actionButtonRef = useRef<HTMLButtonElement | null>(null);
    const [filter, setFilter] = useState<ApplicationFilter>("PENDING");
    const [search, setSearch] = useState("");
    const [sort, setSort] = useState("newest");
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState<SellerApplicationWithUser | null>(null);
    const [step, setStep] = useState<ReviewStep>("review");
    const [reason, setReason] = useState("");
    const [notice, setNotice] = useState("");
    const busy = approve.isPending || reject.isPending;
    const actionError = step === "approve" ? approve.error : step === "reject" ? reject.error : null;
    const pendingCount = applications.data?.filter((item) => item.status === "PENDING").length;
    const counts = { PENDING: pendingCount, REVIEWED: applications.data ? applications.data.length - (pendingCount ?? 0) : undefined, ALL: applications.data?.length };
    const query = search.trim().toLowerCase();
    const filtered = (applications.data ?? []).filter((item) => (filter === "ALL" || (filter === "REVIEWED" ? item.status !== "PENDING" : item.status === "PENDING"))
        && `${item.id} ${item.storeName} ${item.user.name ?? ""} ${item.fullName ?? ""} ${item.reason}`.toLowerCase().includes(query))
        .sort((a, b) => sort === "name" ? a.storeName.localeCompare(b.storeName) || a.id - b.id
            : (Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id - b.id) * (sort === "oldest" ? 1 : -1));
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const start = (currentPage - 1) * PAGE_SIZE;
    const visible = filtered.slice(start, start + PAGE_SIZE);
    const portfolio = portfolioUrl(selected?.portfolioLink ?? null);

    function openApplication(application: SellerApplicationWithUser, button: HTMLButtonElement) {
        actionButtonRef.current = button;
        approve.reset(); reject.reset();
        setReason(""); setStep("review"); setNotice(""); setSelected(application);
    }

    function changeStep(next: ReviewStep) {
        approve.reset(); reject.reset();
        if (next === "reject") setReason("");
        setStep(next);
    }

    function confirmReview() {
        if (!selected || selected.status !== "PENDING" || busy || step === "review" || (step === "reject" && !reason.trim())) return;
        const onSuccess = () => {
            setNotice(`Application #${selected.id} ${step === "approve" ? "approved" : "rejected"}.`);
            setSelected(null); setReason("");
        };
        if (step === "approve") approve.mutate(selected.id, { onSuccess });
        else reject.mutate({ id: selected.id, adminNote: reason.trim() }, { onSuccess });
    }

    return (
        <main className="min-h-[calc(100dvh-73px)] bg-background py-5 text-foreground sm:py-9 text-base">
            <div className="home-content space-y-5 sm:space-y-6">
                <Link to="/dashboard" className="inline-flex min-h-11 items-center gap-2 rounded-sm font-medium text-brand-link transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring motion-reduce:transition-none"><ArrowLeft className="size-3.5" aria-hidden="true" />Back to dashboard</Link>
                <header className="flex flex-wrap items-center justify-between gap-4 pb-2"><h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Seller applications</h1><Button asChild variant="outline" className="min-h-11 h-auto gap-2 bg-card px-4 motion-reduce:transition-none max-w-full whitespace-normal py-2 text-base leading-6 border-control"><Link to="/admin/sellers">Manage sellers<ArrowUpRight className="size-4" aria-hidden="true" /></Link></Button></header>
                <div role="status" aria-live="polite" className={notice ? "flex items-center gap-2 rounded-lg bg-accent px-4 py-3 text-base text-primary-hover" : "sr-only"}>{notice && <><Check className="size-4 shrink-0" aria-hidden="true" /><p className="min-w-0 [overflow-wrap:anywhere]">{notice}</p></>}</div>
                <Tabs value={filter} onValueChange={(value) => { setFilter(value as ApplicationFilter); setPage(1); }} className="gap-0 overflow-hidden rounded-xl border border-border bg-card">
                    <div className="@container flex flex-col gap-4 border-b border-border px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
                        <TabsList aria-label="Application status" className="group-data-horizontal/tabs:h-auto grid w-full min-w-0 grid-cols-3 gap-1 bg-muted/75 p-1 @min-[36rem]:flex @min-[36rem]:w-fit">{([{ value: "PENDING", label: "Pending" }, { value: "REVIEWED", label: "Reviewed" }, { value: "ALL", label: "All" }] as const).map(({ value, label }) => <TabsTrigger key={value} value={value} className="h-auto min-h-11 min-w-0 flex-col gap-1 px-1 py-2 text-center text-base leading-6 whitespace-normal text-muted-foreground data-active:bg-card data-active:text-brand-link motion-reduce:transition-none [overflow-wrap:anywhere] @min-[36rem]:flex-none @min-[36rem]:flex-row @min-[36rem]:gap-2 @min-[36rem]:px-3 @min-[36rem]:whitespace-nowrap">{label}<span className="rounded-md bg-secondary px-1.5 py-0.5 text-base tabular-nums text-secondary-foreground">{counts[value]?.toLocaleString() ?? "—"}</span></TabsTrigger>)}</TabsList>
                        <div className="flex min-w-0 flex-col gap-3 sm:flex-row"><div className="relative min-w-0 sm:w-64"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /><Input ref={searchRef} type="search" aria-label="Search applications" placeholder="Search applications…" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} className="h-11 bg-background/60 pl-9 border-control md:text-base" /></div><Select value={sort} onValueChange={(value) => { setSort(value); setPage(1); }}><SelectTrigger aria-label="Sort applications" className="h-auto min-h-11 w-full bg-background/60 sm:w-40 data-[size=default]:h-auto text-base min-w-0 border-control whitespace-normal text-left [overflow-wrap:anywhere] [&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]]:line-clamp-none"><SelectValue /></SelectTrigger><SelectContent className="max-w-[calc(100vw-2rem)] [&_[data-slot=select-item]]:min-h-11 [&_[data-slot=select-item]]:[overflow-wrap:anywhere] [&_[data-slot=select-item]]:text-base"><SelectItem value="newest">Newest first</SelectItem><SelectItem value="oldest">Oldest first</SelectItem><SelectItem value="name">Store name A–Z</SelectItem></SelectContent></Select></div>
                    </div>
                    <TabsContent value={filter} className="@container m-0" aria-busy={applications.isLoading}>
                        {applications.isLoading ? <div role="status" className="flex min-h-64 items-center justify-center gap-2 text-base text-muted-foreground"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Loading applications…</div>
                            : applications.error || !applications.data ? <div role="alert" className="flex min-h-64 flex-col items-center justify-center gap-4 px-6 text-center"><p className="text-base">Unable to load applications.</p><Button variant="outline" className="min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" disabled={applications.isFetching} onClick={() => void applications.refetch()}>Try again</Button></div>
                            : visible.length === 0 ? <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center"><ClipboardCheck className="mb-4 size-8 text-ring" strokeWidth={1.5} aria-hidden="true" /><h2 className="text-xl font-medium">{query ? "No applications found" : filter === "PENDING" ? "No pending applications" : filter === "REVIEWED" ? "No reviewed applications" : "No applications yet"}</h2>{query && <Button variant="outline" className="mt-4 min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" onClick={() => { setSearch(""); setPage(1); }}>Clear search</Button>}</div>
                            : <table className="w-full table-fixed text-left text-base"><caption className="sr-only">Seller applications and their status</caption><thead className="border-b border-border bg-muted/45 text-base text-muted-foreground"><tr><th scope="col" className="px-4 py-3 font-medium sm:px-6">Store &amp; applicant</th><th scope="col" className="hidden w-[30%] px-4 py-3 font-medium @min-[57rem]:table-cell">Application</th><th scope="col" className="hidden w-28 px-4 py-3 font-medium @min-[36rem]:table-cell">Status</th><th scope="col" className="hidden w-36 px-4 py-3 font-medium @min-[43rem]:table-cell">Submitted</th><th scope="col" className="w-[min(31%,7rem)] px-4 py-3 text-right font-medium @min-[36rem]:w-28 sm:px-6"><span className="sr-only">Actions</span></th></tr></thead>
                                <tbody className="divide-y divide-border">{visible.map((item) => <tr key={item.id} className="transition-colors hover:bg-muted/25 focus-within:bg-muted/25 motion-reduce:transition-none"><th scope="row" className="px-4 py-5 font-normal sm:px-6"><div className="flex min-w-0 items-center gap-3"><Avatar className="hidden size-10 @min-[36rem]:flex" aria-hidden="true">{item.user.avatarUrl && <AvatarImage src={item.user.avatarUrl} alt="" />}<AvatarFallback className="bg-secondary text-sm font-semibold text-secondary-foreground">{(item.user.name || item.storeName).trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase()}</AvatarFallback></Avatar><div className="min-w-0"><p className="[overflow-wrap:anywhere] font-semibold leading-5 tracking-tight">{item.storeName}</p><p className="mt-1.5 [overflow-wrap:anywhere] text-base text-muted-foreground">{item.user.name || "Unnamed applicant"}</p><p className="mt-2 text-base text-muted-foreground @min-[43rem]:hidden"><time dateTime={item.createdAt}>{dateLabel(item.createdAt)}</time></p><div className="mt-2 @min-[36rem]:hidden"><ApplicationStatus status={item.status} /></div></div></div></th><td className="hidden px-4 py-5 @min-[57rem]:table-cell"><p className="line-clamp-2 [overflow-wrap:anywhere] text-base leading-5 text-muted-foreground">{item.reason}</p></td><td className="hidden px-4 py-5 @min-[36rem]:table-cell"><ApplicationStatus status={item.status} /></td><td className="hidden px-4 py-5 text-base text-muted-foreground @min-[43rem]:table-cell"><time dateTime={item.createdAt}>{dateLabel(item.createdAt)}</time></td><td className="px-4 py-5 text-right sm:px-6"><Button variant="outline" className="min-h-11 h-auto bg-card px-3 text-base motion-reduce:transition-none max-w-full whitespace-normal py-2 leading-6 border-control" aria-haspopup="dialog" aria-label={`${item.status === "PENDING" ? "Review" : "View"} application ${item.id}`} disabled={busy || applications.isFetching} onClick={(event) => openApplication(item, event.currentTarget)}>{item.status === "PENDING" ? "Review" : "View"}</Button></td></tr>)}</tbody>
                            </table>}
                        {!applications.isLoading && !applications.error && applications.data && <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-4 sm:px-6"><p role="status" className="text-base text-muted-foreground">{filtered.length ? `${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)} of ${filtered.length.toLocaleString()}` : "0"} {filtered.length === 1 ? "application" : "applications"}</p>{totalPages > 1 && <nav aria-label="Application pages" className="flex items-center gap-2"><span className="mr-2 text-base text-muted-foreground">Page {currentPage} of {totalPages}</span><Button variant="outline" size="icon" className="size-11 border-control" aria-label="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft aria-hidden="true" /></Button><Button variant="outline" size="icon" className="size-11 border-control" aria-label="Next page" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}><ChevronRight aria-hidden="true" /></Button></nav>}</footer>}
                    </TabsContent>
                </Tabs>
            </div>
            <Dialog open={selected !== null} onOpenChange={(open) => { if (!open && !busy) setSelected(null); }}>
                <DialogContent className="max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto p-6 sm:max-w-xl text-base [&>[data-slot=dialog-close]]:size-11" showCloseButton={!busy} {...(step === "review" ? { "aria-describedby": undefined } : {})} onCloseAutoFocus={(event) => { event.preventDefault(); if (actionButtonRef.current?.isConnected) actionButtonRef.current.focus(); else searchRef.current?.focus(); }} onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }} onInteractOutside={(event) => { if (busy) event.preventDefault(); }}>
                    <DialogHeader className="gap-3"><DialogTitle className="text-xl font-semibold tracking-tight pr-10 leading-snug">{step === "review" ? `Application #${selected?.id}` : step === "approve" ? "Approve this application?" : "Reject this application?"}</DialogTitle>{step !== "review" && <DialogDescription className="text-base leading-6">{step === "approve" ? "This gives the applicant seller access." : "The applicant will receive your reason."}</DialogDescription>}</DialogHeader>
                    {selected && <><div className="min-w-0"><div className="mb-3"><ApplicationStatus status={selected.status} /></div><h2 className="[overflow-wrap:anywhere] text-xl font-semibold leading-7 tracking-tight">{selected.storeName}</h2><p className="mt-1 [overflow-wrap:anywhere] text-base text-muted-foreground">{selected.user.name || "Unnamed applicant"}</p>{step === "review" && <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1"><Link to={`/admin/applications/${selected.id}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-base font-medium text-brand-link hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">View details &amp; ID<ArrowUpRight className="size-3.5" aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></Link>{portfolio && <a href={portfolio} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-base font-medium text-brand-link hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">Portfolio<ArrowUpRight className="size-3.5" aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>}</div>}</div>
                        {step === "review" ? <><dl className="grid grid-cols-2 gap-4 border-t border-border pt-5 text-base"><div><dt className="text-base text-muted-foreground">Submitted</dt><dd className="mt-2 font-medium"><time dateTime={selected.createdAt}>{dateLabel(selected.createdAt)}</time></dd></div><div><dt className="text-base text-muted-foreground">ID document</dt><dd className="mt-2 font-medium">{selected.idDocumentKey ? "Uploaded" : "Not uploaded"}</dd></div></dl><section aria-label="Application details" className="min-w-0 rounded-lg bg-secondary/60 p-4"><h3 className="text-base font-medium text-muted-foreground">Application</h3><p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere] text-base leading-6">{selected.reason}</p></section>{selected.adminNote && <section aria-label="Review reason" className="min-w-0 border-t border-border pt-5"><h3 className="text-base font-medium text-muted-foreground">{selected.status === "REVOKED" ? "Removal reason" : "Review reason"}</h3><p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere] text-base leading-6">{selected.adminNote}</p></section>}</>
                            : step === "reject" && <fieldset disabled={busy} className="min-w-0 space-y-2"><legend className="mb-2 text-base font-medium">Rejection reason</legend><ReasonPicker key={selected.id} presets={APPLICATION_REJECT_REASONS} onChange={setReason} placeholder="Choose a reason" /></fieldset>}
                        {actionError && <p role="alert" className="text-base text-red-700">{getErrorMessage(actionError, "Unable to update this application. Please try again.")}</p>}
                        <DialogFooter className="m-0 gap-3 rounded-none border-0 bg-transparent p-0 flex-wrap">{step === "review" ? selected.status === "PENDING" ? <><Button variant="outline" className="min-h-11 h-auto px-4 max-w-full whitespace-normal py-2 text-base leading-6 border-control" onClick={() => changeStep("reject")}>Reject</Button><Button className="min-h-11 h-auto px-4 hover:bg-primary/90 max-w-full whitespace-normal py-2 text-base leading-6" onClick={() => changeStep("approve")}>Approve</Button></> : <Button variant="outline" className="min-h-11 h-auto px-4 max-w-full whitespace-normal py-2 text-base leading-6 border-control" onClick={() => setSelected(null)}>Close</Button> : <><Button variant="outline" className="min-h-11 h-auto px-4 max-w-full whitespace-normal py-2 text-base leading-6 border-control" disabled={busy} onClick={() => changeStep("review")}>Back</Button><Button variant={step === "reject" ? "destructive" : "default"} className="min-h-11 h-auto px-4 hover:opacity-90 max-w-full whitespace-normal py-2 text-base leading-6" disabled={busy || (step === "reject" && !reason.trim())} onClick={confirmReview}>{busy && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}{busy ? (step === "approve" ? "Approving…" : "Rejecting…") : step === "approve" ? "Approve application" : "Reject application"}</Button></>}</DialogFooter>
                    </>}
                </DialogContent>
            </Dialog>
        </main>
    );
}
