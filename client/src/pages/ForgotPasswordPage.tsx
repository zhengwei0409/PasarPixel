import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Mail } from "lucide-react";
import artwork from "../assets/camera.webp";
import AuthLayout from "../components/auth/AuthLayout";
import AuthInput from "../components/auth/AuthInput";
import { Button } from "../components/ui/button";
import { Label } from "../components/ui/label";
import { useForgotPassword } from "../hooks/useForgotPassword";

const schema = z.object({
    email: z.string().email("Enter a valid email address."),
});

type ForgotPasswordForm = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
    const { mutate: sendResetLink, isPending, isSuccess, isError } = useForgotPassword();
    const { register, handleSubmit, formState: { errors } } = useForm<ForgotPasswordForm>({
        resolver: zodResolver(schema),
    });

    return (
        <AuthLayout
            title={isSuccess ? "Check your email" : "Forgot password?"}
            welcome="A fresh start."
            accent="Keep creating."
            artwork={artwork}
        >
            {isSuccess ? (
                <div role="status" className="text-center">
                    <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-full bg-muted text-brand-link">
                        <Mail className="size-6" aria-hidden="true" />
                    </div>
                    <h1>Check your email</h1>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">
                        If that email is registered, a reset link should arrive shortly. If it doesn’t, you can request another link.
                    </p>
                    <Button asChild className="home-focus mt-6 min-h-12 w-full hover:bg-primary-hover">
                        <Link to="/login">Back to sign in</Link>
                    </Button>
                </div>
            ) : (
                <>
                    <header className="mb-6 space-y-2">
                        <h1>Forgot password?</h1>
                        <p className="text-sm leading-relaxed text-muted-foreground">Enter your email and we’ll send you a reset link.</p>
                    </header>
                    <form onSubmit={handleSubmit((data) => sendResetLink(data.email))} noValidate aria-busy={isPending}>
                        <div className="space-y-2">
                            <Label htmlFor="forgot-password-email">Email address</Label>
                            <AuthInput
                                {...register("email")}
                                id="forgot-password-email"
                                type="email"
                                autoComplete="email"
                                required
                                placeholder="name@domain.com"
                                disabled={isPending}
                                aria-invalid={!!errors.email}
                                aria-describedby={errors.email ? "forgot-password-email-error" : undefined}
                            />
                            {errors.email && <p id="forgot-password-email-error" role="alert" className="text-sm text-destructive">{errors.email.message}</p>}
                        </div>
                        {isError && <p role="alert" className="mt-4 text-sm text-destructive">We couldn’t request a reset link. Try again in a moment.</p>}
                        <Button type="submit" className="home-focus mt-6 min-h-12 w-full hover:bg-primary-hover" disabled={isPending}>
                            {isPending ? "Sending…" : "Send reset link"}
                        </Button>
                    </form>
                    <p className="auth-footer mt-5 flex flex-wrap items-center justify-center gap-x-2 border-t pt-2 text-center text-sm text-muted-foreground">
                        <span>Remember your password?</span>
                        <Link to="/login" className="home-focus inline-flex min-h-11 items-center rounded-sm font-semibold text-brand-link underline-offset-4 hover:underline">
                            Sign in
                        </Link>
                    </p>
                </>
            )}
        </AuthLayout>
    );
}
