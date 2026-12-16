import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Check, Loader2, Search, Store } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "../components/ui/avatar";
import { PageControls } from "../components/ui/Pagination";
import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import ReasonPicker from "../components/ReasonPicker";
import { SELLER_REVOKE_REASONS } from "../lib/adminReasons";
import { getErrorMessage } from "../lib/errors";
import { useListApplications, useRevokeSeller, useReinstateSeller } from "../hooks/useSellerApplication";
import type { SellerApplicationWithUser } from "../types/sellerApplication";

type SellerFilter = "ALL" | "APPROVED" | "REVOKED";
const PAGE_SIZE = 10;

function SellerStatus({ active }: { active: boolean }) {
    return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold ${active ? "bg-emerald-50 text-emerald-800" : "bg-secondary text-secondary-foreground"}`}>
        <span aria-hidden="true" className={`size-1.5 rounded-full ${active ? "bg-emerald-700" : "bg-muted-foreground"}`} />
        {active ? "Active" : "Removed"}
    </span>;
}

export default function AdminSellersPage() {
    const active = useListApplications("APPROVED");
    const revoked = useListApplications("REVOKED");
    const revoke = useRevokeSeller();
    const reinstate = useReinstateSeller();
    const searchRef = useRef<HTMLInputElement>(null);
    const actionButtonRef = useRef<HTMLButtonElement | null>(null);
    const [filter, setFilter] = useState<SellerFilter>("ALL");
    const [search, setSearch] = useState("");
    const [sort, setSort] = useState("newest");
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState<SellerApplicationWithUser | null>(null);
    const [revokeNote, setRevokeNote] = useState("");
    const [notice, setNotice] = useState("");
    const selectedStatus = filter === "APPROVED" ? active : filter === "REVOKED" ? revoked : null;
    const loading = selectedStatus ? selectedStatus.isLoading : active.isLoading || revoked.isLoading;
    const loadError = selectedStatus ? selectedStatus.isError : active.isError || revoked.isError;
    const listRefreshing = selectedStatus ? selectedStatus.isFetching : active.isFetching || revoked.isFetching;
    const busy = revoke.isPending || reinstate.isPending;
    const removing = selected?.status === "APPROVED";
    const actionError = removing ? revoke.error : reinstate.error;
    const sellers = [...(active.data ?? []), ...(revoked.data ?? [])];
    const query = search.trim().toLowerCase();
    const filtered = sellers.filter((seller) => (filter === "ALL" || seller.status === filter)
        && `${seller.storeName} ${seller.user.name ?? ""}`.toLowerCase().includes(query))
        .sort((a, b) => sort === "name" ? a.storeName.localeCompare(b.storeName) || a.id - b.id
            : Date.parse(b.reviewedAt ?? b.createdAt) - Date.parse(a.reviewedAt ?? a.createdAt) || b.id - a.id);
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const start = (currentPage - 1) * PAGE_SIZE;
    const visible = filtered.slice(start, start + PAGE_SIZE);
    const counts = {
        ALL: active.data && revoked.data ? sellers.length : undefined,
        APPROVED: active.data?.length,
        REVOKED: revoked.data?.length,
    };

    function retrySellers() {
        if (selectedStatus) {
            void selectedStatus.refetch();
        } else {
            void active.refetch();
            void revoked.refetch();
        }
    }

    function openDialog(seller: SellerApplicationWithUser) {
        revoke.reset();
        reinstate.reset();
        setRevokeNote("");
        setNotice("");
        setSelected(seller);
    }

    function confirmChange() {
        if (!selected || busy || (removing && !revokeNote.trim())) return;
        const onSuccess = () => {
            setNotice(`${selected.storeName}: seller access ${removing ? "removed" : "restored"}.`);
            setSelected(null);
            setRevokeNote("");
        };
        if (removing) revoke.mutate({ userId: selected.userId, adminNote: revokeNote.trim() }, { onSuccess });
        else reinstate.mutate(selected.userId, { onSuccess });
    }

    return (
        <main className="admin-page">
            <header className="catalog-hero">
                <div className="catalog-content admin-heading">
                    <div className="min-w-0">
                        <Link to="/dashboard" className="admin-back home-focus"><ArrowLeft size={17} aria-hidden="true" />Back to dashboard</Link>
                        <h1>Sellers</h1>
                    </div>
                    <div className="flex w-full min-w-0 flex-col gap-3 sm:flex-row sm:items-center lg:w-auto lg:max-w-2xl lg:flex-1">
                        <div className="admin-search glass-surface min-w-0 flex-1">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                            <Input ref={searchRef} type="search" aria-label="Search sellers" placeholder="Search sellers…" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} className="focus-visible:ring-0" />
                        </div>
                        <Button asChild className="h-auto min-h-12 max-w-full rounded-full px-5 py-2 text-base font-semibold whitespace-normal hover:bg-primary-hover"><Link to="/admin/applications">Review applications<ArrowUpRight className="size-4" aria-hidden="true" /></Link></Button>
                    </div>
                </div>
            </header>
            <div className="catalog-content space-y-5 py-6 sm:space-y-6 sm:py-8">
                <div role="status" aria-live="polite" className={notice ? "flex items-center gap-2 rounded-lg bg-accent px-4 py-3 text-base text-primary-hover" : "sr-only"}>
                    {notice && <><Check className="size-4 shrink-0" aria-hidden="true" /><p className="min-w-0 [overflow-wrap:anywhere]">{notice}</p></>}
                </div>
                <Tabs value={filter} onValueChange={(value) => { setFilter(value as SellerFilter); setPage(1); }} className="gap-0 admin-panel">
                    <div className="admin-toolbar">
                        <TabsList aria-label="Seller status" className="gap-1">
                            {([{ value: "ALL", label: "All" }, { value: "APPROVED", label: "Active" }, { value: "REVOKED", label: "Removed" }] as const).map(({ value, label }) => <TabsTrigger key={value} value={value} className="h-auto text-base whitespace-normal">
                                {label}<span className="tabular-nums">{counts[value]?.toLocaleString() ?? "—"}</span>
                            </TabsTrigger>)}
                        </TabsList>
                        <div className="flex min-w-0 flex-col gap-3 max-sm:w-full sm:flex-row">

                            <Select value={sort} onValueChange={(value) => { setSort(value); setPage(1); }}>
                                <SelectTrigger aria-label="Sort sellers" className="h-auto min-h-11 w-full bg-background/60 sm:w-48 data-[size=default]:h-auto text-base min-w-0 border-control whitespace-normal text-left [overflow-wrap:anywhere] [&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]]:line-clamp-none"><SelectValue /></SelectTrigger>
                                <SelectContent className="max-w-[calc(100vw-2rem)] [&_[data-slot=select-item]]:min-h-11 [&_[data-slot=select-item]]:[overflow-wrap:anywhere] [&_[data-slot=select-item]]:text-base"><SelectItem value="newest">Newest first</SelectItem><SelectItem value="name">Store name A–Z</SelectItem></SelectContent>
                            </Select>
                        </div>
                    </div>
                    <TabsContent value={filter} className="@container m-0" aria-busy={loading}>
                        {loading ? <div role="status" className="flex min-h-64 items-center justify-center gap-2 text-base text-muted-foreground"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Loading sellers…</div>
                            : loadError ? <div role="alert" className="flex min-h-64 flex-col items-center justify-center gap-4 px-6 text-center"><p className="text-base">Unable to load sellers.</p><Button variant="outline" className="min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" disabled={listRefreshing} onClick={retrySellers}>Try again</Button></div>
                            : visible.length === 0 ? <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center"><Store className="mb-4 size-8 text-ring" strokeWidth={1.5} aria-hidden="true" /><h2 className="text-xl font-medium">{query ? "No sellers found" : filter === "APPROVED" ? "No active sellers" : filter === "REVOKED" ? "No removed sellers" : "No sellers yet"}</h2>{query && <Button variant="outline" className="mt-4 min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" onClick={() => { setSearch(""); setPage(1); }}>Clear search</Button>}</div>
                            : <table className="admin-records w-full table-fixed text-left text-base">
                                <caption className="sr-only">Sellers and their marketplace access</caption>
                                <thead className="border-b border-border bg-muted/45 text-base text-muted-foreground"><tr>
                                    <th scope="col" className="px-4 py-3 font-medium sm:px-6">Seller</th>
                                    <th scope="col" className="hidden w-32 px-4 py-3 font-medium @min-[36rem]:table-cell">Status</th>
                                    <th scope="col" className="hidden w-40 px-4 py-3 font-medium @min-[43rem]:table-cell">Approved</th>
                                    <th scope="col" className="w-36 px-3 py-3 text-right font-medium @min-[36rem]:w-44 sm:px-6">Access</th>
                                </tr></thead>
                                <tbody className="divide-y divide-border">
                                    {visible.map((seller) => <tr key={seller.id} className="transition-colors hover:bg-muted/25 focus-within:bg-muted/25 motion-reduce:transition-none">
                                        <th scope="row" className="px-4 py-5 font-normal sm:px-6">
                                            <div className="flex min-w-0 items-center gap-3">
                                                <Avatar className="hidden size-10 @min-[36rem]:flex" aria-hidden="true">
                                                    {seller.user.avatarUrl && <AvatarImage src={seller.user.avatarUrl} alt="" />}
                                                    <AvatarFallback className="bg-secondary text-sm font-semibold text-secondary-foreground">{(seller.user.name || seller.storeName).trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase()}</AvatarFallback>
                                                </Avatar>
                                                <div className="min-w-0"><Link to={`/admin/applications/${seller.id}`} className="inline-flex min-h-11 items-center rounded-sm py-1 font-semibold leading-5 [overflow-wrap:anywhere] tracking-tight hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">{seller.storeName}</Link><p className="mt-1 [overflow-wrap:anywhere] text-base text-muted-foreground">{seller.user.name || "Unnamed seller"}</p><div className="mt-2 @min-[36rem]:hidden"><SellerStatus active={seller.status === "APPROVED"} /></div></div>
                                            </div>
                                        </th>
                                        <td className="hidden px-4 py-5 @min-[36rem]:table-cell"><SellerStatus active={seller.status === "APPROVED"} /></td>
                                        <td className="hidden px-4 py-5 text-base text-muted-foreground @min-[43rem]:table-cell">{seller.reviewedAt ? <time dateTime={seller.reviewedAt}>{new Date(seller.reviewedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</time> : "—"}</td>
                                        <td className="px-3 py-5 text-right sm:px-6"><Button variant="outline" className="h-auto min-h-11 w-full bg-card px-2 py-2 text-base whitespace-normal motion-reduce:transition-none max-w-full leading-6 border-control" aria-label={`${seller.status === "APPROVED" ? "Remove" : "Restore"} access for ${seller.storeName}`} disabled={busy || listRefreshing} onClick={(event) => { actionButtonRef.current = event.currentTarget; openDialog(seller); }}>{seller.status === "APPROVED" ? "Remove access" : "Restore access"}</Button></td>
                                    </tr>)}
                                </tbody>
                            </table>}
                        {!loading && !loadError && <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-4 sm:px-6">
                            <p role="status" className="text-base text-muted-foreground">{filtered.length ? `${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)} of ${filtered.length.toLocaleString()}` : "0"} {filtered.length === 1 ? "seller" : "sellers"}</p>
                            <PageControls label="Seller pages" page={currentPage} totalPages={totalPages} setPage={setPage} scrollTarget=".admin-panel" />
                        </footer>}
                    </TabsContent>
                </Tabs>
            </div>
            <Dialog open={selected !== null} onOpenChange={(open) => { if (!open && !busy) setSelected(null); }}>
                <DialogContent className="admin-dialog max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto p-6 sm:max-w-md text-base [&>[data-slot=dialog-close]]:size-11" showCloseButton={!busy} onCloseAutoFocus={(event) => { event.preventDefault(); if (actionButtonRef.current?.isConnected) actionButtonRef.current.focus(); else searchRef.current?.focus(); }} onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }} onInteractOutside={(event) => { if (busy) event.preventDefault(); }}>
                    <DialogHeader className="gap-3">
                        <DialogTitle className="text-xl font-bold tracking-tight sm:text-2xl pr-10 leading-snug">{removing ? "Remove seller access?" : "Restore seller access?"}</DialogTitle>
                        <DialogDescription className="[overflow-wrap:anywhere] leading-6 text-base"><span className="font-medium text-foreground">{selected?.storeName}</span>{removing ? " will lose seller access. Their live listings will be hidden." : " can sell again. Listings hidden when access was removed will be restored."}</DialogDescription>
                    </DialogHeader>
                    {removing ? <fieldset disabled={busy} className="min-w-0 space-y-2"><legend className="mb-2 text-base font-medium">Reason (sent to seller)</legend><ReasonPicker key={selected?.id} presets={SELLER_REVOKE_REASONS} onChange={setRevokeNote} placeholder="Choose a reason" /></fieldset>
                        : selected?.adminNote && <div className="rounded-lg bg-secondary/60 p-3"><p className="text-base font-medium text-muted-foreground">Removal reason</p><p className="mt-1 [overflow-wrap:anywhere] text-base leading-6">{selected.adminNote}</p></div>}
                    {actionError && <p role="alert" className="text-base text-red-700">{getErrorMessage(actionError, "Unable to update seller access. Please try again.")}</p>}
                    <DialogFooter className="m-0 gap-3 rounded-none border-0 bg-transparent p-0 flex-wrap"><Button variant="outline" className="min-h-11 h-auto px-4 max-w-full whitespace-normal py-2 text-base leading-6 border-control" disabled={busy} onClick={() => setSelected(null)}>Cancel</Button><Button variant={removing ? "destructive" : "default"} className="min-h-11 h-auto px-4 hover:opacity-90 max-w-full whitespace-normal py-2 text-base leading-6" disabled={busy || (removing && !revokeNote.trim())} onClick={confirmChange}>{busy && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}{busy ? (removing ? "Removing…" : "Restoring…") : removing ? "Remove access" : "Restore access"}</Button></DialogFooter>
                </DialogContent>
            </Dialog>
        </main>
    );
}
