import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    useCancelSubmission,
    useDeleteAsset,
    useMyAssets,
    useReopenRejected,
    useUpdateAsset,
} from "../hooks/useAsset";
import { Textarea } from "../components/ui/textarea";
import { Button } from "../components/ui/button";
import Pagination from "../components/ui/Pagination";
import { useCollectionPage } from "../hooks/useCollectionPage";
import { ArrowLeft, ArrowUpRight, Plus, Box, CalendarDays, FileText, Film, ImageIcon, Layers, Music2, Pencil, Sparkles, Type } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "../components/ui/dialog";
import { getErrorMessage } from "../lib/errors";
import type { Asset, AssetCategory, AssetStatus } from "../types/asset";
import { CollectionFilters, CollectionSearch, NoMatches, ViewSwitch } from "@/components/marketplace/CollectionControls";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { AiBadge } from "@/components/marketplace/AiBadge";
import { useStoreAssets } from "@/hooks/useStore";
import { cardThumbnailUrl } from "@/lib/assetThumbnail";
import { cn } from "@/lib/utils";
import MasterMintPanel from "../components/marketplace/MasterMintPanel";
import "./MarketplacePage.css";

const CATEGORY_LABELS: Record<AssetCategory, string> = {
    THREE_D_MODEL: "3D Model",
    IMAGE: "Image",
    VIDEO: "Video",
    SOUND_EFFECT: "Audio",
    FONT: "Font",
    ANIMATION: "Animation",
};

const CATEGORY_ICONS = {
    THREE_D_MODEL: Box,
    IMAGE: ImageIcon,
    VIDEO: Film,
    SOUND_EFFECT: Music2,
    FONT: Type,
    ANIMATION: Sparkles,
};

const STATUS_STYLES: Record<AssetStatus, string> = {
    DRAFT: "border-border bg-muted text-brand-link",
    PENDING_REVIEW: "border-amber-200 bg-amber-50 text-amber-800",
    PUBLISHED: "border-brand-lavender bg-muted text-primary-hover",
    REJECTED: "border-red-200 bg-red-50 text-red-800",
    TAKEN_DOWN: "border-stone-200 bg-stone-100 text-stone-600",
};

const STATUS_LABELS: Record<AssetStatus, string> = {
    DRAFT: "Draft",
    PENDING_REVIEW: "Pending review",
    PUBLISHED: "Published",
    REJECTED: "Rejected",
    TAKEN_DOWN: "Taken down",
};

const STATUSES: AssetStatus[] = ["PUBLISHED", "PENDING_REVIEW", "DRAFT", "REJECTED", "TAKEN_DOWN"];

type PendingAction =
    | { kind: "delete-draft"; assetId: number }
    | { kind: "take-down"; assetId: number }
    | { kind: "cancel-submission"; assetId: number };

const ACTION_COPY: Record<
    PendingAction["kind"],
    { title: string; description: string; confirmLabel: string; pendingLabel: string }
> = {
    "delete-draft": {
        title: "Delete this draft?",
        description: "The draft and any uploaded files will be permanently removed. This cannot be undone.",
        confirmLabel: "Delete Draft",
        pendingLabel: "Deleting...",
    },
    "take-down": {
        title: "Take down this asset?",
        description: "The asset will be hidden from the marketplace. You can keep this entry for your records but it can't be republished.",
        confirmLabel: "Confirm Take Down",
        pendingLabel: "Taking down...",
    },
    "cancel-submission": {
        title: "Cancel submission?",
        description: "The asset will return to draft so you can edit it and resubmit later.",
        confirmLabel: "Confirm Cancel",
        pendingLabel: "Cancelling...",
    },
};

export default function MySellerListingsPage() {
    const { data: assets, isLoading, error, isFetching, refetch } = useMyAssets();
    const {
        mutate: deleteAsset,
        isPending: isDeleting,
        error: deleteError,
    } = useDeleteAsset();
    const {
        mutate: cancelSubmit,
        isPending: isCancelling,
        error: cancelError,
    } = useCancelSubmission();
    const { mutate: reopen, isPending: isReopening, error: reopenError } = useReopenRejected();

    const [query, setQuery] = useState("");
    const [status, setStatus] = useState<AssetStatus | "ALL">("ALL");
    const [list, setList] = useState(true);
    const term = query.trim().toLowerCase();
    const matches = assets?.filter((asset) =>
        (status === "ALL" || status === asset.status) &&
        [asset.title, CATEGORY_LABELS[asset.category]].some((value) => value.toLowerCase().includes(term))
    ) ?? [];
    const { heading, pageItems, pagination, resetPage } = useCollectionPage(matches, 12);
    // The private listing response contains file counts only. Reuse public thumbnails for live assets.
    const published = assets?.find((asset) => asset.status === "PUBLISHED");
    const { data: storefront } = useStoreAssets(published?.sellerId ?? null);
    const thumbnails = new Map(storefront?.items.map((item) => [item.id, cardThumbnailUrl(item)]));

    const descriptionUpdate = useUpdateAsset();
    const [editingAsset, setEditingAsset] = useState<Pick<Asset, "id" | "title" | "description"> | null>(null);
    const [description, setDescription] = useState("");
    const [savedMessage, setSavedMessage] = useState<string | null>(null);

    const openDescriptionEditor = (asset: Asset) => {
        descriptionUpdate.reset();
        setSavedMessage(null);
        setEditingAsset(asset);
        setDescription(asset.description ?? "");
    };
    const closeDescriptionEditor = () => {
        if (descriptionUpdate.isPending) return;
        setEditingAsset(null);
        descriptionUpdate.reset();
    };
    const saveDescription = () => {
        if (!editingAsset || descriptionUpdate.isPending) return;
        descriptionUpdate.mutate({ assetId: editingAsset.id, payload: { description: description.trim() } }, {
            onSuccess: () => {
                setSavedMessage(`Description updated for “${editingAsset.title}”.`);
                setEditingAsset(null);
            },
        });
    };

    const navigate = useNavigate();

    const [pending, setPending] = useState<PendingAction | null>(null);

    const handleReopen = (assetId: number) => {
        reopen(assetId, {
            onSuccess: () => navigate(`/seller/upload/${assetId}`),
        });
    };

    const closeDialog = () => setPending(null);

    const handleConfirm = () => {
        if (!pending) return;
        if (pending.kind === "cancel-submission") {
            cancelSubmit(pending.assetId, { onSuccess: () => closeDialog() });
        } else {
            deleteAsset(pending.assetId, { onSuccess: () => closeDialog() });
        }
    };

    const isPending = isDeleting || isCancelling;
    const actionError = deleteError || cancelError;
    const copy = pending ? ACTION_COPY[pending.kind] : null;

    return (
        <main className="min-h-[calc(100dvh-73px)] bg-background text-foreground">
            <header className="catalog-hero">
                <div className="catalog-content grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-5 py-7 md:grid-cols-[auto_1fr_auto] md:gap-8 md:py-10">
                    <div className="min-w-0">
                        <Link to="/dashboard" className="home-focus mb-2 inline-flex items-center gap-2 text-sm font-medium hover:underline">
                            <ArrowLeft size={16} />Dashboard
                        </Link>
                        <h1 className="text-3xl font-bold tracking-[-0.04em] sm:text-4xl lg:text-5xl">My listings</h1>
                    </div>
                    <div className="col-span-full row-start-2 w-full max-w-xl justify-self-center md:col-span-1 md:row-start-auto">
                        <CollectionSearch label="Search listings" value={query} onChange={(value) => { setQuery(value); resetPage(); }} />
                    </div>
                    <Button asChild className="h-12 rounded-full px-4 font-semibold hover:bg-primary-hover max-[24rem]:px-3 sm:px-6">
                        <Link to="/seller/upload"><Plus /><span>Upload <span className="max-[24rem]:sr-only">asset</span></span></Link>
                    </Button>
                </div>
            </header>
            {assets && assets.length > 0 && (
                <CollectionFilters<AssetStatus | "ALL"> label="Listing status" selected={status} onSelect={(value) => { setStatus(value); resetPage(); }}
                    options={[
                        { value: "ALL", label: "All listings", count: assets.length },
                        ...STATUSES.map((value) => ({
                            value, label: STATUS_LABELS[value], count: assets.filter((asset) => asset.status === value).length,
                        })),
                    ]}
                />
            )}
            <div className="catalog-content space-y-5 pt-5 pb-14 sm:pt-7">
                {reopenError && <p role="alert" className="text-sm text-red-800">{getErrorMessage(reopenError)}</p>}
                {savedMessage && <p role="status" className="rounded-xl border border-brand-lavender bg-muted p-4 text-sm text-primary-hover">{savedMessage}</p>}
                {isLoading && (
                    <div role="status" className="space-y-4">
                        <p className="text-sm text-muted-foreground">Loading your listings…</p>
                        {[0, 1, 2].map((placeholder) => (
                            <div key={placeholder} aria-hidden="true" className="h-36 animate-pulse rounded-2xl border border-border bg-white motion-reduce:animate-none" />
                        ))}
                    </div>
                )}
                {error && !assets && (
                    <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-5 text-sm">
                        <p>{getErrorMessage(error, "We couldn’t load your listings.")}</p>
                        <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>Try again</Button>
                    </div>
                )}

                {assets && (
                    <section aria-labelledby="listings-heading">
                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                            <h2 ref={heading} tabIndex={-1} id="listings-heading" className="scroll-mt-44 text-xl font-bold tracking-tight sm:text-2xl">
                                Your assets <span role="status" className="ml-1 text-base font-medium text-muted-foreground">({matches.length})</span>
                            </h2>
                            {assets.length > 0 && <ViewSwitch list={list} onChange={setList} />}
                        </div>
                        {!assets.length ? (
                            <div className="market-message">
                                <Layers className="mx-auto mb-4 size-8 text-primary" aria-hidden="true" />
                                <h3 className="text-xl font-semibold">No listings yet</h3>
                                <Button asChild className="mt-5 h-11 rounded-full px-5"><Link to="/seller/upload">Upload your first asset<ArrowUpRight /></Link></Button>
                            </div>
                        ) : !matches.length ? (
                            <NoMatches onClear={() => { setQuery(""); setStatus("ALL"); resetPage(); }} />
                        ) : (
                            <div className={list ? "space-y-4" : "grid gap-5 md:grid-cols-2 xl:grid-cols-3"}>
                                {pageItems.map((asset) => {
                                    const CategoryIcon = CATEGORY_ICONS[asset.category];
                                    return (
                                        <article key={asset.id} className={cn("flex min-w-0 flex-col gap-4 rounded-[1.25rem] border border-border/60 bg-white p-4 shadow-xs sm:p-5", list && "max-sm:grid max-sm:grid-cols-[5rem_minmax(0,1fr)] max-sm:gap-3 sm:flex-row sm:items-center sm:gap-6")}>
                                            <div className={cn("flex aspect-[10/7] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-linear-to-br from-brand-peach via-muted to-brand-lavender/70 text-brand-link", list && "max-sm:aspect-square sm:w-40 lg:w-48")}>
                                                <ImageWithFallback src={asset.status === "PUBLISHED" ? thumbnails.get(asset.id) : null}
                                                    alt="" loading="lazy" className="size-full object-cover"
                                                    fallback={<CategoryIcon className="size-11" strokeWidth={1.5} aria-hidden="true" />} />
                                            </div>
                                            <div className={cn("flex min-w-0 flex-1 flex-col gap-3", list && "max-sm:contents max-sm:[&>*:not(:first-child)]:col-span-full")}>
                                                <div className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-2 self-center">
                                                    <h3 className="min-w-0 text-lg font-bold sm:text-xl tracking-tight [overflow-wrap:anywhere]">
                                                        {asset.status === "PUBLISHED" ? (
                                                            <Link to={`/assets/${asset.id}`} className="home-focus hover:text-brand-link">{asset.title} <ArrowUpRight className="inline size-4 text-primary" /></Link>
                                                        ) : asset.title}
                                                    </h3>
                                                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_STYLES[asset.status]}`}>
                                                        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />{STATUS_LABELS[asset.status]}
                                                    </span>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted-foreground sm:text-sm">
                                                    <span className="inline-flex items-center gap-1.5"><CategoryIcon size={16} />{CATEGORY_LABELS[asset.category]}</span>
                                                    <span>{asset.listingType === "BLOCKCHAIN" ? "Blockchain (NFT)" : "Traditional"}</span>
                                                    <span className="inline-flex items-center gap-1.5"><FileText size={16} />{asset._count.files} {asset._count.files === 1 ? "file" : "files"}</span>
                                                    <span className="inline-flex items-center gap-1.5"><CalendarDays size={16} />Created {new Date(asset.createdAt).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" })}</span>
                                                    {asset.isAiGenerated && <AiBadge />}
                                                </div>
                                                {asset.status === "REJECTED" && asset.rejectionReason && (
                                                    <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 [overflow-wrap:anywhere]"><strong>Rejection reason</strong> {asset.rejectionReason}</p>
                                                )}
                                                {asset.listingType === "BLOCKCHAIN" && asset.status === "PUBLISHED" && <MasterMintPanel assetId={asset.id} />}
                                                {asset.status !== "TAKEN_DOWN" && (
                                                    <div className="mt-auto flex flex-wrap gap-1 pt-1 max-sm:[&>*]:px-2.5 max-sm:[&>*]:text-[13px]">
                                                        {asset.status === "REJECTED" && (
                                                            <Button className="h-10 rounded-full px-4" onClick={() => handleReopen(asset.id)} disabled={isReopening}>Edit &amp; resubmit<ArrowUpRight aria-hidden="true" className="size-3.5" /></Button>
                                                        )}
                                                        {asset.status === "DRAFT" && (
                                                            <>
                                                                <Button asChild className="h-10 rounded-full px-4"><Link to={`/seller/upload/${asset.id}`}>Continue draft<ArrowUpRight aria-hidden="true" className="size-3.5" /></Link></Button>
                                                                <Button className="h-10 rounded-full px-4" variant="ghost" onClick={() => setPending({ kind: "delete-draft", assetId: asset.id })}>Delete draft</Button>
                                                            </>
                                                        )}
                                                        {asset.status === "PENDING_REVIEW" && (
                                                            <Button className="h-10 rounded-full px-4" variant="outline" onClick={() => setPending({ kind: "cancel-submission", assetId: asset.id })}>Cancel submission</Button>
                                                        )}
                                                        {asset.status === "PUBLISHED" && (
                                                            <>
                                                                <Button className="h-10 rounded-full px-4" variant="secondary" onClick={() => openDescriptionEditor(asset)}><Pencil aria-hidden="true" className="size-3.5" />Edit description</Button>
                                                                <Button className="h-10 rounded-full px-4" variant="ghost" onClick={() => setPending({ kind: "take-down", assetId: asset.id })}>Take down</Button>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                        <Pagination title="My listings" {...pagination} />
                    </section>
                )}
            </div>

            <Dialog open={editingAsset !== null} onOpenChange={(open) => { if (!open) closeDescriptionEditor(); }}>
                <DialogContent className="sm:max-w-lg" showCloseButton={!descriptionUpdate.isPending}>
                    <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); saveDescription(); }}>
                        <DialogHeader>
                            <DialogTitle>Edit description</DialogTitle>
                            <DialogDescription className="break-words">{editingAsset?.title}</DialogDescription>
                        </DialogHeader>
                        <div className="space-y-2">
                            <label htmlFor="listing-description" className="text-sm font-medium">Description</label>
                            <Textarea id="listing-description" value={description} onChange={(event) => setDescription(event.target.value)} disabled={descriptionUpdate.isPending} className="min-h-40 max-h-80 resize-y" aria-describedby="listing-description-help" />
                            <p id="listing-description-help" className="text-xs leading-5 text-muted-foreground">Your changes will appear on the listing once saved.</p>
                        </div>
                        {descriptionUpdate.error && <p role="alert" className="text-sm text-red-800">{getErrorMessage(descriptionUpdate.error)}</p>}
                        <DialogFooter>
                            <Button type="button" variant="outline" disabled={descriptionUpdate.isPending} onClick={closeDescriptionEditor}>Cancel</Button>
                            <Button type="submit" disabled={descriptionUpdate.isPending || description.trim() === (editingAsset?.description ?? "").trim()}>{descriptionUpdate.isPending ? "Saving…" : "Save changes"}</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={pending != null}
                onOpenChange={(open) => {
                    if (!open) closeDialog();
                }}
            >
                <DialogContent>
                    {copy && (
                        <>
                            <DialogHeader>
                                <DialogTitle>{copy.title}</DialogTitle>
                                <DialogDescription>{copy.description}</DialogDescription>
                            </DialogHeader>

                            {actionError && (
                                <p className="text-sm text-red-500">
                                    {getErrorMessage(actionError)}
                                </p>
                            )}

                            <DialogFooter>
                                <Button variant="outline" onClick={closeDialog}>
                                    Cancel
                                </Button>
                                <Button
                                    variant="destructive"
                                    disabled={isPending}
                                    onClick={handleConfirm}
                                >
                                    {isPending ? copy.pendingLabel : copy.confirmLabel}
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </main>
    );
}
