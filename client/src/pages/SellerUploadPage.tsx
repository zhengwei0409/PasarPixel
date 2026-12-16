import { useRef, useState } from "react";
import { Eye } from "lucide-react";
import AccountHeader from "@/components/layout/AccountHeader";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "../components/ui/tabs";
import { useAsset, useSubmitForReview } from "../hooks/useAsset";
import UploadReviewStep from "../components/marketplace/UploadReviewStep";
import UploadDetailsStep from "../components/marketplace/UploadDetailsStep";
import UploadSpecificationsStep from "../components/marketplace/UploadSpecificationsStep";
import UploadPricingStep from "../components/marketplace/UploadPricingStep";
import { Button } from "@/components/ui/button";
import { StatusPanel } from "@/components/ui/status-panel";
import { getErrorMessage } from "../lib/errors";

const steps = [
    { value: "details", label: "Details & files" },
    { value: "specifications", label: "Specifications" },
    { value: "pricing", label: "Pricing" },
    { value: "submit", label: "Preview" },
] as const;

type TabValue = (typeof steps)[number]["value"];
const listingsLink = { to: "/seller/listings", label: "My listings" };

export default function SellerUploadPage() {
    const params = useParams<{ assetId?: string }>();
    const navigate = useNavigate();
    const urlAssetId = params.assetId ? Number(params.assetId) : null;
    const validDraftId = urlAssetId !== null && Number.isSafeInteger(urlAssetId) && urlAssetId > 0;

    const {
        data: asset,
        isLoading: assetLoading,
        error: assetError,
        isFetching: draftFetching,
        refetch: refetchDraft,
    } = useAsset(validDraftId ? urlAssetId : null);
    const {
        mutate: submit,
        isPending: isSubmitting,
        error: submitError,
    } = useSubmitForReview();

    const [tab, setTab] = useState<TabValue>("details");
    const [draftSaved, setDraftSaved] = useState(false);
    const stepBar = useRef<HTMLDivElement>(null);

    function showStep(next: TabValue) {
        setTab(next);
        stepBar.current?.scrollIntoView({ block: "nearest" });
    }

    if (validDraftId && assetLoading) {
        return <main className="catalog-content py-6 sm:py-8"><p role="status" className="text-muted-foreground">Loading draft…</p></main>;
    }

    if (params.assetId && !asset) {
        return (
            <main className="catalog-content py-6 sm:py-8">
                <StatusPanel title={validDraftId ? "Draft unavailable" : "Draft not found"}
                    description={assetError ? getErrorMessage(assetError, "We couldn’t load this draft.") : "Check My Listings for your current drafts."}
                    actions={<>
                        {validDraftId && <Button className="h-11 rounded-full px-5" disabled={draftFetching} onClick={() => void refetchDraft()}>Try again</Button>}
                        <Button asChild variant="outline" className="h-11 rounded-full px-5 font-semibold text-brand-link"><Link to="/seller/listings">Back to My Listings</Link></Button>
                    </>}
                />
            </main>
        );
    }

    if (urlAssetId && asset && asset.status !== "DRAFT") {
        return (
            <main className="catalog-content py-6 sm:py-8">
                <StatusPanel title="This draft can’t be edited"
                    description={`Current listing status: ${asset.status.replaceAll("_", " ").toLowerCase()}.`}
                    actions={<Button asChild variant="outline" className="h-11 rounded-full px-5 font-semibold text-brand-link"><Link to="/seller/listings">Back to My Listings</Link></Button>}
                />
            </main>
        );
    }

    const hasAsset = !!urlAssetId && !!asset;

    return (
        <main className="min-h-[calc(100dvh-73px)]">
            <Tabs value={tab} onValueChange={(v) => setTab(v as TabValue)} className="gap-0">
                <AccountHeader
                    title={urlAssetId ? "Edit your asset" : "Upload an asset"}
                    back={listingsLink}
                >
                    <TabsList ref={stepBar} aria-label="Upload steps" className="glass-surface mt-6 scroll-mt-24 grid w-full grid-cols-2 gap-1 rounded-3xl border p-1.5 group-data-horizontal/tabs:h-auto md:grid-cols-4 md:rounded-full">
                        {steps.map(({ value, label }, index) => (
                            <TabsTrigger
                                key={value}
                                value={value}
                                disabled={value !== "details" && !hasAsset}
                                className="h-auto min-h-12 cursor-pointer gap-2 rounded-full px-1 font-semibold text-muted-foreground hover:bg-white/50 data-active:bg-primary data-active:text-white disabled:opacity-70 max-[24rem]:flex-col max-[24rem]:gap-1 max-[24rem]:py-2 sm:text-base"
                            >
                                <span className={`grid size-6 shrink-0 place-items-center rounded-full text-sm ${tab === value ? "bg-white/20" : "bg-white/75 text-brand-link"}`}>
                                    {value === "submit" ? <Eye aria-hidden="true" /> : index + 1}
                                </span>
                                {label}
                            </TabsTrigger>
                        ))}
                    </TabsList>
                </AccountHeader>
                <div className="catalog-content py-6 sm:py-8">
                    <TabsContent value="details" className="text-base">
                        {draftSaved && (
                            <p
                                role="status"
                                className="mb-6 rounded-xl border border-border bg-muted p-3 text-sm text-brand-link"
                            >
                                Draft saved. You can return to it from My
                                Listings.
                            </p>
                        )}
                        <UploadDetailsStep
                            key={asset?.id ?? "new"}
                            asset={asset}
                            onSaved={(assetId, next) => {
                                setDraftSaved(!next);
                                if (!urlAssetId)
                                    navigate(`/seller/upload/${assetId}`, {
                                        replace: true,
                                    });
                                if (next) showStep("specifications");
                            }}
                        />
                    </TabsContent>

                    <TabsContent
                        value="specifications"
                        forceMount
                        className="text-base data-[state=inactive]:hidden"
                    >
                        {asset && (
                            <UploadSpecificationsStep
                                key={`${asset.id}-${asset.category}`}
                                asset={asset}
                                onBack={() => showStep("details")}
                                onNext={() => showStep("pricing")}
                            />
                        )}
                    </TabsContent>
                    <TabsContent
                        value="pricing"
                        forceMount
                        className="text-base data-[state=inactive]:hidden"
                    >
                        {asset && (
                            <UploadPricingStep
                                key={asset.id}
                                asset={asset}
                                onBack={() => showStep("specifications")}
                                onNext={() => showStep("submit")}
                            />
                        )}
                    </TabsContent>

                    <TabsContent value="submit" className="text-base">
                        {asset && (
                            <UploadReviewStep
                                asset={asset}
                                onEdit={showStep}
                                isSubmitting={isSubmitting}
                                submitError={submitError}
                                onSubmit={() =>
                                    submit(asset.id, {
                                        onSuccess: () =>
                                            navigate("/seller/listings"),
                                    })
                                }
                            />
                        )}
                    </TabsContent>
                </div>
            </Tabs>
        </main>
    );
}
