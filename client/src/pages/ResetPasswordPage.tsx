import { Link, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { StatusPanel } from "../components/ui/status-panel";
import { useResetPassword } from "../hooks/useResetPassword";
import { getErrorMessage } from "../lib/errors";

const schema = z.object({
    newPassword: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
});

type ResetPasswordForm = z.infer<typeof schema>;

export default function ResetPasswordPage() {
    const [searchParams] = useSearchParams();
    const token = searchParams.get("token");
    const { mutate: resetPassword, isPending, isSuccess, error } = useResetPassword();
    const { register, handleSubmit, formState: { errors } } = useForm<ResetPasswordForm>({
        resolver: zodResolver(schema),
    });

    return (
        <main className="grid min-h-[calc(100dvh-73px)] place-items-center bg-brand-peach/45 px-4 py-8">
            <div className="w-full max-w-md">
                {!token ? (
                    <StatusPanel title="Invalid reset link" description="Request a new link to reset your password."
                        actions={<Button asChild className="h-11"><Link to="/forgot-password">Request a new link</Link></Button>}
                    />
                ) : isSuccess ? (
                    <StatusPanel title="Password updated" description="Use your new password to sign in."
                        actions={<Button asChild className="h-11"><Link to="/login">Sign in</Link></Button>}
                    />
                ) : (
                    <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
                        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Reset password</h1>
                        <form onSubmit={handleSubmit((data) => resetPassword({ token, newPassword: data.newPassword }))} className="mt-7 space-y-5" aria-busy={isPending}>
                            <fieldset disabled={isPending} className="space-y-5">
                                <div className="space-y-2">
                                    <Label htmlFor="new-password">New password</Label>
                                    <Input {...register("newPassword")} id="new-password" type="password" autoComplete="new-password" className="h-11 text-base md:text-base" aria-invalid={!!errors.newPassword} aria-describedby={errors.newPassword ? "new-password-error" : undefined} />
                                    {errors.newPassword && <p id="new-password-error" role="alert" className="text-sm text-destructive">{errors.newPassword.message}</p>}
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="confirm-password">Confirm password</Label>
                                    <Input {...register("confirmPassword")} id="confirm-password" type="password" autoComplete="new-password" className="h-11 text-base md:text-base" aria-invalid={!!errors.confirmPassword} aria-describedby={errors.confirmPassword ? "confirm-password-error" : undefined} />
                                    {errors.confirmPassword && <p id="confirm-password-error" role="alert" className="text-sm text-destructive">{errors.confirmPassword.message}</p>}
                                </div>
                                {error && <p role="alert" className="text-sm text-destructive">{getErrorMessage(error, "Couldn’t reset your password. Please try again.")}</p>}
                                <Button type="submit" className="h-11 w-full" disabled={isPending}>{isPending ? "Updating…" : "Reset password"}</Button>
                            </fieldset>
                        </form>
                        <Link to="/forgot-password" className="mt-5 inline-block text-sm font-medium text-brand-link underline-offset-4 hover:underline">Request a new link</Link>
                    </div>
                )}
            </div>
        </main>
    );
}
