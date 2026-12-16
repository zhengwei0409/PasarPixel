import { Check } from "lucide-react";
import type { LicenseType } from "@/types/cart";

type LicenseOptionsProps = {
    label: string;
    prices: Record<LicenseType, string | null>;
    value: LicenseType;
    onChange: (tier: LicenseType) => void;
    disabled?: boolean;
};

export default function LicenseOptions({ label, prices, value, onChange, disabled }: LicenseOptionsProps) {
    return (
        <div className="space-y-3" role="group" aria-label={label}>
            {(["PERSONAL", "COMMERCIAL"] as const).map((license) => {
                const price = prices[license];
                const selected = value === license && price !== null;
                return (
                    <button
                        key={license}
                        type="button"
                        aria-pressed={selected}
                        disabled={disabled || price === null}
                        onClick={() => onChange(license)}
                        className="home-focus flex w-full cursor-pointer flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border border-border bg-white px-3 py-3 text-left enabled:hover:border-primary disabled:cursor-not-allowed disabled:opacity-60 aria-pressed:border-primary aria-pressed:bg-muted/60 aria-pressed:ring-1 aria-pressed:ring-primary sm:px-4"
                    >
                        <span className="flex flex-1 items-center gap-2 max-[23rem]:gap-1.5">
                            <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full border ${selected ? "border-primary bg-primary text-white" : "border-control"}`}>
                                {selected && <Check size={14} strokeWidth={3} />}
                            </span>
                            <span>
                                <span className="block text-sm font-semibold max-[23rem]:text-[13px]">{license === "PERSONAL" ? "Personal license" : "Commercial license"}</span>
                                <span className="block text-xs leading-5 text-muted-foreground max-[23rem]:sr-only">{license === "PERSONAL" ? "For personal projects" : "For commercial projects"}</span>
                            </span>
                        </span>
                        <span className="ml-auto max-w-full shrink-0 text-right font-bold tabular-nums [overflow-wrap:anywhere] max-[23rem]:text-sm sm:text-lg">
                            {price ?? "Unavailable"}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
