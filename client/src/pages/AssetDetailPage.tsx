import { isAxiosError } from "axios";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Download,
  FileText,
  Flag,
  ShoppingCart,
  Share2,
} from "lucide-react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  usePublicAsset,
  useRelatedAssets,
  useAssetReviews,
  useSubmitReview,
  useDeleteReview,
  useReviewEligibility,
  useSellerReply,
} from "@/hooks/useAsset";
import { useAddToCart } from "@/hooks/useCart";
import { useAuth } from "@/hooks/useAuth";
import { savePendingCartItem } from "@/lib/cartIntent";
import { Button } from "@/components/ui/button";
import Pagination from "@/components/ui/Pagination";
import { useCollectionPage } from "@/hooks/useCollectionPage";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AiBadge } from "@/components/marketplace/AiBadge";
import AssetCard from "@/components/marketplace/AssetCard";
import ReportDialog from "@/components/marketplace/ReportDialog";
import { MediaPreview, PreviewUnavailable } from "@/components/marketplace/MediaPreview";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { StatusPanel } from "@/components/ui/status-panel";
import ModelViewer from "@/components/marketplace/ModelViewer";
import StarRating from "@/components/marketplace/StarRating";
import type { AssetCategory } from "@/types/asset";
import type { LicenseType } from "@/types/cart";
import { formatPrice } from "@/lib/price";
import LicenseOptions from "@/components/marketplace/LicenseOptions";
import SolPurchasePanel from "@/components/marketplace/SolPurchasePanel";
import { shopDisplay } from "@/lib/store";
import { useCurrencyStore } from "@/stores/currencyStore";
import "./MarketplacePage.css";

const CATEGORY_LABELS: Record<AssetCategory, string> = {
  THREE_D_MODEL: "3D Model",
  IMAGE: "Image",
  VIDEO: "Video",
  SOUND_EFFECT: "Audio",
  FONT: "Font",
  ANIMATION: "Animation",
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extractFileName(fileUrl: string): string {
  const last = fileUrl.split("/").pop() ?? "file";
  return last.replace(/^\d+-/, "");
}

export default function AssetDetailPage() {
  return (
    <main className="overflow-x-clip min-h-[calc(100dvh-73px)] bg-background text-foreground">
      <AssetDetailPageContent />
    </main>
  );
}

function AssetDetailPageContent() {
  const { id } = useParams<{ id: string }>();
  const assetId = Number(id);
  const validId = Number.isSafeInteger(assetId) && assetId > 0;

  const {
    data: asset,
    isLoading,
    error,
    isFetching,
    refetch,
  } = usePublicAsset(validId ? assetId : null);

  if (!validId) {
    return (
      <StatusPanel title="Asset not found" description="We couldn’t find an asset at this address." className="catalog-content mt-8"
        actions={<Button asChild variant="outline"><Link to="/marketplace">Back to marketplace</Link></Button>}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="catalog-content py-8">
        <div className="grid gap-8 md:grid-cols-2">
          <div className="aspect-[4/3] w-full motion-safe:animate-pulse rounded-3xl bg-muted" />
          <div className="space-y-4">
            <div className="h-8 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
            <div className="h-6 w-1/3 animate-pulse rounded bg-muted" />
            <div className="h-24 w-full animate-pulse rounded bg-muted" />
          </div>
        </div>
      </div>
    );
  }

  if (!asset) {
    const notFound = isAxiosError(error) && error.response?.status === 404;
    return (
      <StatusPanel
        title={notFound ? "Asset not found" : "This asset couldn’t load"}
        description={notFound ? "This listing may have been removed." : "Try loading the listing again in a moment."}
        className="catalog-content mt-8"
        alert={!notFound}
        actions={<>
          {!notFound && <Button disabled={isFetching} onClick={() => void refetch()}>Try again</Button>}
          <Button asChild variant="outline"><Link to="/marketplace">Back to marketplace</Link></Button>
        </>}
      />
    );
  }

  return <AssetDetailContent key={asset.id} asset={asset} />;
}

type AssetData = NonNullable<ReturnType<typeof usePublicAsset>["data"]>;
type ReviewData = NonNullable<
  ReturnType<typeof useAssetReviews>["data"]
>["items"][number];

function AssetDetailContent({ asset }: { asset: AssetData }) {
  const shop = shopDisplay(asset.seller);
  const thumbnail = asset.files.find((f) => f.fileType.startsWith("image/"));
  const videoFile = asset.files.find((f) => f.fileType.startsWith("video/"));
  // The watermarked previewUrl is the source for a VIDEO listing. ANIMATION
  // uploads its video as a PREVIEW-purpose public file, so the backend skips
  // preview generation (previewUrl is null) — the file itself is the clip, so
  // fall back to fileUrl only when it's safe: a PREVIEW file is never the paid
  // ORIGINAL, so this can't leak the purchased download.
  const videoPreviewSrc =
    videoFile?.previewUrl ??
    (videoFile?.purpose === "PREVIEW" ? videoFile.fileUrl : null);
  const audioFile = asset.files.find((f) => f.fileType.startsWith("audio/"));
  // Reused source GLBs have a public preview copy; originals stay private.
  const glbFile = asset.files.find(f => f.purpose === "PREVIEW" && /\.glb(?:\?|$)/i.test(f.fileUrl))
    ?? asset.files.find(f => /\.glb(?:\?|$)/i.test(f.fileUrl) && !!f.previewUrl);
  const glbPreviewSrc = glbFile?.purpose === "PREVIEW" ? glbFile.fileUrl : glbFile?.previewUrl;
  const fontFile = asset.files.find(
    (f) =>
      f.fileType.startsWith("font/") ||
      f.fileType.includes("font") ||
      /\.(ttf|otf|woff2?|eot)$/i.test(f.fileUrl),
  );
  const isBlockchain = asset.listingType === "BLOCKCHAIN";
  const hasPersonal = asset.pricePersonal !== null;

  const [tier, setTier] = useState<LicenseType>(
    hasPersonal ? "PERSONAL" : "COMMERCIAL",
  );
  const displayCurrency = useCurrencyStore((s) => s.displayCurrency);

  const { data: related } = useRelatedAssets(asset.id);
  const relatedItems = related?.items ?? [];

  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.roles.includes("ADMIN") ?? false;
  const isGuest = !user;
  const canAddToCart = !isAdmin; // guests and buyers can; admins cannot
  const addToCart = useAddToCart();
  const [cartMessage, setCartMessage] = useState<{ text: string; inCart: boolean } | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareMessage("Link copied");
    } catch {
      setShareMessage("Could not copy link");
    }
  };

  const handleReportClick = () => {
    if (isAdmin) return;
    if (isGuest) {
      navigate("/login");
      return;
    }
    setReportOpen(true);
  };

  const handleAddToCart = () => {
    // Guest: save the intent and send them to log in. After login the app
    // auto-adds it and lands them on /cart (see useCartIntent).
    if (isGuest) {
      savePendingCartItem({ assetId: asset.id, licenseType: tier });
      navigate("/login");
      return;
    }

    setCartMessage(null);
    addToCart.mutate(
      { assetId: asset.id, licenseType: tier },
      {
        onSuccess: () => setCartMessage({ text: "Added to cart", inCart: true }),
        onError: (err) => {
          const status = (err as { response?: { status?: number } }).response
            ?.status;
          setCartMessage({
            text: status === 409 ? "Already in your cart" : "Could not add to cart",
            inCart: status === 409,
          });
        },
      },
    );
  };

  const fiatPrice =
    tier === "PERSONAL" ? asset.pricePersonal : asset.priceCommercial;

  return (
    <>
      <section className="catalog-hero" aria-labelledby="asset-title">
        <div className="catalog-content pt-4 pb-7 sm:pt-6 sm:pb-10">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <Link to="/marketplace" className="home-focus inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:underline max-[23rem]:capitalize">
              <ArrowLeft size={16} /><span><span className="max-[23rem]:sr-only">Back to </span>marketplace</span>
            </Link>
            <div className="flex items-center gap-2">
              <Button variant="outline" className="glass-surface home-focus size-11 rounded-full sm:w-auto sm:px-4" onClick={handleShare}>
                <Share2 /><span className="max-sm:sr-only">Share</span>
              </Button>
              {!isAdmin && (
                <Button variant="outline" className="glass-surface home-focus size-11 rounded-full sm:w-auto sm:px-4" onClick={handleReportClick}>
                  <Flag /><span className="max-sm:sr-only">Report asset</span>
                </Button>
              )}
            </div>
            {shareMessage && <p role="status" className="w-full text-right text-sm">{shareMessage}</p>}
          </div>
          <div className="grid items-center gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(24rem,1fr)] lg:gap-8 xl:gap-12">
            <div className="mx-auto aspect-[4/3] max-h-[65vh] w-full min-w-0 overflow-hidden rounded-3xl border border-white/80 bg-white/35 shadow-lg shadow-purple-950/5 max-lg:max-w-2xl [&_video]:object-contain">
              {asset.category === "THREE_D_MODEL" ? (
                glbPreviewSrc ? (
                  <ModelViewer key={glbPreviewSrc} src={glbPreviewSrc} alt={asset.title} poster={thumbnail?.previewUrl ?? thumbnail?.fileUrl} />
                ) : (
                  <ImageWithFallback src={thumbnail?.previewUrl ?? thumbnail?.fileUrl} alt={asset.title} className="size-full object-contain" fallback={<PreviewUnavailable />} />
                )
              ) : videoPreviewSrc ? (
                <MediaPreview key={videoPreviewSrc} kind="video" src={videoPreviewSrc} alt={asset.title} poster={thumbnail?.previewUrl ?? thumbnail?.fileUrl} />
              ) : fontFile?.previewUrl ? (
                <ImageWithFallback src={fontFile.previewUrl} alt={asset.title} className="size-full bg-card object-contain" fallback={<PreviewUnavailable />} />
              ) : audioFile?.previewUrl ? (
                <MediaPreview key={audioFile.previewUrl} kind="audio" src={audioFile.previewUrl} alt={asset.title} />
              ) : (
                <ImageWithFallback src={thumbnail?.previewUrl ?? thumbnail?.fileUrl} alt={asset.title} className="size-full object-contain" fallback={<PreviewUnavailable />} />
              )}
            </div>
            <aside className="glass-surface min-w-0 space-y-5 rounded-3xl border p-4 [--glass-opacity:78%] sm:p-7 max-[23rem]:space-y-4 max-[23rem]:p-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-brand-link">{CATEGORY_LABELS[asset.category]}</span>
                  {asset.isAiGenerated && <AiBadge />}
                  {asset.reviewCount > 0 ? (
                    <span className="inline-flex items-center gap-1.5">
                      <StarRating value={asset.averageRating} />
                      <a href="#reviews" className="home-focus hover:underline">
                        {asset.averageRating.toFixed(1)} ({asset.reviewCount} {asset.reviewCount === 1 ? "review" : "reviews"})
                      </a>
                    </span>
                  ) : <span>No reviews yet</span>}
                </div>
                <h1 id="asset-title" className="mt-3 text-3xl leading-tight font-bold tracking-[-0.04em] [overflow-wrap:anywhere] sm:text-4xl xl:text-[2.625rem]">
                  {asset.title}
                </h1>
                <Link to={`/stores/${asset.seller.userId}`} className="home-focus mt-3 inline-flex max-w-full items-center gap-2 rounded-full text-sm font-medium text-brand-link hover:underline">
                  <Avatar>
                    {shop.logoUrl && <AvatarImage src={shop.logoUrl} alt="" />}
                    <AvatarFallback className="bg-white text-brand-link">{shop.initial}</AvatarFallback>
                  </Avatar>
                  <span className="truncate">{shop.name}</span>
                  <ArrowUpRight className="size-4 shrink-0" />
                </Link>
              </div>

              {isBlockchain ? (
                <SolPurchasePanel asset={asset} />
              ) : (
                <LicenseOptions
                  label="Choose a license"
                  prices={{
                    PERSONAL: asset.pricePersonal === null ? null : formatPrice(asset.pricePersonal, asset.currency, displayCurrency),
                    COMMERCIAL: asset.priceCommercial === null ? null : formatPrice(asset.priceCommercial, asset.currency, displayCurrency),
                  }}
                  value={tier}
                  onChange={(license) => { setTier(license); setCartMessage(null); }}
                />
              )}
              {!isBlockchain && canAddToCart && (
                <div className="space-y-3">
                  <Button className="h-12 w-full rounded-full text-base font-semibold hover:bg-primary-hover" disabled={fiatPrice === null || addToCart.isPending} onClick={handleAddToCart}>
                    <ShoppingCart />{addToCart.isPending ? "Adding…" : "Add to cart"}
                  </Button>
                  {cartMessage && (
                    <p role="status" className="text-center text-sm">
                      {cartMessage.text}
                      {cartMessage.inCart && <Link className="home-focus ml-2 font-semibold text-brand-link hover:underline" to="/cart">View cart</Link>}
                    </p>
                  )}
                </div>
              )}
              <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Download size={16} /> Digital download
              </p>
              {!isAdmin && <ReportDialog assetId={asset.id} open={reportOpen} onOpenChange={setReportOpen} />}
            </aside>
          </div>
        </div>
      </section>

      <div className="catalog-content space-y-10 py-8 sm:py-10">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(24rem,1fr)] lg:gap-8 xl:gap-12">
          <section>
            <h2 className="mb-3 text-2xl font-bold tracking-tight">About this asset</h2>
            <p className="leading-7 whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">
              {asset.description || "The seller has not added a description yet."}
            </p>
          </section>
          <section className="min-w-0 rounded-[1.25rem] border border-border/60 bg-white p-5 shadow-xs sm:p-6">
            <h2 className="text-xl font-bold tracking-tight">Files included ({asset.files.length})</h2>
            {asset.files.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No files attached.</p>
            ) : (
              <>
                <ul className="mt-2 divide-y">
                  {asset.files.map((file) => (
                    <li key={file.id} className="flex items-center gap-3 py-3">
                      <FileText className="size-5 shrink-0 text-primary" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium" title={extractFileName(file.fileUrl)}>{extractFileName(file.fileUrl)}</p>
                        <p className="truncate text-xs text-muted-foreground">{file.fileType}</p>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">{formatFileSize(file.fileSize)}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">Files are available for download after purchase.</p>
              </>
            )}
          </section>
        </div>
        <ReviewsSection asset={asset} />
        {relatedItems.length > 0 && (
          <section>
            <h2 className="mb-5 text-2xl font-bold tracking-tight">Related assets</h2>
            <div className="market-grid">
              {relatedItems.map((item) => <AssetCard key={item.id} asset={item} variant="marketplace" />)}
            </div>
          </section>
        )}
      </div>
    </>
  );
}

function formatReviewDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function ReviewsSection({ asset }: { asset: AssetData }) {
  const { user } = useAuth();
  const { data, isLoading, isError, isFetching, refetch } = useAssetReviews(asset.id);
  const reviews = data?.items ?? [];
  const { heading, pageItems, pagination, resetPage } = useCollectionPage(reviews, 5);

  // The JWT carries the user id as `sub` (a string); review.userId/sellerId are numbers.
  const userId = user ? Number(user.sub) : null;
  const isSeller = userId === asset.sellerId;
  const { data: eligibility, isError: eligibilityError } = useReviewEligibility(asset.id, user?.sub);
  const canShowForm = eligibility?.canReview === true;
  const myReview =
    userId !== null ? (reviews.find((r) => r.userId === userId) ?? null) : null;

  // When the buyer already has a review, hide the form until they click "Edit"
  // on their own review — otherwise the form duplicates what's shown below.
  const [isEditing, setIsEditing] = useState(false);

  return (
    <div id="reviews" className="scroll-mt-24 border-t pt-8 [overflow-wrap:anywhere]">
      <h2 ref={heading} tabIndex={-1} className="mb-4 scroll-mt-24 text-2xl font-bold tracking-tight">
        Ratings &amp; reviews ({asset.reviewCount})
      </h2>

      {canShowForm && (!myReview || isEditing) && (
        <ReviewForm
          assetId={asset.id}
          existingReview={myReview}
          onCreated={resetPage}
          onClose={() => setIsEditing(false)}
        />
      )}

      {eligibilityError && !isSeller && <p className="mb-5 text-sm text-muted-foreground">Review eligibility couldn’t be checked.</p>}
      {!canShowForm && !isSeller && !eligibilityError && (
        <p className="mb-5 text-sm text-muted-foreground">
          Purchase this asset to share your rating and review.
        </p>
      )}
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading reviews…</p>
      ) : isError && !data ? (
        <div role="alert" className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <p>Reviews couldn’t load.</p>
          <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>Try again</Button>
        </div>
      ) : reviews.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No reviews yet. Be the first to review this asset.
        </p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {pageItems.map((review) => (
            <li
              key={review.id}
              className="flex min-w-0 gap-3 rounded-2xl border border-border/60 bg-white p-5 shadow-xs"
            >
              <Avatar size="sm">
                {review.user.avatarUrl && (
                  <AvatarImage
                    src={review.user.avatarUrl}
                    alt={review.user.name}
                  />
                )}
                <AvatarFallback>
                  {review.user.name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">
                    {review.user.name}
                  </span>
                  <StarRating value={review.rating} size={14} />
                  <span className="text-xs text-muted-foreground">
                    {formatReviewDate(review.createdAt)}
                  </span>
                  {review.id === myReview?.id && !isEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditing(true);
                        heading.current?.scrollIntoView({ block: "start" });
                      }}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Edit
                    </button>
                  )}
                </div>
                {review.comment && (
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                    {review.comment}
                  </p>
                )}
                <SellerReply
                  review={review}
                  canReply={isSeller && !!user?.roles.includes("SELLER")}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination title="Reviews" {...pagination} />
    </div>
  );
}

function ReviewForm({
  assetId,
  existingReview,
  onCreated,
  onClose,
}: {
  assetId: number;
  existingReview: ReviewData | null;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [rating, setRating] = useState<number>(existingReview?.rating ?? 0);
  const [comment, setComment] = useState<string>(existingReview?.comment ?? "");
  const [message, setMessage] = useState<string | null>(null);

  const submit = useSubmitReview();
  const remove = useDeleteReview();
  const isEditing = existingReview !== null;

  const handleSubmit = (e: { preventDefault: () => void }) => {
    e.preventDefault();
    if (rating < 1) {
      setMessage("Please select a rating.");
      return;
    }
    setMessage(null);
    submit.mutate(
      { assetId, payload: { rating, comment: comment.trim() || undefined } },
      {
        onSuccess: () => {
          setMessage(isEditing ? "Review updated" : "Review submitted");
          if (isEditing) onClose();
          else onCreated();
        },
        onError: (err) => {
          const status = (err as { response?: { status?: number } }).response
            ?.status;
          setMessage(
            status === 403
              ? "Only buyers who purchased this asset can leave a review."
              : "Could not submit review.",
          );
        },
      },
    );
  };

  const handleDelete = () => {
    setMessage(null);
    remove.mutate(assetId, {
      onSuccess: () => {
        setRating(0);
        setComment("");
        setMessage("Review removed");
        onClose();
      },
      onError: () => setMessage("Could not remove review."),
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mb-6 space-y-4 rounded-2xl border border-border/60 bg-white p-5"
    >
      <p className="text-sm font-medium">
        {isEditing ? "Edit your review" : "Write a review"}
      </p>
      <StarRating value={rating} size={24} onChange={setRating} />
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Share what you think about this asset (optional)"
        rows={3}
        className="w-full resize-none rounded-md border bg-background px-3 py-2 text-sm"
      />
      <div className="flex flex-wrap items-center gap-2 [&>button]:h-11 [&>button]:rounded-full [&>button]:px-4">
        <Button type="submit" disabled={submit.isPending}>
          {submit.isPending
            ? "Saving…"
            : isEditing
              ? "Update review"
              : "Submit review"}
        </Button>
        {isEditing && (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={remove.isPending}
              onClick={handleDelete}
            >
              {remove.isPending ? "Removing…" : "Delete"}
            </Button>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          </>
        )}
      </div>
      {message && <p className="text-xs text-muted-foreground">{message}</p>}
    </form>
  );
}

function SellerReply({
  review,
  canReply,
}: {
  review: ReviewData;
  canReply: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [reply, setReply] = useState(review.sellerReply ?? "");
  const mutation = useSellerReply();
  return (
    <div className="pt-3">
      {review.sellerReply && (
        <div className="rounded-lg bg-muted/70 p-3">
          <p className="mb-1 text-xs font-semibold">Seller reply</p>
          <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
            {review.sellerReply}
          </p>
          {review.sellerReplyUpdatedAt && (
            <p className="mt-2 text-[10px] text-muted-foreground">
              Updated {formatReviewDate(review.sellerReplyUpdatedAt)}
            </p>
          )}
        </div>
      )}
      {canReply &&
        (editing ? (
          <form
            className="mt-3 space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              mutation.mutate(
                { assetId: review.assetId, reviewId: review.id, reply },
                { onSuccess: () => setEditing(false) },
              );
            }}
          >
            <label
              className="text-xs font-medium"
              htmlFor={`reply-${review.id}`}
            >
              Your reply
            </label>
            <textarea
              id={`reply-${review.id}`}
              value={reply}
              onChange={(event) => setReply(event.target.value)}
              maxLength={2000}
              required
              rows={3}
              className="w-full rounded-lg border bg-background p-3 text-sm"
            />
            <div className="flex gap-2">
              <Button
                type="submit"
                size="sm"
                disabled={!reply.trim() || mutation.isPending}
              >
                {mutation.isPending ? "Saving…" : "Save reply"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setEditing(false)}
              >
                Cancel
              </Button>
            </div>
            {mutation.isError && (
              <p role="alert" className="text-xs text-destructive">
                Could not save your reply. Please try again.
              </p>
            )}
          </form>
        ) : (
          <button
            type="button"
            className="mt-2 text-xs font-medium text-primary hover:underline"
            onClick={() => {
              setReply(review.sellerReply ?? "");
              mutation.reset();
              setEditing(true);
            }}
          >
            {review.sellerReply ? "Edit reply" : "Reply to review"}
          </button>
        ))}
    </div>
  );
}
