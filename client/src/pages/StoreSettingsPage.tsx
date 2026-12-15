import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Check, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useMyStore, useUpdateMyStore, useUploadStoreImage } from "@/hooks/useStore";
import type { StoreImageKind } from "@/types/store";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export default function StoreSettingsPage() {
    const { data: store, isLoading, isFetching, refetch } = useMyStore();
    const updateStore = useUpdateMyStore();
    const uploadImage = useUploadStoreImage();
    const [draftName, setDraftName] = useState<string | null>(null);
    const [draftDescription, setDraftDescription] = useState<string | null>(null);
    const [imageError, setImageError] = useState<string | null>(null);
    const [nameError, setNameError] = useState<string | null>(null);
    const logoInputRef = useRef<HTMLInputElement>(null);
    const bannerInputRef = useRef<HTMLInputElement>(null);
    const storeName = draftName ?? store?.storeName ?? "";
    const description = draftDescription ?? store?.description ?? "";

    const handleImageChange =
        (kind: StoreImageKind) => (event: React.ChangeEvent<HTMLInputElement>) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            uploadImage.reset();
            if (!file.type.startsWith("image/")) {
                setImageError("Please select an image file.");
                return;
            }
            if (file.size > MAX_IMAGE_SIZE) {
                setImageError("Image must be 5 MB or smaller.");
                return;
            }
            setImageError(null);
            uploadImage.mutate({ kind, file });
        };

    const handleSave = (event: React.FormEvent) => {
        event.preventDefault();
        if (storeName.trim() === "") {
            setNameError("Store name cannot be empty.");
            return;
        }
        setNameError(null);
        updateStore.mutate({ storeName: storeName.trim(), description: description || null });
    };

    const uploading = (kind: StoreImageKind) => uploadImage.isPending && uploadImage.variables?.kind === kind;
    const failedUpload = uploadImage.isError ? uploadImage.variables : undefined;
    const logoInitial = (storeName.trim() || store?.storeName || "S").charAt(0).toUpperCase();

    return (
        <main className="min-h-[calc(100dvh-73px)]">
            <header className="catalog-hero">
                <div className="catalog-content flex flex-wrap items-center justify-between gap-5 py-7 md:py-10">
                    <div>
                        <Link to="/dashboard" className="home-focus mb-2 inline-flex items-center gap-2 text-sm font-medium hover:underline">
                            <ArrowLeft size={16} />Dashboard
                        </Link>
                        <h1 className="text-4xl font-bold tracking-[-0.04em] lg:text-5xl">Store settings</h1>
                    </div>
                    {store && (
                        <Button asChild variant="outline" className="glass-surface h-12 rounded-full px-6 font-semibold">
                            <Link to={`/stores/${store.sellerId}`}>View store<ArrowUpRight /></Link>
                        </Button>
                    )}
                </div>
            </header>

            <div className="catalog-content py-6 sm:py-8">
                {isLoading ? (
                    <div role="status" className="space-y-5">
                        <p className="text-sm text-muted-foreground">Loading your store…</p>
                        <div aria-hidden="true" className="h-72 animate-pulse rounded-2xl border border-border bg-white motion-reduce:animate-none" />
                    </div>
                ) : !store ? (
                    <div role="alert" className="rounded-xl border border-border bg-card p-6">
                        <p className="text-sm text-muted-foreground">We couldn’t load your store settings.</p>
                        <Button variant="outline" className="mt-4 h-11" disabled={isFetching} onClick={() => void refetch()}>Try again</Button>
                    </div>
                ) : (
                    <div className="grid items-start gap-5 lg:grid-cols-2">
                        <section aria-labelledby="branding-heading" className="min-w-0 overflow-hidden rounded-[1.25rem] border border-border/60 bg-white shadow-xs">
                            <h2 id="branding-heading" className="p-5 text-2xl font-bold tracking-tight sm:p-6">Store appearance</h2>
                            <div className="mx-5 sm:mx-6">
                                <div className="relative h-32 overflow-hidden rounded-2xl sm:h-40">
                                    <ImageWithFallback src={store.bannerUrl} alt="Your current store banner" className="size-full object-cover"
                                        fallback={<div className="catalog-hero size-full" />} />
                                </div>
                                <Avatar className="relative -mt-10 ml-4 size-20 border-4 border-white bg-white shadow-sm sm:size-24">
                                    {store.logoUrl && <AvatarImage src={store.logoUrl} alt="" />}
                                    <AvatarFallback className="bg-muted text-3xl font-bold text-brand-link">{logoInitial}</AvatarFallback>
                                </Avatar>
                                <div className="mt-3 space-y-1 [overflow-wrap:anywhere]">
                                    <h3 className="text-2xl font-bold tracking-tight">{storeName.trim() || store.storeName}</h3>
                                    {description && <p className="text-sm leading-6 whitespace-pre-line text-muted-foreground">{description}</p>}
                                </div>
                            </div>
                            <div className="p-5 sm:p-6">
                                <div className="space-y-4 border-t pt-5">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <h3 className="text-base font-semibold">Store banner</h3>
                                            <p className="mt-1 text-xs leading-5 text-muted-foreground">Use a wide image. Up to 5 MB.</p>
                                        </div>
                                        <Button type="button" variant="outline" className="h-11 rounded-full px-4 text-brand-link" onClick={() => bannerInputRef.current?.click()} disabled={uploadImage.isPending}>
                                            {uploading("banner") ? <Loader2 aria-hidden="true" className="size-3.5 animate-spin motion-reduce:animate-none" /> : <Upload aria-hidden="true" className="size-3.5" />}
                                            {uploading("banner") ? "Uploading…" : "Change banner"}
                                        </Button>
                                    </div>
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <h3 className="text-base font-semibold">Store logo</h3>
                                            <p className="mt-1 text-xs leading-5 text-muted-foreground">A square image works best. Up to 5 MB.</p>
                                        </div>
                                        <Button type="button" variant="outline" className="h-11 rounded-full px-4 text-brand-link" onClick={() => logoInputRef.current?.click()} disabled={uploadImage.isPending}>
                                            {uploading("logo") ? <Loader2 aria-hidden="true" className="size-3.5 animate-spin motion-reduce:animate-none" /> : <Upload aria-hidden="true" className="size-3.5" />}
                                            {uploading("logo") ? "Uploading…" : "Change logo"}
                                        </Button>
                                    </div>
                                    <p className="text-xs leading-5 text-muted-foreground">Banner and logo changes save automatically.</p>
                                    {imageError && <p role="alert" className="text-sm text-destructive">{imageError}</p>}
                                    {failedUpload && (
                                        <div className="flex flex-wrap items-center gap-3">
                                            <p role="alert" className="text-sm text-destructive">Image upload failed.</p>
                                            <Button type="button" variant="outline" onClick={() => uploadImage.mutate(failedUpload)}>Retry upload</Button>
                                        </div>
                                    )}
                                    {uploadImage.isSuccess && !imageError && <p role="status" className="flex items-center gap-2 text-sm text-primary-hover"><Check aria-hidden="true" className="size-4" />Store image updated.</p>}
                                </div>
                                <input ref={bannerInputRef} type="file" accept="image/*" aria-label="Upload store banner" className="hidden" onChange={handleImageChange("banner")} />
                                <input ref={logoInputRef} type="file" accept="image/*" aria-label="Upload store logo" className="hidden" onChange={handleImageChange("logo")} />
                            </div>
                        </section>

                        <section aria-labelledby="details-heading" className="min-w-0 overflow-hidden rounded-[1.25rem] border border-border/60 bg-white shadow-xs">
                            <h2 id="details-heading" className="px-5 pt-5 text-2xl font-bold tracking-tight sm:px-6 sm:pt-6">Store details</h2>
                            <form onSubmit={handleSave}>
                                <div className="space-y-6 p-5 sm:p-6">
                                    <div className="space-y-2">
                                        <Label htmlFor="storeName">Store name</Label>
                                        <Input id="storeName" value={storeName} disabled={updateStore.isPending} aria-invalid={!!nameError} aria-describedby={nameError ? "store-name-error" : undefined} onChange={(event) => { setDraftName(event.target.value); setNameError(null); updateStore.reset(); }} className="h-12 rounded-xl bg-background px-4" />
                                        {nameError && <p id="store-name-error" role="alert" className="text-sm text-red-800">{nameError}</p>}
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="description">Description <span className="font-normal text-muted-foreground">(optional)</span></Label>
                                        <Textarea id="description" rows={5} value={description} disabled={updateStore.isPending} onChange={(event) => { setDraftDescription(event.target.value); updateStore.reset(); }} placeholder="Tell buyers about your work, your style, and what makes your store special…" className="min-h-40 resize-y rounded-xl bg-background p-4 leading-6" aria-describedby="description-help" />
                                        <p id="description-help" className="text-xs leading-5 text-muted-foreground">Shown on your public storefront.</p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border bg-muted/40 px-5 py-5 sm:px-6">
                                    <div aria-live="polite" className="text-xs text-muted-foreground">
                                        {updateStore.isError ? <p role="alert" className="text-red-800">Failed to save. Please try again.</p> : updateStore.isSuccess ? <p className="flex items-center gap-1.5 text-primary-hover"><Check aria-hidden="true" className="size-3.5" />Changes saved.</p> : <p>Save to update your store details.</p>}
                                    </div>
                                    <Button type="submit" disabled={updateStore.isPending} className="ml-auto h-12 rounded-full px-6 font-semibold hover:bg-primary-hover">
                                        {updateStore.isPending && <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />}
                                        {updateStore.isPending ? "Saving…" : "Save changes"}
                                    </Button>
                                </div>
                            </form>
                        </section>
                    </div>
                )}
            </div>
        </main>
    );
}
