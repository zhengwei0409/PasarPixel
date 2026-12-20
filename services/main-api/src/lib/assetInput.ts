import { Prisma, AssetCategory, ListingType, Currency } from "@pasarpixel/main-client";
import { parseSolLamports } from "../../../../shared/utils/solPrice";

export const MAX_FILE_SIZE = 100 * 1024 * 1024;
export const MAX_TOTAL_SIZE = 500 * 1024 * 1024;

export const VALID_CATEGORIES: AssetCategory[] = [
    "THREE_D_MODEL",
    "IMAGE",
    "VIDEO",
    "SOUND_EFFECT",
    "FONT",
    "ANIMATION",
];

export const VALID_LISTING_TYPES: ListingType[] = ["TRADITIONAL", "BLOCKCHAIN"];

export function audioTypeError(category: string, audioType: unknown): string | null {
    if (audioType === undefined || audioType === null) {
        return category === "SOUND_EFFECT" ? "Choose MUSIC or SOUND_EFFECT for audio assets" : null;
    }
    if (category !== "SOUND_EFFECT") return "audioType is only available for audio assets";
    if (audioType !== "MUSIC" && audioType !== "SOUND_EFFECT") return "audioType must be MUSIC or SOUND_EFFECT";
    return null;
}

const VALID_CURRENCIES: Currency[] = ["USD", "MYR"];

type PricingInput = {
    pricePersonal?: unknown;
    priceCommercial?: unknown;
    priceSol?: unknown;
    priceSolPersonal?: unknown;
    priceSolCommercial?: unknown;
    currency?: unknown;
};

export type PricingFields = {
    pricePersonal: Prisma.Decimal | null;
    priceCommercial: Prisma.Decimal | null;
    priceSol: Prisma.Decimal | null;
    priceSolPersonal: Prisma.Decimal | null;
    priceSolCommercial: Prisma.Decimal | null;
    currency: Currency;
};

function parsePrice(value: unknown, field: string): Prisma.Decimal | null | string {
    if (value === undefined || value === null || value === "") return null;
    const n = typeof value === "number" ? value : parseFloat(String(value));
    if (isNaN(n) || n < 0) return `${field} must be a non-negative number`;
    return new Prisma.Decimal(n);
}

export function validatePricing(
    input: PricingInput,
    listingType: ListingType,
): { ok: true; data: PricingFields } | { ok: false; error: string } {
    const personal = parsePrice(input.pricePersonal, "pricePersonal");
    if (typeof personal === "string") return { ok: false, error: personal };
    const commercial = parsePrice(input.priceCommercial, "priceCommercial");
    if (typeof commercial === "string") return { ok: false, error: commercial };
    let sol = parsePrice(input.priceSol, "priceSol");
    if (typeof sol === "string") return { ok: false, error: sol };
    let solPersonal: Prisma.Decimal | null = null;
    let solCommercial: Prisma.Decimal | null = null;
    if (input.priceSolPersonal !== undefined || input.priceSolCommercial !== undefined) {
        try {
            const p = parseSolLamports(input.priceSolPersonal);
            const c = parseSolLamports(input.priceSolCommercial);
            solPersonal = p === null ? null : new Prisma.Decimal(p.toString()).div(1_000_000_000);
            solCommercial = c === null ? null : new Prisma.Decimal(c.toString()).div(1_000_000_000);
            sol = solPersonal === null ? solCommercial : solCommercial === null ? solPersonal : Prisma.Decimal.min(solPersonal, solCommercial);
        } catch (error) { return { ok: false, error: (error as Error).message }; }
    }

    let currency: Currency = "USD";
    if (input.currency !== undefined && input.currency !== null) {
        if (!VALID_CURRENCIES.includes(input.currency as Currency)) {
            return { ok: false, error: `currency must be one of: ${VALID_CURRENCIES.join(", ")}` };
        }
        currency = input.currency as Currency;
    }

    if (listingType === "BLOCKCHAIN") {
        if (personal !== null || commercial !== null) {
            return { ok: false, error: "Blockchain listings cannot set fiat prices" };
        }
    } else {
        if (sol !== null || solPersonal !== null || solCommercial !== null) {
            return { ok: false, error: "Traditional listings cannot set SOL price" };
        }
    }

    return {
        ok: true,
        data: {
            pricePersonal: personal,
            priceCommercial: commercial,
            priceSol: sol,
            priceSolPersonal: solPersonal,
            priceSolCommercial: solCommercial,
            currency,
        },
    };
}
