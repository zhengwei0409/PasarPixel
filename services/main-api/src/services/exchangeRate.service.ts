import { ServiceError } from "../../../../shared/utils/serviceError";
import { getRate } from "../lib/currency";

export function exchangeRateService(rateProvider = getRate) {
    // Public endpoint. Returns the current rate so the frontend can convert prices
    // for display using a real rate instead of a hardcoded fallback.
    async function getExchangeRate({ from, to }: { from: string; to: string }) {
        try {
            const rate = await rateProvider(from, to);
            return { from, to, rate };
        } catch {
            throw new ServiceError(502, { error: "Failed to fetch exchange rate" });
        }
    }

    return {
        getExchangeRate,
    };
}
