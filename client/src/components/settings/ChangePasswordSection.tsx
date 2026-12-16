import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword, getPasswordStatus } from "@/services/authService";
import { getErrorMessage } from "@/lib/errors";
import { useAuth } from "@/hooks/useAuth";

const schema = z.object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z.string().min(8, "Password must be at least 8 characters")
        .refine((value) => new TextEncoder().encode(value).length <= 72, "Password must be at most 72 bytes"),
    confirmPassword: z.string(),
}).refine((values) => values.newPassword === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
});

type PasswordForm = z.infer<typeof schema>;

export default function ChangePasswordSection() {
    const { user } = useAuth();
    const status = useQuery({
        queryKey: ["password", "status", user?.sub],
        queryFn: getPasswordStatus,
        enabled: Boolean(user),
    });
    const { register, handleSubmit, reset, formState: { errors } } = useForm<PasswordForm>({
        resolver: zodResolver(schema),
    });
    const change = useMutation({
        mutationFn: changePassword,
        onSuccess: () => reset(),
    });

    if (status.isPending) {
        return <p role="status" className="text-sm text-muted-foreground">Checking your password settings…</p>;
    }
    if (status.isError) {
        return (
            <div role="alert" className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-white p-6">
                <p className="text-sm text-red-700">Unable to load your password settings.</p>
                <Button variant="outline" className="h-11 rounded-full px-5" onClick={() => void status.refetch()}>Try again</Button>
            </div>
        );
    }
    if (!status.data.hasPassword) return null;

    return (
        <section aria-labelledby="password-heading" className="rounded-3xl border bg-white p-5 shadow-xs sm:p-8">
            <div className="flex items-start gap-3 sm:gap-4">
                <div className="grid size-11 shrink-0 place-items-center rounded-2xl sm:size-13 bg-muted text-brand-link">
                    <KeyRound className="size-6" aria-hidden="true" />
                </div>
                <div>
                    <p className="mb-1 text-xs font-semibold tracking-widest text-brand-link uppercase">Security</p>
                    <h2 id="password-heading" className="text-xl font-bold tracking-tight sm:text-2xl">Change password</h2>
                    <p className="mt-2 leading-6 text-muted-foreground">Update the password you use to sign in. Choose at least 8 characters.</p>
                </div>
            </div>
            <form
                className="mt-6 space-y-5 border-t pt-5"
                onChange={() => { if (!change.isPending) change.reset(); }}
                onSubmit={handleSubmit(({ currentPassword, newPassword }) => change.mutate({ currentPassword, newPassword }))}
            >
                <div className="grid gap-5 md:grid-cols-3">
                    {([
                        ["currentPassword", "Current password", "current-password"],
                        ["newPassword", "New password", "new-password"],
                        ["confirmPassword", "Confirm new password", "new-password"],
                    ] as const).map(([name, label, autoComplete]) => (
                        <div key={name} className="min-w-0 space-y-2">
                            <Label className="text-base font-semibold" htmlFor={`change-${name}`}>{label}</Label>
                            <Input
                                {...register(name)}
                                id={`change-${name}`}
                                type="password"
                                autoComplete={autoComplete}
                                disabled={change.isPending}
                                aria-invalid={Boolean(errors[name])}
                                aria-describedby={errors[name] ? `change-${name}-error` : undefined}
                                className="h-12 rounded-xl border-control/60 bg-white px-4 shadow-none md:text-base focus-visible:ring-ring/20"
                            />
                            {errors[name] && <p id={`change-${name}-error`} role="alert" className="text-sm text-red-700">{errors[name]?.message}</p>}
                        </div>
                    ))}
                </div>
                {change.isError && <p role="alert" className="text-sm text-red-700">{getErrorMessage(change.error, "Unable to change your password. Please try again.")}</p>}
                {change.isSuccess && <p role="status" className="text-sm text-brand-link">Your password has been changed successfully.</p>}
                <Button type="submit" disabled={change.isPending} className="min-h-12 h-auto rounded-full px-6 py-2 text-base font-semibold whitespace-normal hover:bg-primary-hover">
                    {change.isPending ? "Saving…" : "Change password"}
                </Button>
            </form>
        </section>
    );
}
