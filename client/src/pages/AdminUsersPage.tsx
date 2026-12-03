import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Check, ChevronLeft, ChevronRight, Loader2, Search, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "../components/ui/avatar";
import { AccountStatusBadge } from "../components/admin/AccountStatusBadge";
import { AccountSuspensionDialog } from "../components/admin/AccountSuspensionDialog";
import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { useUsers, useDeleteUser } from "../hooks/useUsers";
import { useAuth } from "../hooks/useAuth";
import { ACCOUNT_STATUS_LABELS } from "../lib/accountStatus";
import { getErrorMessage } from "../lib/errors";
import ReasonPicker from "../components/ReasonPicker";
import { USER_DELETE_REASONS } from "../lib/adminReasons";
import type { AdminUser } from "../types/user";

const PAGE_SIZE = 10;
const ROLE_LABELS: Record<string, string> = { ADMIN: "Admin", SELLER: "Seller", BUYER: "Buyer" };
const FILTER_CLASS = "h-auto min-h-11 w-full min-w-0 border-control bg-background/60 text-left text-base whitespace-normal [overflow-wrap:anywhere] data-[size=default]:h-auto [&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]]:line-clamp-none";
const ROW_ACTION_CLASS = "h-auto min-h-11 w-full border-control bg-card px-1.5 py-2 [overflow-wrap:anywhere] text-base leading-6 whitespace-normal motion-reduce:transition-none";
const defaultFilters = { search: "", role: "ALL", status: "ALL", sort: "newest", page: 1 };
const userName = (user: AdminUser) => user.name.trim() || "Unnamed user";
const dateLabel = (date: string) => new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export default function AdminUsersPage() {
    const { user } = useAuth();
    const authId = user ? Number(user.sub) : null;
    const currentUserId = authId !== null && Number.isSafeInteger(authId) ? authId : null;
    const users = useUsers();
    const remove = useDeleteUser();
    const searchRef = useRef<HTMLInputElement>(null);
    const actionButtonRef = useRef<HTMLButtonElement | null>(null);
    const { pathname, state } = useLocation();
    const navigate = useNavigate();
    const filters: typeof defaultFilters = { ...defaultFilters, ...state?.filters };
    const { search, role, status, sort, page } = filters;
    const [selected, setSelected] = useState<AdminUser | null>(null);
    const [moderationTarget, setModerationTarget] = useState<AdminUser | null>(null);
    const [deleteReason, setDeleteReason] = useState("");
    const [notice, setNotice] = useState("");
    const [deletedIds, setDeletedIds] = useState<number[]>([]);
    // Auth removes the account asynchronously after main-api deletes its profile.
    const allUsers = users.data?.filter((item) => !deletedIds.includes(item.userId));
    const query = search.trim().toLowerCase();
    const hasFilters = role !== "ALL" || status !== "ALL";
    const hasCriteria = Boolean(query) || hasFilters;
    const filtered = (allUsers ?? []).filter((item) => (role === "ALL" || item.roles.includes(role))
        && (status === "ALL" || item.status === status)
        && `${item.name} ${item.email ?? ""} ${item.userId}`.toLowerCase().includes(query))
        .sort((a, b) => sort === "name" ? userName(a).localeCompare(userName(b)) || a.userId - b.userId
            : (Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.userId - b.userId) * (sort === "oldest" ? 1 : -1));
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const start = (currentPage - 1) * PAGE_SIZE;
    const visible = filtered.slice(start, start + PAGE_SIZE);
    const selectedAccount = selected && allUsers?.find((item) => item.userId === selected.userId);
    const canDelete = currentUserId !== null && selectedAccount?.hasProfile
        && selectedAccount.userId !== currentUserId && !selectedAccount.roles.includes("ADMIN");

    function updateList(next: Partial<typeof defaultFilters>) {
        navigate(pathname, { replace: true, preventScrollReset: true, state: { filters: { ...filters, page: 1, ...next } } });
    }

    function clearCriteria() {
        updateList({ ...defaultFilters, sort });
    }

    function openDelete(target: AdminUser, button: HTMLButtonElement) {
        if (currentUserId === null || target.userId === currentUserId || target.roles.includes("ADMIN") || !target.hasProfile || remove.isPending) return;
        actionButtonRef.current = button;
        remove.reset();
        setDeleteReason("");
        setNotice("");
        setSelected(target);
    }

    function confirmDelete() {
        if (!selected || !canDelete || remove.isPending || !deleteReason.trim()) return;
        remove.mutate({ userId: selected.userId, reason: deleteReason.trim() }, {
            onSuccess: () => {
                setDeletedIds((ids) => [...ids, selected.userId]);
                setNotice(`${userName(selected)}: account deleted.`);
                setSelected(null);
                setDeleteReason("");
            },
        });
    }

    return (
        <main className="min-h-[calc(100dvh-73px)] bg-background py-5 text-foreground sm:py-9 text-base">
            <div className="home-content space-y-5 sm:space-y-6">
                <Link to="/dashboard" className="inline-flex min-h-11 items-center gap-2 rounded-sm font-medium text-brand-link transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring motion-reduce:transition-none"><ArrowLeft className="size-3.5" aria-hidden="true" />Back to dashboard</Link>
                <header className="flex min-h-11 items-center pb-2"><h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Users</h1></header>
                <div role="status" aria-live="polite" className={notice ? "flex items-center gap-2 rounded-lg bg-accent px-4 py-3 text-base text-primary-hover" : "sr-only"}>{notice && <><Check className="size-4 shrink-0" aria-hidden="true" /><p className="min-w-0 [overflow-wrap:anywhere]">{notice}</p></>}</div>
                <section aria-labelledby="user-list-heading" aria-busy={users.isLoading} className="@container overflow-hidden rounded-xl border border-border bg-card">
                    <div className="flex flex-col gap-4 border-b border-border px-4 py-4 sm:px-6">
                        <h2 id="user-list-heading" className="sr-only">User list</h2>
                        <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]">
                            <div className="relative col-span-2 min-w-0 lg:col-span-1"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /><Input ref={searchRef} type="search" aria-label="Search users" placeholder="Search users…" value={search} onChange={(event) => updateList({ search: event.target.value })} className="h-11 bg-background/60 pl-9 border-control md:text-base" /></div>
                            <Select value={role} onValueChange={(value) => updateList({ role: value })}>
                                <SelectTrigger aria-label="Filter by role" className={FILTER_CLASS}><SelectValue /></SelectTrigger>
                                <SelectContent className="max-w-[calc(100vw-2rem)] [&_[data-slot=select-item]]:min-h-11 [&_[data-slot=select-item]]:[overflow-wrap:anywhere] [&_[data-slot=select-item]]:text-base">
                                    <SelectItem value="ALL">All roles</SelectItem>
                                    {Object.entries(ROLE_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                                </SelectContent>
                            </Select>
                            <Select value={status} onValueChange={(value) => updateList({ status: value })}>
                                <SelectTrigger aria-label="Filter by account status" className={FILTER_CLASS}><SelectValue /></SelectTrigger>
                                <SelectContent className="max-w-[calc(100vw-2rem)] [&_[data-slot=select-item]]:min-h-11 [&_[data-slot=select-item]]:[overflow-wrap:anywhere] [&_[data-slot=select-item]]:text-base">
                                    <SelectItem value="ALL">All statuses</SelectItem>
                                    {Object.entries(ACCOUNT_STATUS_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                                </SelectContent>
                            </Select>
                            <Select value={sort} onValueChange={(value) => updateList({ sort: value })}><SelectTrigger aria-label="Sort users" className={`${FILTER_CLASS} col-span-2 lg:col-span-1`}><SelectValue /></SelectTrigger><SelectContent className="max-w-[calc(100vw-2rem)] [&_[data-slot=select-item]]:min-h-11 [&_[data-slot=select-item]]:[overflow-wrap:anywhere] [&_[data-slot=select-item]]:text-base"><SelectItem value="newest">Newest first</SelectItem><SelectItem value="oldest">Oldest first</SelectItem><SelectItem value="name">Name A–Z</SelectItem></SelectContent></Select>
                        </div>
                    </div>
                    {users.isLoading ? <div role="status" className="flex min-h-64 items-center justify-center gap-2 text-base text-muted-foreground"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Loading users…</div>
                        : users.error || !users.data ? <div role="alert" className="flex min-h-64 flex-col items-center justify-center gap-4 px-6 text-center"><p className="text-base">Unable to load users.</p><Button variant="outline" className="min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" disabled={users.isFetching} onClick={() => void users.refetch()}>Try again</Button></div>
                        : visible.length === 0 ? <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center"><Users className="mb-4 size-8 text-ring" strokeWidth={1.5} aria-hidden="true" /><h3 className="text-xl font-medium">{hasCriteria ? "No users found" : "No users yet"}</h3>{hasCriteria && <Button variant="outline" className="mt-4 min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" onClick={clearCriteria}>{hasFilters ? (query ? "Clear search and filters" : "Clear filters") : "Clear search"}</Button>}</div>
                        : <table className="w-full table-fixed text-left text-base">
                            <caption className="sr-only">Registered users</caption>
                            <thead className="border-b border-border bg-muted/45 text-base text-muted-foreground"><tr>
                                <th scope="col" className="px-4 py-3 font-medium sm:px-6">User</th>
                                <th scope="col" className="hidden w-[30%] px-4 py-3 font-medium @min-[43rem]:table-cell">Email</th>
                                <th scope="col" className="hidden w-32 px-4 py-3 font-medium @min-[57rem]:table-cell">Role</th>
                                <th scope="col" className="hidden w-36 px-4 py-3 font-medium @min-[57rem]:table-cell">Account status</th>
                                <th scope="col" className="hidden w-32 px-4 py-3 font-medium @min-[36rem]:table-cell">Joined</th>
                                <th scope="col" className="w-[min(31%,7rem)] px-4 py-3 text-right font-medium @min-[36rem]:w-32 sm:px-6 @min-[69rem]:w-56"><span className="sr-only">Actions</span></th>
                            </tr></thead>
                            <tbody className="divide-y divide-border">{visible.map((item) => {
                                const roleLabel = item.roles.map((value) => ROLE_LABELS[value] ?? value).join(", ") || "No role";
                                const moderationAction = item.status === "SUSPENDED" ? "Unsuspend" : "Suspend";
                                return <tr key={item.userId} className="transition-colors hover:bg-muted/25 focus-within:bg-muted/25 motion-reduce:transition-none">
                                <th scope="row" className="px-4 py-5 font-normal sm:px-6"><div className="flex min-w-0 items-center gap-3"><Avatar className="hidden size-10 @min-[36rem]:flex" aria-hidden="true">{item.avatarUrl && <AvatarImage src={item.avatarUrl} alt="" />}<AvatarFallback className="bg-secondary text-sm font-semibold text-secondary-foreground">{userName(item).split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase()}</AvatarFallback></Avatar><div className="min-w-0"><div className="flex flex-wrap items-center gap-2">
                                    <Link to={`/admin/users/${item.userId}`} state={{ filters }} aria-label={`View details for ${userName(item)}, user ${item.userId}`} className="inline-flex min-h-11 min-w-0 max-w-full items-center gap-1.5 rounded-sm font-semibold leading-5 tracking-tight underline decoration-border underline-offset-4 transition-colors hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring motion-reduce:transition-none">
                                        <span className="min-w-0 [overflow-wrap:anywhere]">{userName(item)}</span><ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                                    </Link>
                                    {item.userId === currentUserId && <span className="rounded-md bg-accent px-2 py-0.5 text-base font-medium text-primary-hover">You</span>}</div><p className="mt-1.5 [overflow-wrap:anywhere] text-base text-muted-foreground @min-[43rem]:hidden">{item.email || "No email"}</p><div className="mt-1.5 flex flex-wrap items-center gap-2 text-base text-muted-foreground @min-[57rem]:hidden"><span className="[overflow-wrap:anywhere]">{roleLabel}</span><AccountStatusBadge status={item.status} /></div><p className="mt-1.5 text-base text-muted-foreground @min-[36rem]:hidden">Joined <time dateTime={item.createdAt}>{dateLabel(item.createdAt)}</time></p></div></div></th>
                                <td className="hidden [overflow-wrap:anywhere] px-4 py-5 text-base text-muted-foreground @min-[43rem]:table-cell">{item.email || "—"}</td>
                                <td className="hidden [overflow-wrap:anywhere] px-4 py-5 text-base text-muted-foreground @min-[57rem]:table-cell">{roleLabel}</td>
                                <td className="hidden px-4 py-5 @min-[57rem]:table-cell"><AccountStatusBadge status={item.status} /></td>
                                <td className="hidden px-4 py-5 text-base text-muted-foreground @min-[36rem]:table-cell"><time dateTime={item.createdAt}>{dateLabel(item.createdAt)}</time></td>
                                <td className="px-4 py-5 text-right sm:px-6">
                                    {item.userId === currentUserId ? <span className="text-muted-foreground" aria-label="Your account">—</span> : item.roles.includes("ADMIN") ? (
                                        <span className="text-base text-muted-foreground">Protected account</span>
                                    ) : (
                                        <div className="grid grid-cols-1 gap-2 @min-[69rem]:grid-cols-2">
                                            <Button variant="outline" className={ROW_ACTION_CLASS} disabled={remove.isPending || currentUserId === null}
                                                aria-label={`${moderationAction} user ${item.userId}: ${userName(item)}`}
                                                onClick={(event) => {
                                                    actionButtonRef.current = event.currentTarget;
                                                    setNotice("");
                                                    setModerationTarget(item);
                                                }}>{moderationAction}</Button>
                                            <Button variant="outline" className={`${ROW_ACTION_CLASS} hover:border-red-200 hover:bg-red-50 hover:text-red-700`}
                                                aria-label={`Delete user ${item.userId}: ${userName(item)}`}
                                                title={!item.hasProfile ? "User profile not available" : undefined}
                                                disabled={remove.isPending || users.isFetching || currentUserId === null || !item.hasProfile}
                                                onClick={(event) => openDelete(item, event.currentTarget)}>Delete</Button>
                                        </div>
                                    )}
                                </td>
                            </tr>;
                            })}</tbody>
                        </table>}
                    {!users.isLoading && !users.error && users.data && <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-4 sm:px-6"><p role="status" className="text-base text-muted-foreground">{filtered.length ? `${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)} of ${filtered.length.toLocaleString()}` : "0"} {filtered.length === 1 ? "user" : "users"}{allUsers && filtered.length !== allUsers.length && ` · ${allUsers.length.toLocaleString()} total`}</p>{totalPages > 1 && <nav aria-label="User pages" className="flex items-center gap-2"><span className="mr-2 text-base text-muted-foreground">Page {currentPage} of {totalPages}</span><Button variant="outline" size="icon" className="size-11 border-control" aria-label="Previous page" disabled={currentPage === 1} onClick={() => updateList({ page: currentPage - 1 })}><ChevronLeft aria-hidden="true" /></Button><Button variant="outline" size="icon" className="size-11 border-control" aria-label="Next page" disabled={currentPage === totalPages} onClick={() => updateList({ page: currentPage + 1 })}><ChevronRight aria-hidden="true" /></Button></nav>}</footer>}
                </section>
            </div>
            <AccountSuspensionDialog
                target={allUsers?.find((item) => item.userId === moderationTarget?.userId) ?? moderationTarget}
                currentUserId={currentUserId}
                onClose={() => setModerationTarget(null)}
                onSuccess={setNotice}
                restoreFocus={() => {
                    if (actionButtonRef.current?.isConnected) actionButtonRef.current.focus();
                    else searchRef.current?.focus();
                }}
            />
            <Dialog open={selected !== null} onOpenChange={(open) => { if (!open && !remove.isPending) setSelected(null); }}>
                <DialogContent className="max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto p-6 sm:max-w-md text-base [&>[data-slot=dialog-close]]:size-11" showCloseButton={!remove.isPending} onCloseAutoFocus={(event) => { event.preventDefault(); if (actionButtonRef.current?.isConnected) actionButtonRef.current.focus(); else searchRef.current?.focus(); }} onEscapeKeyDown={(event) => { if (remove.isPending) event.preventDefault(); }} onInteractOutside={(event) => { if (remove.isPending) event.preventDefault(); }}>
                    <DialogHeader className="gap-3"><DialogTitle className="text-xl font-semibold tracking-tight pr-10 leading-snug">Delete user?</DialogTitle><DialogDescription className="leading-6 text-base">Deletes the account, its listings, orders, and files. This cannot be undone.</DialogDescription></DialogHeader>
                    {selected && <div className="min-w-0 rounded-lg bg-secondary/60 p-4"><p className="[overflow-wrap:anywhere] text-base font-semibold">{userName(selected)}</p><p className="mt-1 [overflow-wrap:anywhere] text-base text-muted-foreground">{selected.email || "No email"}</p><p className="mt-3 text-base text-muted-foreground">User #{selected.userId}</p></div>}
                    {selected && <fieldset disabled={remove.isPending} className="min-w-0 space-y-2"><legend className="mb-2 text-base font-medium">Reason</legend><ReasonPicker key={selected.userId} presets={USER_DELETE_REASONS} onChange={setDeleteReason} placeholder="Choose a reason" /></fieldset>}
                    {remove.error && <p role="alert" className="text-base text-red-700">{getErrorMessage(remove.error, "Unable to delete this user. Please try again.")}</p>}
                    <DialogFooter className="m-0 gap-3 rounded-none border-0 bg-transparent p-0 flex-wrap"><Button variant="outline" className="min-h-11 h-auto px-4 max-w-full whitespace-normal py-2 text-base leading-6 border-control" disabled={remove.isPending} onClick={() => setSelected(null)}>Cancel</Button><Button variant="destructive" className="min-h-11 h-auto px-4 max-w-full whitespace-normal py-2 text-base leading-6" disabled={remove.isPending || !canDelete || !deleteReason.trim()} onClick={confirmDelete}>{remove.isPending && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}{remove.isPending ? "Deleting…" : "Delete user"}</Button></DialogFooter>
                </DialogContent>
            </Dialog>
        </main>
    );
}
