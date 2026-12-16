import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { CircleAlert, ArrowUpRight, Check, Clock3, FileCheck2, Store, Upload } from "lucide-react";
import AccountHeader from "@/components/layout/AccountHeader";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { useMyApplication, useSubmitApplication, useUploadIdDocument } from "../hooks/useSellerApplication";
import { getErrorMessage } from "../lib/errors";

const ALLOWED_ID_TYPES = ["image/jpeg", "image/png", "application/pdf"];
const MAX_ID_SIZE = 10 * 1024 * 1024;

const schema = z.object({
    storeName: z.string().min(1, "Store name is required"),
    reason: z.string().min(10, "Please provide at least 10 characters"),
    portfolioLink: z.string().url("Must be a valid URL").optional().or(z.literal("")),
    fullName: z.string().min(1, "Full legal name is required"),
    dateOfBirth: z.string().min(1, "Date of birth is required"),
    address: z.string().min(1, "Address is required"),
});

type FormData = z.infer<typeof schema>;

const statusLabel: Record<string, string> = {
    PENDING: "Under review",
    APPROVED: "Approved",
    REJECTED: "Rejected",
    REVOKED: "Seller access revoked",
};

const fieldClass = "h-12 min-w-0 rounded-xl border-control/60 bg-white px-4 text-base md:text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/15";

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
    return (
        <div className="space-y-2">
            <Label htmlFor={id} className="text-base font-semibold text-foreground">{label}</Label>
            {children}
            {error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
    );
}

export default function SellerApplicationPage() {
    const { data: application, isLoading, isError, isFetching, refetch } = useMyApplication();
    const { mutate: submit, isPending, error } = useSubmitApplication();
    const { mutateAsync: uploadIdDocument, isPending: isUploading } = useUploadIdDocument();

    const [idFile, setIdFile] = useState<File | null>(null);
    const [idFileError, setIdFileError] = useState<string | null>(null);

    const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
        resolver: zodResolver(schema),
    });

    const handleIdFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        setIdFileError(null);
        if (file && !ALLOWED_ID_TYPES.includes(file.type)) {
            setIdFileError("ID document must be a JPG, PNG, or PDF");
            setIdFile(null);
            return;
        }
        if (file && file.size > MAX_ID_SIZE) {
            setIdFileError("ID document must be 10 MB or smaller");
            setIdFile(null);
            return;
        }
        setIdFile(file);
    };

    const onSubmit = async (data: FormData) => {
        if (!idFile) {
            setIdFileError("Please upload your ID document");
            return;
        }

        setIdFileError(null);
        try {
            const idDocumentKey = await uploadIdDocument(idFile);

            submit({
                storeName: data.storeName,
                reason: data.reason,
                portfolioLink: data.portfolioLink || undefined,
                fullName: data.fullName,
                dateOfBirth: data.dateOfBirth,
                address: data.address,
                idDocumentKey,
            });
        } catch (uploadError) {
            setIdFileError(getErrorMessage(uploadError, "Couldn’t upload your ID. Your file is still selected. Try again."));
        }
    };

    const busy = isPending || isUploading;
    const hasApplication = application && application.status !== "REJECTED";
    const rejected = application?.status === "REJECTED";

    return (
        <main className="min-h-[calc(100dvh-73px)]">
            <AccountHeader
                title={<>Become a <span className="text-brand-link">seller</span></>}
                description={hasApplication ? "Check your application status and review any feedback from our team." : "Bring your creative assets to PasarPixel. Tell us about your store and apply to become a seller."}
                back={{ to: "/", label: "Back to home" }}
            />
            <div className="catalog-content grid items-start gap-6 py-6 sm:py-8 lg:grid-cols-[1fr_2fr] lg:gap-10">
                <aside className={`lg:sticky lg:top-28 ${hasApplication || rejected ? "max-lg:order-last" : ""}`}>
                    <h2 className="text-2xl font-bold tracking-tight">How to apply</h2>
                    <ol className="mt-5 grid gap-5 sm:grid-cols-3 lg:grid-cols-1 lg:gap-7">
                        {[
                            { icon: Store, title: "Introduce your store", description: "Share what you create and a little about your work." },
                            { icon: FileCheck2, title: "Verify your identity", description: "Provide your details and a clear copy of your ID." },
                            { icon: Clock3, title: "Submit for review", description: "Return here to check your application status." },
                        ].map(({ icon: Icon, title, description }) => (
                            <li key={title} className="flex gap-3.5 sm:flex-col lg:flex-row">
                                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-muted text-brand-link">
                                    <Icon size={23} aria-hidden="true" />
                                </span>
                                <div>
                                    <p className="text-base font-semibold text-foreground">{title}</p>
                                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </aside>

                <section aria-labelledby="application-heading" className="min-w-0 rounded-3xl border bg-white p-5 shadow-xs sm:p-8">
                    <header className="border-b border-border pb-6">
                        <h2 id="application-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
                            {hasApplication ? "Your application" : rejected ? "Apply again" : "Seller application"}
                        </h2>
                        {!hasApplication && <p className="mt-2 leading-6 text-muted-foreground">A few details to get your store started.</p>}
                    </header>

                    {isLoading ? (
                        <div role="status" className="flex items-center gap-3 py-12 text-sm text-muted-foreground">
                            <Clock3 className="size-4 text-ring" aria-hidden="true" /> Loading your application…
                        </div>
                    ) : isError && !application ? (
                        <div role="alert" className="space-y-4 py-9 text-sm text-muted-foreground">
                            <p>We couldn’t load your application status.</p>
                            <Button variant="outline" className="h-11 rounded-full px-5" disabled={isFetching} onClick={() => void refetch()}>Try again</Button>
                        </div>
                    ) : hasApplication ? (
                        <div className="pt-6">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className="text-sm text-muted-foreground">Application status</p>
                                <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${
                                    application.status === "APPROVED" ? "bg-emerald-50 text-emerald-800"
                                        : application.status === "REVOKED" ? "bg-red-50 text-destructive"
                                        : "bg-amber-100 text-amber-900"
                                }`}>
                                    {application.status === "APPROVED" ? <Check className="size-3.5" aria-hidden="true" /> : application.status === "REVOKED" ? <CircleAlert size={16} aria-hidden="true" /> : <Clock3 size={16} aria-hidden="true" />}
                                    {statusLabel[application.status] ?? application.status}
                                </span>
                            </div>
                            <p className="mt-5 leading-6 text-muted-foreground">
                                {application.status === "APPROVED" ? "Your application has been approved. Sign in again to access your seller dashboard." : application.status === "REVOKED" ? "Your seller access has been revoked. Review the feedback below for more information." : "Your application is with our team. Check back here for updates."}
                            </p>
                            <dl className="mt-6 space-y-5 border-t border-border pt-6">
                                <div><dt className="text-sm text-muted-foreground">Store name</dt><dd className="mt-1.5 break-words text-base font-medium">{application.storeName}</dd></div>
                                <div><dt className="text-sm text-muted-foreground">Submitted</dt><dd className="mt-1.5 text-sm">{new Date(application.createdAt).toLocaleDateString("en-MY", { timeZone: "Asia/Kuala_Lumpur", day: "numeric", month: "long", year: "numeric" })}</dd></div>
                            </dl>
                            {application.adminNote && (
                                <div className="mt-6 rounded-2xl bg-muted/50 p-4">
                                    <h3 className="text-base font-semibold text-brand-link">Review feedback</h3>
                                    <p className="mt-2 whitespace-pre-wrap break-words leading-6 text-muted-foreground">{application.adminNote}</p>
                                </div>
                            )}
                            <Button asChild variant="outline" className="mt-7 min-h-11 h-auto rounded-full px-4 py-2 whitespace-normal border-border text-brand-link hover:bg-muted">
                                <Link to="/marketplace">Explore the marketplace <ArrowUpRight className="size-4" aria-hidden="true" /></Link>
                            </Button>
                        </div>
                    ) : (
                        <>
                            {rejected && (
                                <div role="status" className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                                    <p className="font-bold text-amber-900">Your previous application wasn’t approved</p>
                                    {application.adminNote && <p className="mt-2 whitespace-pre-wrap break-words leading-6 text-muted-foreground">{application.adminNote}</p>}
                                    <p className="mt-2 leading-6 text-muted-foreground">Please address the feedback before submitting again.</p>
                                </div>
                            )}
                            <form onSubmit={handleSubmit(onSubmit)} noValidate aria-busy={busy} className="pt-6">
                                <fieldset disabled={busy} className="min-w-0 space-y-5">
                                    <legend className="mb-5 w-full text-xl font-bold tracking-tight"><span className="mr-2 inline-grid size-9 place-items-center rounded-full bg-muted text-base text-brand-link">01</span>Your store</legend>
                                    <Field id="storeName" label="Store name" error={errors.storeName?.message}>
                                        <Input id="storeName" {...register("storeName")} placeholder="My Creative Store" className={fieldClass} aria-invalid={!!errors.storeName} aria-describedby={errors.storeName ? "storeName-error" : undefined} />
                                    </Field>
                                    <Field id="reason" label="Tell us about your work" error={errors.reason?.message}>
                                        <textarea id="reason" {...register("reason")} rows={4} placeholder="What do you create, and why would you like to sell on PasarPixel?" className={`${fieldClass} h-auto w-full resize-y border py-3 outline-none focus-visible:ring-3 disabled:opacity-50`} aria-invalid={!!errors.reason} aria-describedby={errors.reason ? "reason-error" : undefined} />
                                    </Field>
                                    <Field id="portfolioLink" label="Portfolio link (optional)" error={errors.portfolioLink?.message}>
                                        <Input id="portfolioLink" type="url" {...register("portfolioLink")} placeholder="https://yourportfolio.com" className={fieldClass} aria-invalid={!!errors.portfolioLink} aria-describedby={errors.portfolioLink ? "portfolioLink-error" : undefined} />
                                    </Field>
                                </fieldset>

                                <fieldset disabled={busy} className="mt-8 min-w-0">
                                    <legend className="mb-5 w-full text-xl font-bold tracking-tight"><span className="mr-2 inline-grid size-9 place-items-center rounded-full bg-muted text-base text-brand-link">02</span>Identity details</legend>
                                    <div className="grid gap-5 sm:grid-cols-2">
                                        <Field id="fullName" label="Full legal name" error={errors.fullName?.message}>
                                            <Input id="fullName" autoComplete="name" {...register("fullName")} placeholder="As shown on your ID" className={fieldClass} aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? "fullName-error" : undefined} />
                                        </Field>
                                        <Field id="dateOfBirth" label="Date of birth" error={errors.dateOfBirth?.message}>
                                            <Input id="dateOfBirth" type="date" autoComplete="bday" {...register("dateOfBirth")} className={fieldClass} aria-invalid={!!errors.dateOfBirth} aria-describedby={errors.dateOfBirth ? "dateOfBirth-error" : undefined} />
                                        </Field>
                                        <div className="sm:col-span-2">
                                            <Field id="address" label="Residential address" error={errors.address?.message}>
                                                <Input id="address" autoComplete="street-address" {...register("address")} placeholder="Your residential address" className={fieldClass} aria-invalid={!!errors.address} aria-describedby={errors.address ? "address-error" : undefined} />
                                            </Field>
                                        </div>
                                        <div className="sm:col-span-2">
                                            <Field id="idDocument" label="ID document" error={idFileError ?? undefined}>
                                                <div className="rounded-2xl border border-dashed border-brand-lavender bg-muted/35 p-4 sm:p-6">
                                                    <div className="mb-3 flex items-start gap-3">
                                                        <Upload className="size-10 shrink-0 rounded-full bg-muted p-2 text-brand-link" aria-hidden="true" />
                                                        <p id="idDocument-help" className="text-sm leading-6 text-muted-foreground">A clear photo or scan of your ID.<br />JPG, PNG, or PDF · Up to 10 MB</p>
                                                    </div>
                                                    <Input id="idDocument" type="file" accept="image/jpeg,image/png,application/pdf" onChange={handleIdFileChange} aria-invalid={!!idFileError} aria-describedby={`idDocument-help${idFileError ? " idDocument-error" : ""}`} className="h-auto cursor-pointer border-0 bg-transparent p-0 text-sm text-muted-foreground shadow-none file:mr-3 file:h-11 file:cursor-pointer file:rounded-full file:bg-brand-link file:px-4 file:text-sm file:text-white hover:file:bg-primary-hover focus-visible:ring-ring/20" />
                                                    {idFile && <p role="status" className="mt-3 flex items-start gap-2 break-all text-sm text-brand-link"><Check className="size-3.5 shrink-0" aria-hidden="true" />{idFile.name}</p>}
                                                </div>
                                            </Field>
                                        </div>
                                    </div>
                                </fieldset>

                                {error && <p role="alert" className="mt-5 text-sm text-destructive">{getErrorMessage(error)}</p>}
                                <div className="mt-8 border-t border-border pt-6">
                                    <Button type="submit" className="h-12 w-full rounded-full bg-primary text-base font-semibold text-white hover:bg-primary-hover focus-visible:ring-ring/30" disabled={busy}>
                                        {isUploading ? "Uploading ID…" : isPending ? "Submitting…" : "Submit application"}
                                        {!busy && <ArrowUpRight className="size-4" aria-hidden="true" />}
                                    </Button>
                                    <p className="mt-3 text-center text-sm leading-6 text-muted-foreground">Your application will be reviewed before seller access is granted.</p>
                                </div>
                            </form>
                        </>
                    )}
                </section>
            </div>
            <footer className="border-t py-7">
                <p className="catalog-content text-sm text-muted-foreground">PasarPixel <span className="mx-2 text-brand-lavender">/</span> Creative assets. New possibilities.</p>
            </footer>
        </main>
    );
}
