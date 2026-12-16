import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { CreditCard } from "lucide-react";
import { useEffect, useRef } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useSellerStripeStatus } from "../hooks/useSellerStripeStatus";
import { startSellerStripeOnboarding } from "../services/sellerService";
import { Button } from "./ui/button";

export default function SellerStripePayments() {
    const { hash } = useLocation();
    const [params] = useSearchParams();
    const heading = useRef<HTMLHeadingElement>(null);
    const stripeStatus = useSellerStripeStatus();
    useEffect(() => {
        if (hash === "#stripe-payments") {
            heading.current?.focus({ preventScroll: true });
            heading.current?.scrollIntoView({ block: "nearest" });
        }
    }, [hash]);
    const onboarding = useMutation({
        mutationFn: startSellerStripeOnboarding,
        onSuccess: (url) => window.location.assign(url),
        onError: () => { void stripeStatus.refetch(); },
    });
    const status = stripeStatus.data;
    const error = isAxiosError<{ error?: string }>(onboarding.error) ? onboarding.error.response?.data?.error : undefined;
    const canStart = status === "not_connected" || status === "needs_onboarding";

    return (
        <section id="stripe-payments" aria-labelledby="stripe-heading" className="scroll-mt-24 rounded-3xl border bg-white p-5 shadow-xs sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3 sm:gap-4">
                    <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-muted text-brand-link sm:size-13">
                        <CreditCard className="size-6" aria-hidden="true" />
                    </div>
                    <div>
                        <p className="mb-1 text-xs font-semibold tracking-widest text-brand-link uppercase">Seller payouts</p>
                        <h2 id="stripe-heading" ref={heading} tabIndex={-1} className="scroll-mt-24 text-xl font-bold tracking-tight sm:text-2xl">Stripe payments</h2>
                    </div>
                </div>
                {!stripeStatus.isError && status === "ready" && <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800">Connected</span>}
                {!stripeStatus.isError && canStart && <span className="rounded-full bg-amber-100 px-3 py-1.5 text-sm font-semibold text-amber-900">Setup required</span>}
            </div>
            <div className="mt-6 flex flex-col items-start gap-4 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
                {stripeStatus.isPending && <p role="status" className="text-muted-foreground">Checking Stripe setup…</p>}
                {stripeStatus.isError && (
                    <>
                        <p role="alert" className="text-destructive">Could not check your Stripe setup.</p>
                        <Button variant="outline" className="h-11 rounded-full px-5" onClick={() => void stripeStatus.refetch()}>Try again</Button>
                    </>
                )}
                {!stripeStatus.isError && status === "unavailable" && <p className="text-muted-foreground">Stripe Sandbox is unavailable.</p>}
                {!stripeStatus.isError && canStart && (
                    <>
                        <p className="text-muted-foreground">
                            {params.get("stripe") === "refresh"
                                ? "Your Stripe link expired. Continue setup to open a new link."
                                : "Complete Stripe setup to receive card payments from buyers."}
                        </p>
                        <Button className="min-h-12 h-auto rounded-full px-6 py-2 text-base font-semibold whitespace-normal hover:bg-primary-hover" disabled={onboarding.isPending} onClick={() => onboarding.mutate()}>
                            {onboarding.isPending ? "Opening Stripe…" : status === "not_connected" ? "Connect Stripe" : "Continue Stripe setup"}
                        </Button>
                    </>
                )}
                {!stripeStatus.isError && status === "ready" && (
                    <>
                        <p className="text-muted-foreground">Card payments are enabled. Check your balance and bank payouts in Stripe.</p>
                        <a href="https://dashboard.stripe.com/" target="_blank" rel="noreferrer" className="home-focus shrink-0 font-semibold text-brand-link underline underline-offset-4">Open Stripe Dashboard</a>
                    </>
                )}
            </div>
            {onboarding.isError && <p role="alert" className="mt-3 text-destructive">{error ?? "Could not open Stripe setup. Try again."}</p>}
        </section>
    );
}
