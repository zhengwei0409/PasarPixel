import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import AuthLayout from "../components/auth/AuthLayout";
import GoogleAuthButton from "../components/auth/GoogleAuthButton";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { useRegister } from "../hooks/useRegister";
import { useGoogleSignIn } from "../hooks/useGoogleSignIn";
import { getErrorMessage } from "../lib/errors";

const schema = z.object({
    email: z.string().trim().min(1, "Enter your email address.").email("Enter a valid email address."),
    password: z.string().min(8, "Use at least 8 characters."),
    confirmPassword: z.string().min(1, "Repeat your password."),
}).refine((data) => !data.confirmPassword || data.password === data.confirmPassword, {
    message: "Passwords don’t match. Enter the same password again.",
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
        <AuthLayout
            title="Create an account"
            welcome="Your next idea"
            accent="starts here."
            description="Join a community of creators. Discover inspiring digital assets and bring your next idea to life."
        >
            <header className="mb-5 space-y-1.5 sm:mb-6">
                <h1 className="text-2xl leading-tight sm:text-[30px] font-semibold tracking-[-0.04em]">Create an account</h1>
                <p className="text-sm leading-relaxed text-muted-foreground">Start creating with PasarPixel.</p>
            </header>

            <GoogleAuthButton pending={google.isPending} disabled={isPending} onClick={() => google.mutate()} />

            {google.isError && <p role="alert" className="mt-3 text-sm text-destructive">Google sign-in couldn’t start. Try again or create an account with email.</p>}
            <p role="status" className="sr-only">{google.isPending ? "Connecting to Google…" : isPending ? "Creating account…" : ""}</p>

            <div className="my-5 flex items-center gap-3 text-sm text-muted-foreground">
                <div className="h-px flex-1 bg-muted" />
                <span>or sign up with email</span>
                <div className="h-px flex-1 bg-muted" />
            </div>

            <form
                onSubmit={handleSubmit(({ email, password }) => {
                    if (!isPending && !google.isPending) registerUser({ email, password });
                })}
                noValidate
                aria-busy={isPending}
            >
                <div className="space-y-2">
                    <Label htmlFor="register-email" className="text-sm font-medium text-foreground">Email address</Label>
                    <Input
                        {...register("email")}
                        id="register-email"
                        type="email"
                        autoComplete="email"
                        required
                        placeholder="name@domain.com"
                        disabled={isPending}
                        aria-invalid={!!errors.email}
                        aria-describedby={errors.email ? "register-email-error" : undefined}
                        className="h-12 border-control bg-background px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                    />
                    {errors.email && <p id="register-email-error" role="alert" className="text-sm text-destructive">{errors.email.message}</p>}
                </div>

                <div className="mt-4 space-y-2">
                    <Label htmlFor="register-password" className="text-sm font-medium text-foreground">Password</Label>
                    <Input
                        {...register("password", { deps: "confirmPassword" })}
                        id="register-password"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                        disabled={isPending}
                        aria-invalid={!!errors.password}
                        aria-describedby={errors.password ? "register-password-error" : "register-password-hint"}
                        className="h-12 border-control bg-background px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                    />
                    {errors.password ? (
                        <p id="register-password-error" role="alert" className="text-sm text-destructive">{errors.password.message}</p>
                    ) : (
                        <p id="register-password-hint" className="text-sm text-muted-foreground">Use at least 8 characters.</p>
                    )}
                </div>

                <div className="mt-4 space-y-2">
                    <Label htmlFor="register-confirm-password" className="text-sm font-medium text-foreground">Confirm password</Label>
                    <Input
                        {...register("confirmPassword")}
                        id="register-confirm-password"
                        type="password"
                        autoComplete="new-password"
                        required
                        disabled={isPending}
                        aria-invalid={!!errors.confirmPassword}
                        aria-describedby={errors.confirmPassword ? "register-confirm-password-error" : undefined}
                        className="h-12 border-control bg-background px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                    />
                    {errors.confirmPassword && <p id="register-confirm-password-error" role="alert" className="text-sm text-destructive">{errors.confirmPassword.message}</p>}
                </div>

                {error && <p role="alert" className="mt-4 break-words text-sm text-destructive">{getErrorMessage(error)}</p>}

                <Button type="submit" className="mt-6 min-h-12 w-full whitespace-normal px-3 py-2 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none" disabled={isPending || google.isPending}>
                    {isPending ? "Creating account…" : "Create account"}
                </Button>
            </form>

            <p className="mt-5 flex flex-wrap items-center justify-center gap-x-2 border-t border-muted pt-2 text-center text-sm text-muted-foreground">
                <span>Already have an account?</span>
                <Link to="/login" className="home-focus inline-flex min-h-11 items-center rounded-sm font-medium text-brand-link underline underline-offset-4">
                    Sign in
                </Link>
            </p>
        </AuthLayout>
    );
}
