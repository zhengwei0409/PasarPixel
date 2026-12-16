import { useState } from "react";
import {
    ArrowLeft,
    ArrowRight,
    Building2,
    Check,
    Link2,
    Loader2,
    UserRound,
} from "lucide-react";
import { useUpdateAsset } from "../../hooks/useAsset";
import { getErrorMessage } from "../../lib/errors";
import { solPriceInput } from "../../lib/price";
import type { AssetWithFiles, Currency, ListingType } from "../../types/asset";
import { parseSolLamports } from "../../../../shared/utils/solPrice";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "../ui/select";

export default function UploadPricingStep({
    asset,
    onBack,
    onNext,
}: {
    asset: AssetWithFiles;
    onBack: () => void;
    onNext: () => void;
}) {
    const update = useUpdateAsset();
    const [listingType, setListingType] = useState<ListingType>(
        asset.listingType,
    );
    const [currency, setCurrency] = useState<Currency>(asset.currency ?? "MYR");
    const [prices, setPrices] = useState({
        pricePersonal: asset.pricePersonal ?? "",
        priceCommercial: asset.priceCommercial ?? "",
    });
    const [error, setError] = useState("");
    const [solPrices, setSolPrices] = useState({ personal: solPriceInput(asset.priceSolPersonal), commercial: solPriceInput(asset.priceSolCommercial) });
    const [saved, setSaved] = useState(false);
    const traditional = listingType === "TRADITIONAL";
    const dirty = () => {
        setError("");
        setSaved(false);
    };

    const save = async (next: boolean) => {
        dirty();
        const personal =
            prices.pricePersonal.trim() === ""
                ? null
                : Number(prices.pricePersonal);
        const commercial =
            prices.priceCommercial.trim() === ""
                ? null
                : Number(prices.priceCommercial);
        if (
            traditional &&
            [personal, commercial].some(
                (value) =>
                    value !== null && (!Number.isFinite(value) || value < 0),
            )
        ) {
            setError("Enter a valid price of 0 or more.");
            return;
        }
        if (next && traditional && personal === null && commercial === null) {
            setError(
                "Set a Personal or Commercial license price before continuing. Use 0 for a free license.",
            );
            return;
        }
        if (!traditional) {
            try {
                const tiers = [parseSolLamports(solPrices.personal), parseSolLamports(solPrices.commercial)];
                if (next && tiers.every(price => price === null)) throw new Error("Set at least one SOL license price before continuing.");
            } catch (error) { setError((error as Error).message); return; }
        }
        try {
            await update.mutateAsync({
                assetId: asset.id,
                payload: {
                    listingType,
                    currency,
                    pricePersonal: traditional ? personal : null,
                    priceCommercial: traditional ? commercial : null,
                    priceSol: null,
                    priceSolPersonal: traditional ? null : solPrices.personal.trim() || null,
                    priceSolCommercial: traditional ? null : solPrices.commercial.trim() || null,
                },
            });
            setSaved(true);
            if (next) onNext();
        } catch (err) {
            setError(getErrorMessage(err));
        }
    };

    return (
        <section className="rounded-3xl border bg-white p-5 shadow-xs sm:p-7" aria-labelledby="pricing-heading">
            <h2 id="pricing-heading" className="mb-6 text-2xl font-bold tracking-tight">Pricing &amp; licensing</h2>
            <form
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();
                    void save(true);
                }}
                className="space-y-8"
            >
                <fieldset
                    disabled={update.isPending}
                    className="min-w-0 space-y-6 disabled:opacity-70"
                >
                    <fieldset className="min-w-0">
                        <legend className="mb-3 text-lg font-semibold">
                            License type
                        </legend>
                        <div className="grid gap-4 sm:grid-cols-2">
                            {(
                                [
                                    {
                                        value: "TRADITIONAL",
                                        title: "Traditional",
                                        description:
                                            "Offer Personal and Commercial licenses.",
                                        icon: UserRound,
                                    },
                                    {
                                        value: "BLOCKCHAIN",
                                        title: "Blockchain",
                                        description:
                                            "Create a seller Master NFT on Solana Devnet after approval.",
                                        icon: Link2,
                                    },
                                ] as const
                            ).map((option) => (
                                <label
                                    key={option.value}
                                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 sm:p-5 transition-colors ${listingType === option.value ? "border-primary bg-muted/55" : "border-border bg-white hover:border-brand-lavender"}`}
                                >
                                    <input
                                        type="radio"
                                        name="license-type"
                                        value={option.value}
                                        checked={listingType === option.value}
                                        onChange={() => {
                                            dirty();
                                            setListingType(option.value);
                                        }}
                                        className="mt-1 size-4 shrink-0 accent-primary"
                                    />
                                    <span className="flex-1">
                                        <span className="flex items-center gap-2 font-semibold">
                                            <option.icon
                                                className="size-4 text-brand-link"
                                                aria-hidden="true"
                                            />
                                            {option.title}
                                        </span>
                                        <span className="mt-2 block text-sm text-muted-foreground">
                                            {option.description}
                                        </span>
                                    </span>
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-muted/40 p-4 sm:p-5">
                        <div>
                            <Label
                                htmlFor={traditional ? "pricing-currency" : undefined}
                                className="text-base font-semibold"
                            >
                                Pricing currency
                            </Label>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Applies to both license prices.
                            </p>
                        </div>
                        {traditional ? (
                            <Select
                                disabled={update.isPending}
                                value={currency}
                                onValueChange={(value) => {
                                    dirty();
                                    setCurrency(value as Currency);
                                }}
                            >
                                <SelectTrigger
                                    id="pricing-currency"
                                    className="h-12 data-[size=default]:h-12 min-w-36 gap-4 rounded-xl border-border bg-white px-4 font-medium shadow-none"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="USD">
                                        USD ($)
                                    </SelectItem>
                                    <SelectItem value="MYR">
                                        MYR (RM)
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        ) : (
                            <span className="flex h-12 min-w-36 items-center rounded-xl border border-border bg-white px-4 font-medium">
                                SOL
                            </span>
                        )}
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                        {(
                            [
                                {
                                    field: "pricePersonal",
                                    solField: "personal",
                                    title: "Personal license",
                                    description:
                                        "Set a price for personal projects.",
                                    icon: UserRound,
                                },
                                {
                                    field: "priceCommercial",
                                    solField: "commercial",
                                    title: "Commercial license",
                                    description:
                                        "Set a price for commercial projects.",
                                    icon: Building2,
                                },
                            ] as const
                        ).map((tier) => (
                            <div
                                key={tier.field}
                                className="flex min-w-0 flex-col rounded-2xl border bg-white p-4 sm:p-6"
                            >
                                <h3 className="flex items-center gap-3 text-lg font-semibold">
                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-brand-link">
                                        <tier.icon
                                            className="size-5"
                                            aria-hidden="true"
                                        />
                                    </span>
                                    {tier.title}
                                </h3>
                                <p className="mb-5 mt-3 flex-1 text-sm text-muted-foreground">
                                    {tier.description}
                                </p>
                                <Label
                                    htmlFor={`pricing-${tier.field}`}
                                    className="mb-2 block text-sm font-semibold text-brand-link"
                                >
                                    PRICE ({traditional ? currency : "SOL"})
                                </Label>
                                <div className="relative">
                                    <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-sm font-semibold text-brand-link">
                                        {!traditional
                                            ? "SOL"
                                            : currency === "USD"
                                            ? "$"
                                            : "RM"}
                                    </span>
                                    <Input
                                        id={`pricing-${tier.field}`}
                                        type={traditional ? "number" : "text"}
                                        min="0"
                                        step="any"
                                        inputMode="decimal"
                                        placeholder="Enter price"
                                        value={traditional ? prices[tier.field] : solPrices[tier.solField]}
                                        aria-describedby="pricing-help"
                                        className="h-12 rounded-xl border-control/60 bg-white pl-14 shadow-none md:text-base"
                                        onChange={(event) => {
                                            dirty();
                                            if (traditional) {
                                                setPrices((previous) => ({
                                                    ...previous,
                                                    [tier.field]: event.target.value,
                                                }));
                                            } else {
                                                setSolPrices((previous) => ({
                                                    ...previous,
                                                    [tier.solField]: event.target.value,
                                                }));
                                            }
                                        }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                    <p
                        id="pricing-help"
                        className="text-sm text-muted-foreground"
                    >
                        {traditional
                            ? "Enter 0 for a free license. Leave a price blank to keep that license unavailable. At least one price is required to continue."
                            : "Use a positive amount with up to 9 decimal places. Leave a price blank to keep that license unavailable. At least one price is required to continue."}
                    </p>
                    {!traditional && (
                        <div className="space-y-2 text-sm text-muted-foreground">
                            <p>After approval, mint your Master NFT from My Listings. Buyer checkout will be available in a later update.</p>
                            {asset.priceSol && !asset.priceSolPersonal && !asset.priceSolCommercial && (
                                <p>Your previous SOL price was {asset.priceSol}. Choose which license tier it applies to.</p>
                            )}
                        </div>
                    )}
                </fieldset>
                {error && (
                    <p
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                    >
                        {error}
                    </p>
                )}
                {saved && (
                    <p
                        role="status"
                        className="flex items-center gap-2 text-sm text-brand-link"
                    >
                        <Check className="size-4" aria-hidden="true" />
                        License and pricing saved.
                    </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5 max-sm:flex-col max-sm:items-stretch">
                    <Button
                        type="button"
                        variant="ghost"
                        disabled={update.isPending}
                        className="h-12 rounded-full px-4 text-base font-semibold text-brand-link"
                        onClick={onBack}
                    >
                        <ArrowLeft className="size-4" />
                        Back
                    </Button>
                    <div className="flex gap-3 max-sm:flex-col">
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={update.isPending}
                            className="h-12 rounded-full px-5 text-base font-semibold hover:bg-brand-lavender/50"
                            onClick={() => void save(false)}
                        >
                            <Check className="size-4" />
                            Save draft
                        </Button>
                        <Button
                            type="submit"
                            disabled={update.isPending}
                            className="min-h-12 h-auto rounded-full px-6 py-2 text-base font-semibold whitespace-normal hover:bg-primary-hover"
                        >
                            {update.isPending ? (
                                <>
                                    <Loader2 className="size-4 animate-spin" />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    Preview & review
                                    <ArrowRight className="size-4" />
                                </>
                            )}
                        </Button>
                    </div>
                </div>
            </form>
        </section>
    );
}
