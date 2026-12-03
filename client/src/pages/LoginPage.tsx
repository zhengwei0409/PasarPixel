import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import AuthLayout from "../components/auth/AuthLayout";
import GoogleAuthButton from "../components/auth/GoogleAuthButton";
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
    email: z.string().trim().min(1, "Enter your email address.").email("Enter a valid email address."),
    password: z.string().min(1, "Enter your password."),
    rememberMe: z.boolean(),
});

type LoginForm = z.infer<typeof schema>;

export default function LoginPage() {
    const { state } = useLocation();
    const [challenge, setChallenge] = useState<LoginChallenge | null>(null);
    const { mutate: login, isPending, error } = useLogin(setChallenge);
    const { register, handleSubmit, setFocus, formState: { errors } } = useForm<LoginForm>({
        resolver: zodResolver(schema),
        defaultValues: { rememberMe: false },
    });

    const google = useGoogleSignIn();
    const restarting = useRef(false);

    useEffect(() => {
        if (challenge || !restarting.current) return;
        restarting.current = false;
        setFocus("email");
    }, [challenge, setFocus]);

    return (
        <AuthLayout
            title={challenge ? "Two-factor authentication" : "Sign in"}
            welcome="Welcome back."
            accent="Keep creating."
            description="Discover something inspiring. Pick up where you left off. Make your next idea happen."
        >
            {challenge ? (
                <TwoFactorChallenge
                    challenge={challenge}
                    onRestart={() => {
                        restarting.current = true;
                        setChallenge(null);
                    }}
                />
            ) : (
                <>
                    <header className="mb-5 space-y-1.5 sm:mb-6">
                        <h1 className="text-2xl leading-tight sm:text-[30px] font-semibold tracking-[-0.04em]">Sign in</h1>
                        <p className="text-sm leading-relaxed text-muted-foreground">Welcome back to PasarPixel.</p>
                    </header>

                    <GoogleAuthButton pending={google.isPending} disabled={isPending} onClick={() => google.mutate()} />

                    {!google.isPending && (google.isError || state?.oauthFailed) && <p role="alert" className="mt-3 text-sm text-destructive">Google sign-in couldn’t finish. Try again or sign in with email.</p>}
                    <p role="status" className="sr-only">{google.isPending ? "Connecting to Google…" : isPending ? "Signing in…" : ""}</p>

                    <div className="my-5 flex items-center gap-3 text-sm text-muted-foreground">
                        <div className="h-px flex-1 bg-muted" />
                        <span>or sign in with email</span>
                        <div className="h-px flex-1 bg-muted" />
                    </div>

                    <form
                        onSubmit={handleSubmit((data) => {
                            if (!isPending && !google.isPending) login(data);
                        })}
                        noValidate
                        aria-busy={isPending}
                    >
                        <div className="space-y-2">
                            <Label htmlFor="login-email" className="text-sm font-medium text-foreground">Email address</Label>
                            <Input
                                {...register("email")}
                                id="login-email"
                                type="email"
                                autoComplete="email"
                                required
                                placeholder="name@domain.com"
                                disabled={isPending}
                                aria-invalid={!!errors.email}
                                aria-describedby={errors.email ? "login-email-error" : undefined}
                                className="h-12 border-control bg-background px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                            />
                            {errors.email && <p id="login-email-error" role="alert" className="text-sm text-destructive">{errors.email.message}</p>}
                        </div>

                        <div className="mt-4 space-y-2">
                            <Label htmlFor="login-password" className="text-sm font-medium text-foreground">Password</Label>
                            <Input
                                {...register("password")}
                                id="login-password"
                                type="password"
                                autoComplete="current-password"
                                required
                                disabled={isPending}
                                aria-invalid={!!errors.password}
                                aria-describedby={errors.password ? "login-password-error" : undefined}
                                className="h-12 border-control bg-background px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                            />
                            {errors.password && <p id="login-password-error" role="alert" className="text-sm text-destructive">{errors.password.message}</p>}
                        </div>

                        {(error || state?.suspended === true) && (
                            <p role="alert" className="mt-5 break-words text-sm text-destructive">
                                {error ? getErrorMessage(error) : ACCOUNT_SUSPENDED_MESSAGE}
                            </p>
                        )}

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4">
                            <Label htmlFor="login-remember" className="min-h-11 cursor-pointer gap-2.5 text-sm leading-normal font-normal text-muted-foreground">
                                <input
                                    {...register("rememberMe")}
                                    id="login-remember"
                                    type="checkbox"
                                    disabled={isPending}
                                    className="home-focus size-4 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed"
                                />
                                Remember me for 30 days
                            </Label>
                            <Link to="/forgot-password" className="home-focus inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-brand-link underline underline-offset-4">
                                Forgot password?
                            </Link>
                        </div>

                        <Button type="submit" className="mt-3 min-h-12 w-full whitespace-normal px-3 py-2 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none" disabled={isPending || google.isPending}>
                            {isPending ? "Signing in…" : "Sign in"}
                        </Button>
                    </form>

                    <p className="mt-5 flex flex-wrap items-center justify-center gap-x-2 border-t border-muted pt-2 text-center text-sm text-muted-foreground">
                        <span>New to PasarPixel?</span>
                        <Link to="/register" className="home-focus inline-flex min-h-11 items-center rounded-sm font-medium text-brand-link underline underline-offset-4">
                            Create an account
                        </Link>
                    </p>
                </>
            )}
        </AuthLayout>
    );
}
