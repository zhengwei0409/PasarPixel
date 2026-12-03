import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { useLogin } from "../hooks/useLogin";
import { useGoogleSignIn } from "../hooks/useGoogleSignIn";
import { getErrorMessage } from "../lib/errors";
import TwoFactorChallenge from "../components/auth/TwoFactorChallenge";
import type { TwoFactorChallenge as LoginChallenge } from "../types/auth";
import { ACCOUNT_SUSPENDED_MESSAGE } from "../../../shared/types/adminAccount";

const schema = z.object({
    email: z.string().email("Invalid email"),
    password: z.string().min(1, "Password is required"),
    rememberMe: z.boolean(),
});

type LoginForm = z.infer<typeof schema>;

export default function LoginPage() {
    const { state } = useLocation();
    const [challenge, setChallenge] = useState<LoginChallenge | null>(null);
    const { mutate: login, isPending, error } = useLogin(setChallenge);
    const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({
        resolver: zodResolver(schema),
        defaultValues: { rememberMe: false },
    });

    const google = useGoogleSignIn();

    return (
        <main className="flex min-h-[calc(100dvh-73px)] items-center bg-background py-8 text-foreground sm:py-12">
            <div className="home-content grid items-center gap-12 lg:grid-cols-[1.15fr_1fr] xl:gap-20">
                <section className="hidden min-w-0 flex-col items-start rounded-2xl border border-border bg-brand-peach p-10 lg:flex xl:p-14" aria-labelledby="login-welcome">
                    <h2 id="login-welcome" className="text-[clamp(3rem,5vw,4.5rem)] leading-[1.06] font-medium tracking-[-0.04em]">
                        Welcome back.<br />
                        <span className="text-brand-link">Keep creating.</span>
                    </h2>
                    <p className="mt-6 max-w-[360px] text-base leading-7 text-muted-foreground">
                        Discover something inspiring. Pick up where you left off. Make your next idea happen.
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
                        {challenge ? (
                            <TwoFactorChallenge challenge={challenge} onRestart={() => setChallenge(null)} />
                        ) : (
                            <>
                                <header className="mb-8 space-y-2">
                                    <h1 className="text-[30px] leading-tight font-semibold tracking-[-0.04em]">Sign in</h1>
                                    <p className="text-sm leading-relaxed text-muted-foreground">Welcome back to PasarPixel.</p>
                                </header>

                                <Button
                                    type="button"
                                    variant="outline"
                                    className="h-12 w-full gap-3 rounded-lg border-border bg-white text-sm font-medium text-foreground hover:bg-background"
                                    onClick={() => google.mutate()}
                                    disabled={isPending || google.isPending}
                                >
                                    <svg className="size-5" viewBox="0 0 24 24" aria-hidden="true">
                                        <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.33 2.98-7.36Z" />
                                        <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.04.96-3.38.96-2.6 0-4.8-1.76-5.59-4.12H3.07v2.59A10 10 0 0 0 12 22Z" />
                                        <path fill="#FBBC05" d="M6.41 13.92A6 6 0 0 1 6.1 12c0-.67.11-1.31.31-1.92V7.49H3.07A10 10 0 0 0 2 12c0 1.61.38 3.14 1.07 4.51l3.34-2.59Z" />
                                        <path fill="#EA4335" d="M12 5.96c1.47 0 2.79.5 3.82 1.49l2.86-2.86A9.61 9.61 0 0 0 12 2a10 10 0 0 0-8.93 5.49l3.34 2.59C7.2 7.72 9.4 5.96 12 5.96Z" />
                                    </svg>
                                    {google.isPending ? "Connecting to Google…" : "Continue with Google"}
                                </Button>

                                <div className="my-6 flex items-center gap-4 text-xs text-muted-foreground">
                                    <div className="h-px flex-1 bg-muted" />
                                    <span>or sign in with email</span>
                                    <div className="h-px flex-1 bg-muted" />
                                </div>

                                {(google.isError || state?.oauthFailed) && <p role="alert" className="mb-5 text-sm text-destructive">Google sign-in couldn’t finish. Try again or sign in with email.</p>}
                                <form onSubmit={handleSubmit((data) => login(data))} noValidate aria-busy={isPending}>
                                    <div className="space-y-2.5">
                                        <Label htmlFor="login-email" className="text-sm font-medium text-foreground">Email address</Label>
                                        <Input
                                            {...register("email")}
                                            id="login-email"
                                            type="email"
                                            autoComplete="email"
                                            placeholder="name@domain.com"
                                            disabled={isPending}
                                            aria-invalid={!!errors.email}
                                            aria-describedby={errors.email ? "login-email-error" : undefined}
                                            className="h-12 rounded-lg border-border bg-background px-3.5 text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/15"
                                        />
                                        {errors.email && <p id="login-email-error" role="alert" className="text-sm text-red-600">{errors.email.message}</p>}
                                    </div>

                                    <div className="mt-5 space-y-2.5">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <Label htmlFor="login-password" className="text-sm font-medium text-foreground">Password</Label>
                                            <Link to="/forgot-password" className="rounded-sm text-xs font-medium text-brand-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                                                Forgot password?
                                            </Link>
                                        </div>
                                        <Input
                                            {...register("password")}
                                            id="login-password"
                                            type="password"
                                            autoComplete="current-password"
                                            placeholder="••••••••"
                                            disabled={isPending}
                                            aria-invalid={!!errors.password}
                                            aria-describedby={errors.password ? "login-password-error" : undefined}
                                            className="h-12 rounded-lg border-border bg-background px-3.5 text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/15"
                                        />
                                        {errors.password && <p id="login-password-error" role="alert" className="text-sm text-red-600">{errors.password.message}</p>}
                                    </div>

                                    {(error || state?.suspended === true) && (
                                        <p role="alert" className="mt-5 break-words text-sm text-red-600">
                                            {error ? getErrorMessage(error) : ACCOUNT_SUSPENDED_MESSAGE}
                                        </p>
                                    )}

                                    <Label htmlFor="login-remember" className="mt-5 flex cursor-pointer items-center gap-2.5 text-xs leading-relaxed font-normal text-muted-foreground">
                                        <input
                                            {...register("rememberMe")}
                                            id="login-remember"
                                            type="checkbox"
                                            disabled={isPending}
                                            className="size-4 shrink-0 cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:cursor-not-allowed"
                                        />
                                        Remember me for 30 days
                                    </Label>

                                    <Button type="submit" className="mt-6 h-12 w-full rounded-lg bg-primary text-sm font-medium text-white hover:bg-primary-hover focus-visible:ring-ring/30" disabled={isPending || google.isPending}>
                                        {isPending ? "Signing in..." : "Sign in"}
                                    </Button>
                                </form>

                                <p className="mt-7 flex flex-wrap justify-center gap-x-1.5 gap-y-1 border-t border-muted pt-6 text-center text-xs text-muted-foreground">
                                    <span>New to PasarPixel?</span>
                                    <Link to="/register" className="rounded-sm font-medium text-brand-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                                        Create an account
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
