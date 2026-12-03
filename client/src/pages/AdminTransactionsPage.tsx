import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, ReceiptText, Search } from "lucide-react";
import OrderStatus from "../components/orders/OrderStatus";
import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { useAdminTransactions } from "../hooks/useAdminTransactions";
import { formatLamportsSol } from "../lib/price";
import {
    ADMIN_PAYMENT_METHODS, ADMIN_PAYMENT_STATUSES,
    type AdminTransaction, type AdminTransactionFilters,
} from "../../../shared/types/adminTransaction";

const STATUS_LABELS = {
    PENDING: "Pending", COMPLETED: "Completed", FAILED: "Failed", REFUNDED: "Refunded",
};
const METHOD_LABELS = { STRIPE: "Stripe", SOL: "SOL" };
const filterClass = "h-auto min-h-11 w-full min-w-0 border-control bg-background/60 text-left text-base whitespace-normal [overflow-wrap:anywhere] data-[size=default]:h-auto [&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]]:line-clamp-none";

function titleOf(transaction: AdminTransaction) {
    return `Order #${transaction.id}`;
}

function amountOf(transaction: AdminTransaction) {
    if (transaction.method === "SOL") {
        return formatLamportsSol(transaction.totalLamports);
    }
    return new Intl.NumberFormat(undefined, { style: "currency", currency: transaction.currency, currencyDisplay: "code" }).format(Number(transaction.amount));
}

function accountName(transaction: AdminTransaction) {
    return transaction.account.name.trim() || transaction.account.email || `User #${transaction.account.userId}`;
}

function DateLabel({ value, detailed = false }: { value: string; detailed?: boolean }) {
    return <time dateTime={value}>{new Date(value).toLocaleString(undefined, detailed
        ? { dateStyle: "medium", timeStyle: "short" }
        : { dateStyle: "medium" })}</time>;
}

function SearchForm({ search, onSearch }: { search: string; onSearch: (value: string) => void }) {
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onSearch(String(new FormData(event.currentTarget).get("search") ?? "").trim());
    }
    return (
        <form role="search" className="flex min-w-0 flex-1 gap-2" onSubmit={submit}>
            <div className="relative min-w-0 flex-1">
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input name="search" type="search" aria-label="Search purchases by order ID, buyer or payment reference"
                    defaultValue={search} maxLength={200} className="h-11 bg-background/60 pl-9 border-control md:text-base"
                    placeholder="Search orders" />
            </div>
            <Button type="submit" variant="outline" className="min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control">Search</Button>
        </form>
    );
}

function TransactionDetails({ transaction, close, restoreFocus }: {
    transaction: AdminTransaction | null;
    close: () => void;
    restoreFocus: () => void;
}) {
    return (
        <Dialog open={transaction !== null} onOpenChange={(open) => { if (!open) close(); }}>
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg text-base [&>[data-slot=dialog-close]]:size-11"
                aria-describedby={undefined} onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
                {transaction && <>
                    <DialogHeader>
                        <DialogTitle className="pr-10 text-xl leading-snug">{titleOf(transaction)}</DialogTitle>
                    </DialogHeader>
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-secondary/65 px-4 py-3">
                        <p className="break-all text-xl font-semibold tabular-nums">{amountOf(transaction)}</p>
                        <OrderStatus status={transaction.status} className="text-base" />
                    </div>
                    <dl className="divide-y divide-border text-base">
                        <div className="grid gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-3">
                            <dt className="text-muted-foreground">Buyer</dt>
                            <dd className="min-w-0 [overflow-wrap:anywhere] font-medium">
                                <Link to={`/admin/users/${transaction.account.userId}`} className="rounded-sm underline decoration-border underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-ring">{accountName(transaction)}</Link>
                                <span className="mt-1 block text-base font-normal text-muted-foreground">{transaction.account.email && transaction.account.email !== accountName(transaction) && <>{transaction.account.email}<br /></>}User #{transaction.account.userId}</span>
                            </dd>
                        </div>
                        <Detail label="Created"><DateLabel value={transaction.createdAt} detailed /></Detail>
                        <Detail label="Last updated"><DateLabel value={transaction.updatedAt} detailed /></Detail>
                        <Detail label="Payment method">{METHOD_LABELS[transaction.method]}</Detail>
                        <Detail label="Items">{transaction.itemCount.toLocaleString()}</Detail>
                        <Detail label={transaction.referenceLabel}>{transaction.reference ? <code className="break-all text-base">{transaction.reference}</code> : "Unavailable"}</Detail>
                    </dl>
                </>}
            </DialogContent>
        </Dialog>
    );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
    return <div className="grid gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-3">
        <dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 [overflow-wrap:anywhere]">{children}</dd>
    </div>;
}

export default function AdminTransactionsPage() {
    const [params, setParams] = useSearchParams();
    const [selected, setSelected] = useState<AdminTransaction | null>(null);
    const detailsButton = useRef<HTMLButtonElement>(null);
    const search = (params.get("search") ?? "").trim().slice(0, 200);
    const status = params.get("status");
    const method = ADMIN_PAYMENT_METHODS.find((value) => value === params.get("method"));
    const pageParam = params.get("page") ?? "1";
    const page = /^\d+$/.test(pageParam) && Number(pageParam) >= 1 && Number(pageParam) <= 1_000_000 ? Number(pageParam) : 1;
    const filters: AdminTransactionFilters = {
        page, search: search || undefined, method,
        status: ADMIN_PAYMENT_STATUSES.find((value) => value === status),
    };
    const transactions = useAdminTransactions(filters);
    const data = transactions.data;
    const hasFilters = Boolean(search || filters.status || method);
    const rows = data?.items ?? [];
    const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
    const outOfRange = data ? page > pageCount : false;
    const firstRow = data && rows.length ? (data.page - 1) * data.pageSize + 1 : 0;

    function update(key: string, value: string) {
        setParams((previous) => {
            const next = new URLSearchParams(previous);
            if (value) next.set(key, value);
            else next.delete(key);
            if (key !== "page") next.delete("page");
            return next;
        }, { preventScrollReset: true });
    }

    function clearFilters() {
        setParams({}, { preventScrollReset: true });
    }

    const th = "px-4 py-3 text-left text-base font-medium text-muted-foreground sm:px-6";

    return (
        <main className="min-h-[calc(100dvh-73px)] bg-background py-5 text-foreground sm:py-9 text-base">
            <div className="home-content space-y-5 sm:space-y-6">
                <Link to="/dashboard" className="inline-flex min-h-11 items-center gap-2 rounded-sm font-medium text-brand-link hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"><ArrowLeft className="size-3.5" aria-hidden="true" />Back to dashboard</Link>
                <header>
                    <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Transactions</h1>
                </header>
                <section aria-label="Purchases" aria-busy={transactions.isFetching} className="@container overflow-hidden rounded-xl border border-border bg-card">
                    <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row sm:px-6">
                        <SearchForm key={search} search={search} onSearch={(value) => update("search", value)} />
                        <div className="grid grid-cols-2 gap-3">
                            <Select value={method ?? "ALL"} onValueChange={(value) => update("method", value === "ALL" ? "" : value)}>
                                <SelectTrigger aria-label="Filter by payment method" className={`${filterClass} lg:w-40`}><SelectValue /></SelectTrigger>
                                <SelectContent className="max-w-[calc(100vw-2rem)] [&_[data-slot=select-item]]:min-h-11 [&_[data-slot=select-item]]:[overflow-wrap:anywhere] [&_[data-slot=select-item]]:text-base">
                                    <SelectItem value="ALL">All methods</SelectItem>
                                    {ADMIN_PAYMENT_METHODS.map((value) => <SelectItem key={value} value={value}>{METHOD_LABELS[value]}</SelectItem>)}
                                </SelectContent>
                            </Select>
                            <Select value={filters.status ?? "ALL"} onValueChange={(value) => update("status", value === "ALL" ? "" : value)}>
                                <SelectTrigger aria-label="Filter by status" className={`${filterClass} lg:w-40`}><SelectValue /></SelectTrigger>
                                <SelectContent className="max-w-[calc(100vw-2rem)] [&_[data-slot=select-item]]:min-h-11 [&_[data-slot=select-item]]:[overflow-wrap:anywhere] [&_[data-slot=select-item]]:text-base">
                                    <SelectItem value="ALL">All statuses</SelectItem>
                                    {ADMIN_PAYMENT_STATUSES.map((value) => <SelectItem key={value} value={value}>{STATUS_LABELS[value]}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    {transactions.isPending ? <div role="status" className="flex min-h-56 items-center justify-center gap-2 text-base text-muted-foreground"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Loading transactions…</div>
                        : transactions.isError || !data ? <div role="alert" className="flex min-h-56 flex-col items-center justify-center gap-3 px-6 text-center text-base"><p>Unable to load transactions.</p><Button variant="outline" className="min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" disabled={transactions.isFetching} onClick={() => void transactions.refetch()}>Try again</Button></div>
                        : rows.length === 0 ? <div className="flex min-h-56 flex-col items-center justify-center px-6 py-8 text-center">
                            <ReceiptText className="mb-3 size-8 text-ring" strokeWidth={1.5} aria-hidden="true" />
                            <h2 className="text-xl font-semibold">{outOfRange ? "No transactions on this page" : hasFilters ? "No matching transactions" : "No purchases yet"}</h2>
                            {outOfRange ? <Button className="mt-4 min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" variant="outline" onClick={() => update("page", "")}>Go to first page</Button>
                                : hasFilters && <Button className="mt-4 min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6 border-control" variant="outline" onClick={clearFilters}>Clear filters</Button>}
                        </div> : (
                            <table className="w-full table-fixed text-base">
                                <caption className="sr-only">Marketplace purchases</caption>
                                <thead className="border-b border-border bg-muted/45"><tr>
                                    <th scope="col" className={`${th} w-[58%] @min-[43rem]:w-auto`}>Transaction</th>
                                    <th scope="col" className={`${th} hidden @min-[43rem]:table-cell @min-[43rem]:w-[26%]`}>Buyer</th>
                                    <th scope="col" className={`${th} hidden @min-[57rem]:table-cell @min-[57rem]:w-[14%]`}>Created</th>
                                    <th scope="col" className={`${th} text-right @min-[43rem]:w-[21%] @min-[57rem]:w-[18%]`}>Amount<span className="@min-[43rem]:hidden"> / Status</span></th>
                                    <th scope="col" className={`${th} hidden @min-[43rem]:table-cell @min-[43rem]:w-32`}>Status</th>
                                </tr></thead>
                                <tbody className="divide-y divide-border">{rows.map((transaction) => (
                                    <tr key={transaction.id} className="align-top transition-colors hover:bg-muted/25 focus-within:bg-muted/25 motion-reduce:transition-none">
                                        <th scope="row" className="px-4 py-4 text-left font-normal sm:px-6">
                                            <button type="button" aria-haspopup="dialog" onClick={(event) => {
                                                detailsButton.current = event.currentTarget;
                                                setSelected(transaction);
                                            }} className="inline-flex min-h-11 items-center gap-1 rounded-sm text-left font-semibold underline decoration-border underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                                                {titleOf(transaction)}<ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                                            </button>
                                            <p className="text-base text-muted-foreground">{METHOD_LABELS[transaction.method]} · {transaction.itemCount} {transaction.itemCount === 1 ? "item" : "items"}</p>
                                            <p className="mt-1 text-base text-muted-foreground [overflow-wrap:anywhere] @min-[43rem]:hidden">{accountName(transaction)}</p>
                                            <p className="mt-1 text-base text-muted-foreground @min-[57rem]:hidden"><DateLabel value={transaction.createdAt} /></p>
                                        </th>
                                        <td className="hidden px-6 py-5 @min-[43rem]:table-cell">
                                            <p className="font-medium [overflow-wrap:anywhere]">{accountName(transaction)}</p>
                                            <p className="mt-1 text-base text-muted-foreground [overflow-wrap:anywhere]">{transaction.account.email || `User #${transaction.account.userId}`}</p>
                                        </td>
                                        <td className="hidden px-6 py-5 text-base text-muted-foreground @min-[57rem]:table-cell"><DateLabel value={transaction.createdAt} /></td>
                                        <td className="px-4 py-5 text-right sm:px-6">
                                            <p className="[overflow-wrap:anywhere] text-base font-semibold tabular-nums sm:text-base">{amountOf(transaction)}</p>
                                            <div className="mt-2 @min-[43rem]:hidden"><OrderStatus status={transaction.status} className="text-base" /></div>
                                        </td>
                                        <td className="hidden px-6 py-5 @min-[43rem]:table-cell"><OrderStatus status={transaction.status} className="text-base" /></td>
                                    </tr>
                                ))}</tbody>
                            </table>
                        )}
                    {data && !transactions.isError && rows.length > 0 && (
                        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-6">
                            <p role="status" className="text-base text-muted-foreground">{firstRow.toLocaleString()}–{(firstRow + rows.length - 1).toLocaleString()} of {data.total.toLocaleString()} {data.total === 1 ? "transaction" : "transactions"}</p>
                            {pageCount > 1 && <nav aria-label="Transaction pages" className="flex items-center gap-2">
                                <span className="mr-2 text-base text-muted-foreground">Page {data.page} of {pageCount}</span>
                                <Button variant="outline" size="icon" className="size-11 border-control" aria-label="Previous page" disabled={data.page <= 1} onClick={() => update("page", data.page === 2 ? "" : String(data.page - 1))}><ChevronLeft aria-hidden="true" /></Button>
                                <Button variant="outline" size="icon" className="size-11 border-control" aria-label="Next page" disabled={data.page >= pageCount} onClick={() => update("page", String(data.page + 1))}><ChevronRight aria-hidden="true" /></Button>
                            </nav>}
                        </footer>
                    )}
                </section>
            </div>
            <TransactionDetails transaction={selected} close={() => setSelected(null)} restoreFocus={() => detailsButton.current?.focus()} />
        </main>
    );
}
