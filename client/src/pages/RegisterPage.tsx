import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { useRegister } from "../hooks/useRegister";
import { useGoogleSignIn } from "../hooks/useGoogleSignIn";
import { getErrorMessage } from "../lib/errors";

const schema = z.object({
    email: z.string().email("Invalid email"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
});

type RegisterForm = z.infer<typeof schema>;

export default function RegisterPage() {
    const { mutate: registerUser, isPending, error } = useRegister();
    const { register, handleSubmit, formState: { errors } } = useForm<RegisterForm>({
        resolver: zodResolver(schema),
    });

    const google = useGoogleSignIn();

    return (
        <main className="flex min-h-[calc(100dvh-73px)] items-center bg-background py-8 text-foreground sm:py-12">
            <div className="home-content grid items-center gap-12 lg:grid-cols-[1.15fr_1fr] xl:gap-20">
                <section className="hidden min-w-0 flex-col items-start rounded-2xl border border-border bg-brand-peach p-10 lg:flex xl:p-14" aria-labelledby="register-welcome">
                    <h2 id="register-welcome" className="text-[clamp(3rem,5vw,4.5rem)] leading-[1.06] font-medium tracking-[-0.04em]">
                        Your next idea<br />
                        <span className="text-ring">starts here.</span>
                    </h2>
                    <p className="mt-6 max-w-[360px] text-base leading-7 text-muted-foreground">
                        Join a community of creators. Discover inspiring digital assets and bring your next idea to life.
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
                        <header className="mb-8 space-y-2">
                            <h1 className="text-[30px] leading-tight font-semibold tracking-[-0.04em]">Create an account</h1>
                            <p className="text-sm leading-relaxed text-muted-foreground">Start creating with PasarPixel.</p>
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
                            <span>or sign up with email</span>
                            <div className="h-px flex-1 bg-muted" />
                        </div>

                        {google.isError && <p role="alert" className="mb-5 text-sm text-destructive">Google sign-in couldn’t start. Try again or create an account with email.</p>}
                        <form onSubmit={handleSubmit((data) => registerUser({ email: data.email, password: data.password }))} noValidate aria-busy={isPending}>
                            <div className="space-y-2.5">
                                <Label htmlFor="register-email" className="text-sm font-medium text-foreground">Email address</Label>
                                <Input
                                    {...register("email")}
                                    id="register-email"
                                    type="email"
                                    autoComplete="email"
                                    placeholder="name@domain.com"
                                    disabled={isPending}
                                    aria-invalid={!!errors.email}
                                    aria-describedby={errors.email ? "register-email-error" : undefined}
                                    className="h-12 rounded-lg border-border bg-background px-3.5 text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/15"
                                />
                                {errors.email && <p id="register-email-error" role="alert" className="text-sm text-red-600">{errors.email.message}</p>}
                            </div>

                            <div className="mt-5 space-y-2.5">
                                <Label htmlFor="register-password" className="text-sm font-medium text-foreground">Password</Label>
                                <Input
                                    {...register("password")}
                                    id="register-password"
                                    type="password"
                                    autoComplete="new-password"
                                    placeholder="Create a password"
                                    disabled={isPending}
                                    aria-invalid={!!errors.password}
                                    aria-describedby={errors.password ? "register-password-hint register-password-error" : "register-password-hint"}
                                    className="h-12 rounded-lg border-border bg-background px-3.5 text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/15"
                                />
                                <p id="register-password-hint" className="text-xs text-muted-foreground">Use at least 8 characters.</p>
                                {errors.password && <p id="register-password-error" role="alert" className="text-sm text-red-600">{errors.password.message}</p>}
                            </div>

                            <div className="mt-5 space-y-2.5">
                                <Label htmlFor="register-confirm-password" className="text-sm font-medium text-foreground">Confirm password</Label>
                                <Input
                                    {...register("confirmPassword")}
                                    id="register-confirm-password"
                                    type="password"
                                    autoComplete="new-password"
                                    placeholder="Repeat your password"
                                    disabled={isPending}
                                    aria-invalid={!!errors.confirmPassword}
                                    aria-describedby={errors.confirmPassword ? "register-confirm-password-error" : undefined}
                                    className="h-12 rounded-lg border-border bg-background px-3.5 text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/15"
                                />
                                {errors.confirmPassword && <p id="register-confirm-password-error" role="alert" className="text-sm text-red-600">{errors.confirmPassword.message}</p>}
                            </div>

                            {error && <p role="alert" className="mt-5 text-sm text-red-600">{getErrorMessage(error)}</p>}

                            <Button type="submit" className="mt-6 h-12 w-full rounded-lg bg-primary text-sm font-medium text-white hover:bg-primary-hover focus-visible:ring-ring/30" disabled={isPending || google.isPending}>
                                {isPending ? "Creating account..." : "Create account"}
                            </Button>
                        </form>

                        <p className="mt-7 flex flex-wrap justify-center gap-x-1.5 gap-y-1 border-t border-muted pt-6 text-center text-xs text-muted-foreground">
                            <span>Already have an account?</span>
                            <Link to="/login" className="rounded-sm font-medium text-brand-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                                Sign in
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </main>
    );
}
