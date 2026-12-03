import { useRef, useState, type ReactNode } from "react";
import { isAxiosError } from "axios";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, File, LoaderCircle } from "lucide-react";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader } from "../components/ui/card";
import { Textarea } from "../components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import ReasonPicker from "../components/ReasonPicker";
import { ASSET_REJECT_REASONS } from "../lib/adminReasons";
import { useApproveAsset, useAssetForReview, useAssetFileDownloadUrl, useRejectAsset, useTakeDownAdminAsset } from "../hooks/useAsset";
import { getErrorMessage } from "../lib/errors";
import { formatPrice, formatSol } from "../lib/price";
import type { AssetCategory, AssetStatus } from "../types/asset";

const CATEGORY_LABELS: Record<AssetCategory, string> = {
    THREE_D_MODEL: "3D model", IMAGE: "Image", VIDEO: "Video", SOUND_EFFECT: "Audio", FONT: "Font", ANIMATION: "Animation",
};
const STATUS_LABELS: Record<AssetStatus, string> = {
    DRAFT: "Draft", PENDING_REVIEW: "Pending review", PUBLISHED: "Published", REJECTED: "Rejected", TAKEN_DOWN: "Taken down",
};
const STATUS_STYLES: Record<AssetStatus, string> = {
    DRAFT: "bg-secondary text-secondary-foreground", PENDING_REVIEW: "bg-amber-50 text-amber-800", PUBLISHED: "bg-accent text-primary-hover", REJECTED: "bg-red-50 text-red-700", TAKEN_DOWN: "bg-red-50 text-red-700",
};
const actionClass = "min-h-11 h-auto max-w-full whitespace-normal py-2 text-base leading-6";
const outlineActionClass = `${actionClass} border-control`;
const sectionClass = "gap-4 rounded-xl py-5 text-base ring-border sm:py-6";

function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function Field({ label, value }: { label: string; value: ReactNode }) {
    return (
        <div className="min-w-0">
            <dt className="font-medium">{label}</dt>
            <dd className="mt-1 [overflow-wrap:anywhere] leading-6 text-muted-foreground">{value ?? "—"}</dd>
        </div>
    );
}

function SectionHeading({ children }: { children: ReactNode }) {
    return <h2 className="text-xl leading-snug font-semibold tracking-tight">{children}</h2>;
}

function httpHref(value: string | null | undefined): string | null {
    if (!value) return null;
    try {
        const url = new URL(value);
        return ["https:", "http:"].includes(url.protocol) ? url.href : null;
    } catch { return null; }
}

export default function AdminAssetReviewDetailPage() {
    const { id } = useParams<{ id: string }>();
    const assetId = Number(id);
    const validId = Boolean(id && /^[1-9]\d*$/.test(id) && Number.isSafeInteger(assetId));
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const fromAllAssets = searchParams.get("from") === "all";
    const backTo = fromAllAssets ? "/admin/assets" : "/admin/assets/pending";
    const { data: asset, isLoading, error, refetch, isFetching } = useAssetForReview(validId ? assetId : null);
    const { mutate: approve, reset: resetApproval, isPending: isApproving, error: approveError } = useApproveAsset();
    const { mutate: reject, reset: resetRejection, isPending: isRejecting, error: rejectError } = useRejectAsset();
    const { mutateAsync: fetchDownloadUrl } = useAssetFileDownloadUrl();
    const rejectButton = useRef<HTMLButtonElement>(null);
    const takeDownButton = useRef<HTMLButtonElement>(null);
    const assetHeading = useRef<HTMLHeadingElement>(null);
    const [showReject, setShowReject] = useState(false);
    const [reason, setReason] = useState("");
    const [loadingFileId, setLoadingFileId] = useState<number | null>(null);
    const [fileLink, setFileLink] = useState<{ assetId: number; fileId: number; href: string } | null>(null);
    const [fileError, setFileError] = useState<string | null>(null);
    const [showTakeDown, setShowTakeDown] = useState(false);
    const [takeDownReason, setTakeDownReason] = useState("");
    const takeDown = useTakeDownAdminAsset();
    const isReviewing = isApproving || isRejecting;

    function handleApprove() {
        approve(assetId, { onSuccess: () => navigate(backTo) });
    }
    function handleReject() {
        if (!reason.trim()) return;
        reject({ assetId, reason: reason.trim() }, { onSuccess: () => navigate(backTo) });
    }
    function startReject() {
        resetApproval();
        setShowReject(true);
        requestAnimationFrame(() => document.getElementById("asset-rejection-reason")?.focus());
    }
    function cancelReject() {
        resetRejection();
        setShowReject(false);
        setReason("");
        requestAnimationFrame(() => rejectButton.current?.focus());
    }
    async function prepareFile(fileId: number) {
        setFileLink(null);
        setFileError(null);
        setLoadingFileId(fileId);
        try {
            const href = httpHref(await fetchDownloadUrl({ assetId, fileId }));
            if (!href) throw new Error("Invalid file link");
            setFileLink({ assetId, fileId, href });
        } catch (fileDownloadError) {
            setFileError(getErrorMessage(fileDownloadError, "Unable to prepare the file link. Try again."));
        } finally {
            setLoadingFileId(null);
        }
    }

    const portfolio = httpHref(asset?.store?.portfolioLink);
    const notFound = !validId || (isAxiosError(error) && error.response?.status === 404);
    const isBlockchain = asset?.listingType === "BLOCKCHAIN";
    const canApproveOrReject = asset?.status === "PENDING_REVIEW";
    const canTakeDown = asset?.status === "PUBLISHED";
    const showReview = canApproveOrReject || canTakeDown || Boolean(asset?.rejectionReason);

    return (
        <main className="min-h-[calc(100dvh-73px)] bg-background py-5 text-base text-foreground sm:py-9">
            <div className="home-content space-y-5 sm:space-y-6">
                <Link to={backTo} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded font-medium text-brand-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                    <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                    {fromAllAssets ? "Back to all assets" : "Back to pending reviews"}
                </Link>

                {isLoading ? (
                    <div role="status" className="flex items-center gap-3 rounded-xl border border-border bg-card p-5 text-muted-foreground sm:p-8">
                        <LoaderCircle className="size-5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        Loading asset details…
                    </div>
                ) : error || !asset ? (
                    <Card className="rounded-xl ring-border">
                        <CardContent className="space-y-4 px-5 sm:px-6">
                            <h1 className="text-xl leading-snug font-semibold">
                                <span role="alert">{notFound ? "Asset not found." : "Unable to load asset details."}</span>
                            </h1>
                            {!notFound && (
                                <Button variant="outline" className={outlineActionClass} onClick={() => void refetch()} disabled={isFetching}>
                                    Try again
                                </Button>
                            )}
                        </CardContent>
                    </Card>
                ) : (
                    <>
                        <header className="space-y-3 pb-2">
                            <h1 ref={assetHeading} tabIndex={-1} className="[overflow-wrap:anywhere] text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">{asset.title}</h1>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                                <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-medium ${STATUS_STYLES[asset.status]}`}>
                                    <span className="size-2 shrink-0 rounded-full bg-current" aria-hidden="true" />
                                    {STATUS_LABELS[asset.status]}
                                </span>
                                <p className="text-muted-foreground">Asset #{asset.id}</p>
                            </div>
                        </header>

                        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] lg:gap-6">
                            <div className="min-w-0 space-y-5 lg:space-y-6">
                                <Card className={sectionClass}>
                                    <CardHeader className="px-5 sm:px-6"><SectionHeading>Asset overview</SectionHeading></CardHeader>
                                    <CardContent className="space-y-5 px-5 sm:px-6">
                                        <div>
                                            <h3 className="font-medium">Description</h3>
                                            <p className="mt-1 max-w-[68ch] whitespace-pre-wrap [overflow-wrap:anywhere] text-pretty leading-relaxed text-muted-foreground">
                                                {asset.description || "No description provided."}
                                            </p>
                                        </div>
                                        <dl className="grid gap-x-6 gap-y-4 border-t border-border pt-5 sm:grid-cols-2">
                                            <Field label="Category" value={CATEGORY_LABELS[asset.category]} />
                                            <Field label="Listing type" value={isBlockchain ? "Blockchain (NFT)" : "Traditional"} />
                                            <Field label="AI-generated" value={asset.isAiGenerated ? "Yes" : "No"} />
                                        </dl>
                                        <div className="border-t border-border pt-5">
                                            <h3 className="font-medium">License prices <span className="font-normal text-muted-foreground">({isBlockchain ? "Devnet" : asset.currency})</span></h3>
                                            <dl className="mt-3 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                                                {[
                                                    { label: "Personal", fiat: asset.pricePersonal, sol: asset.priceSolPersonal ?? asset.priceSol },
                                                    { label: "Commercial", fiat: asset.priceCommercial, sol: asset.priceSolCommercial ?? asset.priceSol },
                                                ].map(({ label, fiat, sol }) => (
                                                    <div key={label} className="min-w-0">
                                                        <dt className="text-muted-foreground">{label}</dt>
                                                        <dd className="mt-1 [overflow-wrap:anywhere] text-xl leading-snug font-semibold tabular-nums">
                                                            {isBlockchain ? formatSol(sol) : formatPrice(fiat, asset.currency)}
                                                        </dd>
                                                    </div>
                                                ))}
                                            </dl>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card className={sectionClass}>
                                    <CardHeader className="px-5 sm:px-6"><SectionHeading>Asset files</SectionHeading></CardHeader>
                                    <CardContent className="px-5 sm:px-6">
                                        {asset.files.length === 0 ? (
                                            <p className="text-muted-foreground">No files uploaded.</p>
                                        ) : (
                                            <ul className="divide-y divide-border">
                                                {asset.files.map((file, index) => {
                                                    const isLoadingFile = loadingFileId === file.id;
                                                    const preparedHref = fileLink?.assetId === assetId && fileLink.fileId === file.id ? fileLink.href : null;
                                                    return (
                                                        <li key={file.id} className="flex flex-wrap items-center gap-3 py-4 first:pt-0 last:pb-0">
                                                            <div className="flex min-w-0 grow basis-full items-start gap-3 sm:basis-44">
                                                                <File className="mt-1 size-5 shrink-0 text-brand-link" aria-hidden="true" />
                                                                <div className="min-w-0 [overflow-wrap:anywhere]">
                                                                    <p className="font-medium">
                                                                        {file.purpose === "ORIGINAL" ? "Original file" : "Preview file"}{asset.files.length > 1 && ` ${index + 1}`}
                                                                    </p>
                                                                    <p className="mt-1 text-muted-foreground">{file.fileType} · {formatSize(file.fileSize)}</p>
                                                                </div>
                                                            </div>
                                                            <div className="flex max-w-full flex-wrap items-center gap-2">
                                                                <Button
                                                                    variant="outline"
                                                                    className={`${outlineActionClass} aria-disabled:cursor-wait aria-disabled:opacity-60`}
                                                                    aria-disabled={loadingFileId !== null}
                                                                    onClick={() => {
                                                                        if (loadingFileId === null) void prepareFile(file.id);
                                                                    }}
                                                                >
                                                                    {isLoadingFile ? "Preparing link…" : preparedHref ? "Refresh link" : "Prepare link"}
                                                                    <span className="sr-only"> for file {index + 1}</span>
                                                                </Button>
                                                                {preparedHref && (
                                                                    <Button asChild className={`${actionClass} [a]:hover:bg-primary-hover`}>
                                                                        <a href={preparedHref} target="_blank" rel="noopener noreferrer">
                                                                            Open file<ArrowUpRight aria-hidden="true" />
                                                                            <span className="sr-only"> {index + 1} (opens in a new tab)</span>
                                                                        </a>
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </li>
                                                    );
                                                })}
                                            </ul>
                                        )}
                                        <p role="status" className="sr-only">{fileLink?.assetId === assetId ? "The file link is ready." : ""}</p>
                                        {fileError && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 [overflow-wrap:anywhere] text-red-700">{fileError}</p>}
                                    </CardContent>
                                </Card>
                            </div>

                            <div className="min-w-0 space-y-5 lg:space-y-6">
                                {showReview && (
                                    <Card className={`${sectionClass} bg-muted/45`}>
                                        <CardHeader className="px-5 sm:px-6"><SectionHeading>Review decision</SectionHeading></CardHeader>
                                        <CardContent className="space-y-4 px-5 sm:px-6">
                                            {canApproveOrReject && (showReject ? (
                                                <div className="space-y-4">
                                                    <div className="space-y-2 [&_[data-slot=select-trigger]]:border-control [&_[data-slot=select-trigger]]:text-base [&_[data-slot=textarea]]:border-control [&_[data-slot=textarea]]:text-base">
                                                        <label htmlFor="asset-rejection-reason" className="block font-medium">Rejection reason</label>
                                                        <p id="asset-rejection-help" className="text-muted-foreground">The seller will see this reason.</p>
                                                        <ReasonPicker
                                                            id="asset-rejection-reason"
                                                            aria-describedby="asset-rejection-help"
                                                            presets={ASSET_REJECT_REASONS}
                                                            onChange={setReason}
                                                            contentClassName="[&_[data-slot=select-item]]:[overflow-wrap:anywhere] [&_[data-slot=select-item]]:text-base"
                                                        />
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Button variant="destructive" className={actionClass} onClick={handleReject} disabled={isReviewing || !reason.trim()}>
                                                            {isRejecting ? "Rejecting…" : "Confirm rejection"}
                                                        </Button>
                                                        <Button variant="outline" className={outlineActionClass} disabled={isReviewing} onClick={cancelReject}>
                                                            Cancel
                                                        </Button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="grid gap-2">
                                                    <Button className={actionClass} onClick={handleApprove} disabled={isReviewing}>
                                                        {isApproving ? "Approving…" : "Approve asset"}
                                                    </Button>
                                                    <Button ref={rejectButton} variant="outline" className={outlineActionClass} onClick={startReject} disabled={isReviewing}>
                                                        Reject asset
                                                    </Button>
                                                </div>
                                            ))}
                                            {(approveError || rejectError) && (
                                                <p role="alert" className="rounded-lg bg-red-50 p-3 [overflow-wrap:anywhere] text-red-700">
                                                    {getErrorMessage(approveError || rejectError, showReject ? "Unable to reject the asset. Try again." : "Unable to approve the asset. Try again.")}
                                                </p>
                                            )}
                                            {canTakeDown && (
                                                <Button
                                                    ref={takeDownButton}
                                                    variant="outline"
                                                    className={`${actionClass} w-full border-red-700 text-red-700 hover:bg-red-50 hover:text-red-800`}
                                                    onClick={() => {
                                                        takeDown.reset();
                                                        setTakeDownReason("");
                                                        setShowTakeDown(true);
                                                    }}
                                                >
                                                    Take down asset
                                                </Button>
                                            )}
                                            {asset.rejectionReason && (
                                                <dl>
                                                    <div>
                                                        <dt className="font-medium">Moderation reason</dt>
                                                        <dd className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere] leading-relaxed text-muted-foreground">{asset.rejectionReason}</dd>
                                                    </div>
                                                </dl>
                                            )}
                                        </CardContent>
                                    </Card>
                                )}

                                <Card className={sectionClass}>
                                    <CardHeader className="px-5 sm:px-6"><SectionHeading>Store &amp; seller</SectionHeading></CardHeader>
                                    <CardContent className="px-5 sm:px-6">
                                        <dl className="space-y-4">
                                            <Field label="Store" value={asset.store?.storeName || "No store information"} />
                                            <Field label="Seller" value={asset.seller.name} />
                                            <Field label="Email" value={asset.seller.email} />
                                            {asset.store?.reason && <Field label="Why they sell" value={asset.store.reason} />}
                                            {asset.store?.portfolioLink && (
                                                <Field label="Portfolio" value={portfolio ? (
                                                    <a href={portfolio} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 max-w-full items-center gap-2 rounded font-medium text-brand-link underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring">
                                                        Visit portfolio<ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
                                                        <span className="sr-only"> (opens in a new tab)</span>
                                                    </a>
                                                ) : asset.store.portfolioLink} />
                                            )}
                                        </dl>
                                    </CardContent>
                                </Card>

                                <Card className={sectionClass}>
                                    <CardHeader className="px-5 sm:px-6"><SectionHeading>Listing timeline</SectionHeading></CardHeader>
                                    <CardContent className="px-5 sm:px-6">
                                        <dl className="space-y-4">
                                            <Field label="Created" value={<time dateTime={asset.createdAt}>{new Date(asset.createdAt).toLocaleString()}</time>} />
                                            <Field label="Last updated" value={<time dateTime={asset.updatedAt}>{new Date(asset.updatedAt).toLocaleString()}</time>} />
                                        </dl>
                                    </CardContent>
                                </Card>
                            </div>
                        </div>

                        <Dialog open={showTakeDown} onOpenChange={(open) => { if (!takeDown.isPending) setShowTakeDown(open); }}>
                            <DialogContent
                                className="max-h-[calc(100dvh-2rem)] overflow-y-auto border border-border bg-card text-base text-foreground sm:max-w-lg"
                                showCloseButton={false}
                                onCloseAutoFocus={(event) => {
                                    event.preventDefault();
                                    (takeDownButton.current ?? assetHeading.current)?.focus();
                                }}
                            >
                                <DialogHeader>
                                    <DialogTitle className="text-xl leading-snug">Take down asset</DialogTitle>
                                    <DialogDescription className="text-base leading-6">This removes the listing from the marketplace.</DialogDescription>
                                </DialogHeader>
                                <form className="space-y-5" onSubmit={(event) => {
                                    event.preventDefault();
                                    if (!takeDownReason.trim() || takeDown.isPending) return;
                                    takeDown.mutate({ assetId, reason: takeDownReason.trim() }, { onSuccess: () => { setShowTakeDown(false); setTakeDownReason(""); } });
                                }}>
                                    <div className="space-y-2">
                                        <label htmlFor="asset-takedown-reason" className="block font-medium">Reason for taking down</label>
                                        <p id="asset-takedown-help" className="text-base leading-6 text-muted-foreground">The seller will see this reason.</p>
                                        <Textarea
                                            id="asset-takedown-reason"
                                            value={takeDownReason}
                                            onChange={(event) => setTakeDownReason(event.target.value)}
                                            rows={4}
                                            maxLength={2000}
                                            required
                                            disabled={takeDown.isPending}
                                            aria-describedby="asset-takedown-help"
                                            className="resize-y border-control bg-background md:text-base"
                                        />
                                    </div>
                                    {takeDown.error && <p role="alert" className="rounded-lg bg-red-50 p-3 [overflow-wrap:anywhere] text-red-700">{getErrorMessage(takeDown.error, "Unable to take down the asset. Try again.")}</p>}
                                    <DialogFooter className="flex-wrap">
                                        <Button type="button" variant="outline" className={outlineActionClass} disabled={takeDown.isPending} onClick={() => setShowTakeDown(false)}>Cancel</Button>
                                        <Button type="submit" variant="destructive" className={actionClass} disabled={takeDown.isPending || !takeDownReason.trim()}>
                                            {takeDown.isPending ? "Taking down…" : "Confirm takedown"}
                                        </Button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>
                    </>
                )}
            </div>
        </main>
    );
}
