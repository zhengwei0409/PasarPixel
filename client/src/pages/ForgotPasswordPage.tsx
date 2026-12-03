import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, ArrowUpRight, Mail } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { useForgotPassword } from "../hooks/useForgotPassword";

const schema = z.object({
    email: z.string().email("Invalid email"),
});

type ForgotPasswordForm = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
    const { mutate: sendResetLink, isPending, isSuccess, isError } = useForgotPassword();

    const { register, handleSubmit, formState: { errors } } = useForm<ForgotPasswordForm>({
        resolver: zodResolver(schema),
    });

    return (
        <main className="flex min-h-[calc(100dvh-73px)] items-center bg-background py-8 text-foreground sm:py-12">
            <div className="home-content grid items-center gap-12 lg:grid-cols-[1.15fr_1fr] xl:gap-20">
                <section className="hidden min-w-0 flex-col items-start rounded-2xl border border-border bg-brand-peach p-10 lg:flex xl:p-14" aria-labelledby="forgot-password-welcome">
                    <h2 id="forgot-password-welcome" className="text-[clamp(3rem,5vw,4.5rem)] leading-[1.06] font-medium tracking-[-0.04em]">
                        A fresh start.<br />
                        <span className="text-brand-link">Keep creating.</span>
                    </h2>
                    <p className="mt-6 max-w-[360px] text-base leading-7 text-muted-foreground">
                        Reset your password and get back to discovering inspiring assets and bringing your ideas to life.
                    </p>

                    <Link to="/marketplace" className="group mt-8 inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-medium text-brand-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                        Explore the marketplace
                        <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                    </Link>
                </section>

                <div className="mx-auto w-full max-w-[460px] lg:mr-0">
                    <Link to="/" className="mb-5 inline-flex items-center gap-2 rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                        <ArrowLeft className="size-3.5" aria-hidden="true" />
                        Back to home
                    </Link>

                    <div className="rounded-2xl border border-border bg-card px-6 py-8 sm:px-10 sm:py-10">
                        {isSuccess ? (
                            <div role="status" className="text-center">
                                <div className="mx-auto mb-6 flex size-14 items-center justify-center rounded-full border border-border bg-muted text-brand-link">
                                    <Mail className="size-6" aria-hidden="true" />
                                </div>
                                <h1 className="text-[30px] leading-tight font-semibold tracking-[-0.04em]">Check your email</h1>
                                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                                    If that email is registered, a reset link should arrive shortly. If it doesn’t, you can request another link.
                                </p>
                                <Button asChild className="mt-8 h-12 w-full rounded-lg bg-primary text-sm font-medium text-white hover:bg-primary-hover focus-visible:ring-ring/30">
                                    <Link to="/login">Back to sign in</Link>
                                </Button>
                            </div>
                        ) : (
                            <>
                                <header className="mb-8 space-y-2">
                                    <h1 className="text-[30px] leading-tight font-semibold tracking-[-0.04em]">Forgot password?</h1>
                                    <p className="text-sm leading-relaxed text-muted-foreground">Enter your email and we'll send you a reset link.</p>
                                </header>

                                <form onSubmit={handleSubmit((data) => sendResetLink(data.email))} noValidate aria-busy={isPending}>
                                    <div className="space-y-2.5">
                                        <Label htmlFor="forgot-password-email" className="text-sm font-medium text-foreground">Email address</Label>
                                        <Input
                                            {...register("email")}
                                            id="forgot-password-email"
                                            type="email"
                                            autoComplete="email"
                                            placeholder="name@domain.com"
                                            disabled={isPending}
                                            aria-invalid={!!errors.email}
                                            aria-describedby={errors.email ? "forgot-password-email-error" : undefined}
                                            className="h-12 rounded-lg border-border bg-background px-3.5 text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/15"
                                        />
                                        {errors.email && <p id="forgot-password-email-error" role="alert" className="text-sm text-red-600">{errors.email.message}</p>}
                                    </div>

                                    {isError && <p role="alert" className="mt-4 text-sm text-destructive">We couldn’t request a reset link. Try again in a moment.</p>}
                                    <Button type="submit" className="mt-6 h-12 w-full rounded-lg bg-primary text-sm font-medium text-white hover:bg-primary-hover focus-visible:ring-ring/30" disabled={isPending}>
                                        {isPending ? "Sending..." : "Send reset link"}
                                    </Button>
                                </form>

                                <p className="mt-7 flex flex-wrap justify-center gap-x-1.5 gap-y-1 border-t border-muted pt-6 text-center text-sm text-muted-foreground">
                                    <span>Remember your password?</span>
                                    <Link to="/login" className="rounded-sm font-medium text-brand-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                                        Sign in
                                    </Link>
                                </p>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </main>
    );
}
