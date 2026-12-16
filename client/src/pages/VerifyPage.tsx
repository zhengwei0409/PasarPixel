import { ArrowUpRight, CircleAlert, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { useVerifyLicense } from "../hooks/useOrders";

const schema = z.object({
    licenseKey: z.string().trim().min(1, "Enter a license key"),
});

type VerifyForm = z.infer<typeof schema>;

// FR-3.5: public page. Anyone (no login) can verify that a license key is
// genuine and see the non-sensitive details tied to it.
export default function VerifyPage() {
    const { mutate, data, isPending, isError, reset } = useVerifyLicense();

    const { register, handleSubmit, formState: { errors } } = useForm<VerifyForm>({
        resolver: zodResolver(schema),
    });

    return (
        <main className="catalog-hero flex min-h-[calc(100dvh-73px)] items-center py-12 sm:py-16">
            <section aria-labelledby="verify-heading" className="home-content flex min-w-0 flex-col items-center">
                <div className="glass-surface mb-7 grid size-20 place-items-center rounded-3xl border text-primary">
                    <ShieldCheck size={44} strokeWidth={1.75} aria-hidden="true" />
                </div>
                <h1 id="verify-heading" className="text-center text-[clamp(2.125rem,5.4vw,4.75rem)] leading-[1.05] font-bold tracking-[-0.045em] text-balance">
                    Verify your <span className="text-primary">license.</span>
                </h1>
                <p id="license-key-hint" className="mt-4 max-w-xl text-center text-base leading-6 text-balance text-muted-foreground">
                    Enter the key from your license certificate. No account needed.
                </p>
                <form onSubmit={handleSubmit((d) => mutate(d.licenseKey))} className="mt-8 w-full max-w-2xl" aria-busy={isPending}>
                    <Label htmlFor="license-key" className="sr-only">License key</Label>
                    <div className="glass-surface flex flex-col gap-2 rounded-3xl border p-2 sm:flex-row sm:items-center sm:rounded-full sm:pl-4">
                        <div className="relative min-w-0 flex-1">
                            <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-brand-link" aria-hidden="true" />
                            <Input
                                {...register("licenseKey", { onChange: () => reset() })}
                                id="license-key"
                                placeholder="Paste your license key"
                                autoComplete="off"
                                autoCapitalize="none"
                                spellCheck={false}
                                disabled={isPending}
                                aria-invalid={!!errors.licenseKey}
                                aria-describedby={errors.licenseKey ? "license-key-error" : "license-key-hint"}
                                className="h-12 rounded-full border-transparent pl-11 shadow-none focus-visible:ring-ring/25 md:text-base"
                            />
                        </div>
                        <Button type="submit" className="home-focus h-12 rounded-full px-6 text-base font-semibold hover:bg-primary-hover" disabled={isPending}>
                            {isPending && <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
                            {isPending ? "Verifying…" : "Verify license"}
                        </Button>
                    </div>
                    {errors.licenseKey && <p id="license-key-error" role="alert" className="mt-3 text-center text-sm font-medium text-red-900">{errors.licenseKey.message}</p>}
                </form>
                <div className="w-full max-w-2xl" aria-live="polite" aria-atomic="true">
                    {isError && (
                        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
                            <CircleAlert className="mt-0.5 size-4 shrink-0 text-red-700" aria-hidden="true" />
                            <div className="space-y-1">
                                <p className="text-sm font-medium text-red-800">Unable to verify</p>
                                <p className="text-sm leading-5 text-red-700">The verification service couldn’t respond. Try again in a moment.</p>
                            </div>
                        </div>
                    )}

                    {data && !isPending && !isError && !data.valid && (
                        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
                            <CircleAlert className="mt-0.5 size-4 shrink-0 text-red-700" aria-hidden="true" />
                            <div className="space-y-1">
                                <p className="text-sm font-medium text-red-800">License not found</p>
                                <p className="text-sm leading-5 text-red-700">This key doesn’t match a completed purchase. Check the key and try again.</p>
                            </div>
                        </div>
                    )}

                    {data && !isPending && !isError && data.valid && (
                        <div className="glass-surface mt-6 rounded-3xl border p-5 [--glass-opacity:80%] sm:p-7">
                            <div className="flex items-start gap-3 border-b border-border pb-4">
                                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand-link" aria-hidden="true" />
                                <div>
                                    <p className="text-sm font-semibold text-foreground">Verified license</p>
                                    <p className="mt-1 text-sm leading-5 text-muted-foreground">This asset is a genuine PasarPixel purchase.</p>
                                </div>
                            </div>
                            <dl className="mt-4 space-y-3 text-sm">
                                {[
                                    ["Asset", data.assetTitle],
                                    ["Seller", data.sellerName],
                                    ["License", data.licenseType === "COMMERCIAL" ? "Commercial" : "Personal"],
                                    ["Purchased", new Date(data.purchasedAt).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" })],
                                ].map(([label, value]) => (
                                    <div key={label} className="grid grid-cols-[5rem_minmax(0,1fr)] gap-4">
                                        <dt className="text-muted-foreground">{label}</dt>
                                        <dd className="text-right font-semibold text-foreground [overflow-wrap:anywhere]">{value}</dd>
                                    </div>
                                ))}
                            </dl>
                            {data.purchaseVerified && <div className="mt-4 space-y-2 border-t border-border pt-4 text-xs">
                                <p>On-chain purchase verified · Solana Devnet</p>
                                <p>Current platform download access: {data.currentAccess ? "Available" : "Restricted"}</p>
                                {data.licenseAssetAddress && <a className="home-focus block text-sm font-semibold text-brand-link hover:underline" href={`https://explorer.solana.com/address/${data.licenseAssetAddress}?cluster=devnet`} target="_blank" rel="noreferrer">View License NFT</a>}
                                {data.masterAssetAddress && <a className="home-focus block text-sm font-semibold text-brand-link hover:underline" href={`https://explorer.solana.com/address/${data.masterAssetAddress}?cluster=devnet`} target="_blank" rel="noreferrer">View Master NFT</a>}
                            </div>}
                        </div>
                    )}
                </div>
                <Link to="/marketplace" className="home-focus mt-7 inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-brand-link hover:underline">
                    Explore the marketplace <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
            </section>
        </main>
    );
}
