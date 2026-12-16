import { useRef, useState, type ReactNode } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { Link } from "react-router-dom";
import { ArrowUpRight, Camera, Check, Link2, Loader2, Pencil, Plus, Settings, UserRound, X, type LucideIcon } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { SocialLinkIcon } from "../components/profile/SocialLinkIcon";
import { getSocialPlatform } from "../components/profile/socialPlatforms";
import { useProfile } from "../hooks/useProfile";
import { useUpdateProfile } from "../hooks/useUpdateProfile";
import { useUploadAvatar, useDeleteAvatar } from "../hooks/useAvatar";
import { useAuth } from "../hooks/useAuth";
import { useTwoFactorStatus } from "../hooks/useTwoFactor";
import { SocialLinksSaveError } from "../services/profileService";
import { Avatar, AvatarFallback, AvatarImage } from "../components/ui/avatar";
import AccountHeader from "@/components/layout/AccountHeader";
import { getSocialLinkUrls, normalizeSocialLink } from "../../../shared/utils/socialLinks";

const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const fieldLabelClass = "text-base font-semibold";
const fieldInputClass = "h-12 rounded-xl border-control/60 bg-white px-4 shadow-none focus-visible:border-ring focus-visible:ring-ring/20 md:text-base";
const primaryButton = "h-12 rounded-full px-6 text-base font-semibold hover:bg-primary-hover";
const secondaryButton = "h-12 rounded-full bg-white px-5 text-base font-semibold text-brand-link hover:bg-muted";
const cardGrid = "grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]";

function ProfileCard({ id, title, icon: Icon, children }: {
    id: string;
    title: string;
    icon: LucideIcon;
    children: ReactNode;
}) {
    return (
        <section aria-labelledby={id} className="min-w-0 rounded-3xl border bg-white p-5 shadow-xs sm:p-7">
            <h2 id={id} className="mb-6 flex items-center gap-3 border-b pb-5 text-xl font-bold tracking-tight sm:text-2xl">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-muted text-brand-link">
                    <Icon size={22} aria-hidden="true" />
                </span>
                {title}
            </h2>
            {children}
        </section>
    );
}

interface ProfileForm {
    name: string;
    bio: string;
    phone: string;
    country: string;
    billingAddress: string;
    socialLinks: { url: string }[];
}

export default function ProfilePage() {
    const { data: profile, isLoading, isError, refetch } = useProfile();
    const updateProfile = useUpdateProfile();
    const uploadAvatar = useUploadAvatar();
    const removeAvatar = useDeleteAvatar();
    const { user } = useAuth();
    const twoFactor = useTwoFactorStatus();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const addLinkRef = useRef<HTMLButtonElement>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [avatarError, setAvatarError] = useState("");
    const { control, register, handleSubmit, reset, formState: { dirtyFields, errors } } = useForm<ProfileForm>({
        mode: "onTouched",
    });
    const { fields, append, remove } = useFieldArray({ control, name: "socialLinks" });
    const draftSocialLinks = useWatch({ control, name: "socialLinks" });

    const name = profile?.name ?? "";
    const bio = profile?.bio ?? "";
    const phone = profile?.phone ?? "";
    const country = profile?.country ?? "";
    const billingAddress = profile?.billingAddress ?? "";
    const socialLinks = getSocialLinkUrls(profile?.socialLinks);

    const startEditing = (addLink = false) => {
        reset({ name, bio, phone, country, billingAddress, socialLinks: socialLinks.map((url) => ({ url })) });
        updateProfile.reset();
        setIsEditing(true);
        if (addLink) append({ url: "" });
    };

    const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setAvatarError("");
        uploadAvatar.reset();
        removeAvatar.reset();
        if (!file.type.startsWith("image/")) {
            setAvatarError("Please select an image file.");
            return;
        }
        if (file.size > MAX_AVATAR_SIZE) {
            setAvatarError("Image must be smaller than 5 MB.");
            return;
        }
        uploadAvatar.mutate(file);
    };

    const onSubmit = (data: ProfileForm) => {
        updateProfile.mutate({
            name: data.name.trim(),
            bio: data.bio,
            phone: data.phone,
            country: data.country,
            billingAddress: data.billingAddress,
            ...(dirtyFields.socialLinks && { socialLinks: getSocialLinkUrls(data.socialLinks.map(({ url }) => url)) }),
        }, { onSuccess: () => setIsEditing(false) });
    };

    const avatarBusy = uploadAvatar.isPending || removeAvatar.isPending;
    const role = user?.roles.includes("ADMIN") ? "Admin" : user?.roles.includes("SELLER") ? "Seller" : "Buyer";
    const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";

    if (isLoading || isError || !profile) {
        return (
            <main className="min-h-[calc(100dvh-73px)]">
                <AccountHeader title="My profile" />
                <div className="catalog-content py-6 sm:py-8">
                    {isLoading ? (
                        <div role="status" className="flex min-h-64 items-center justify-center gap-3 rounded-3xl border bg-white text-muted-foreground">
                            <Loader2 className="size-5 text-primary motion-safe:animate-spin" aria-hidden="true" />
                            Loading your profile…
                        </div>
                    ) : (
                        <div role="alert" className="rounded-3xl border bg-white px-5 py-14 text-center">
                            <h2 className="text-2xl font-bold tracking-tight">Unable to load your profile</h2>
                            <p className="mt-2 mb-5 text-muted-foreground">Please try again in a moment.</p>
                            <Button onClick={() => void refetch()} className={primaryButton}>Try again</Button>
                        </div>
                    )}
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-[calc(100dvh-73px)]">
            <header className="catalog-hero">
                <div className="catalog-content flex flex-col items-start gap-6 py-7 sm:flex-row sm:items-center md:gap-8 md:py-10">
                    <div className="relative shrink-0">
                        <Avatar key={profile.avatarUrl ?? "initials"} className="size-24 border-4 border-white bg-white shadow-md sm:size-32 lg:size-36">
                            {profile.avatarUrl && <AvatarImage src={profile.avatarUrl} alt={`${name || "Your"} profile picture`} />}
                            <AvatarFallback className="bg-muted text-3xl font-bold tracking-tight text-brand-link sm:text-5xl">{initials}</AvatarFallback>
                        </Avatar>
                        <Button
                            type="button" size="icon" aria-label="Change profile picture" title="Change profile picture"
                            aria-describedby="picture-help" disabled={avatarBusy}
                            className="home-focus absolute right-0 bottom-0 size-11 rounded-full border-[3px] border-white shadow-sm hover:bg-primary-hover"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            {avatarBusy ? <Loader2 className="size-5 motion-safe:animate-spin" aria-hidden="true" /> : <Camera className="size-5" aria-hidden="true" />}
                        </Button>
                        <input ref={fileInputRef} type="file" accept="image/*" aria-label="Upload profile picture" className="hidden" onChange={handleAvatarChange} />
                    </div>
                    <div className="flex w-full min-w-0 flex-1 flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-3">
                                <h1 className="max-w-full text-4xl font-bold tracking-[-0.04em] wrap-anywhere lg:text-5xl">{name || "My profile"}</h1>
                                <span className="glass-surface inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold text-brand-link">
                                    <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" /> {role} account
                                </span>
                            </div>
                            {bio && <p className="mt-3 max-w-2xl leading-relaxed whitespace-pre-line text-muted-foreground wrap-anywhere sm:text-lg">{bio}</p>}
                            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                                <span id="picture-help">Profile picture · Images up to 5 MB</span>
                                {profile.avatarUrl && (
                                    <button type="button" disabled={avatarBusy} className="home-focus cursor-pointer rounded-sm font-semibold text-brand-link underline underline-offset-4 disabled:opacity-50"
                                        onClick={() => { setAvatarError(""); uploadAvatar.reset(); removeAvatar.mutate(); }}>
                                        {removeAvatar.isPending ? "Removing…" : "Remove picture"}
                                    </button>
                                )}
                            </div>
                            {(avatarError || uploadAvatar.error || removeAvatar.error) && (
                                <p role="alert" className="mt-3 w-fit rounded-xl bg-red-50 px-3 py-2 text-sm text-destructive">
                                    {avatarError || (uploadAvatar.error ? "Upload failed. Please try again." : "Could not remove your picture. Please try again.")}
                                </p>
                            )}
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-3 max-[23rem]:[&>*]:px-3">
                            <Button asChild variant="outline" className="glass-surface home-focus h-12 rounded-full px-5 text-base font-semibold hover:[--glass-opacity:75%]">
                                <Link to="/settings"><Settings aria-hidden="true" /> Settings</Link>
                            </Button>
                            {!isEditing && (
                                <Button type="button" onClick={() => startEditing()} className={primaryButton}>
                                    <Pencil aria-hidden="true" /> Edit profile
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            </header>
            <div className="catalog-content py-6 sm:py-8">
                {updateProfile.isSuccess && (
                    <p role="status" className="mb-5 flex items-center gap-2 rounded-2xl bg-emerald-50 p-4 font-medium text-emerald-800">
                        <Check className="size-5" aria-hidden="true" /> Profile saved successfully.
                    </p>
                )}
                {isEditing ? (
                    <form onSubmit={handleSubmit(onSubmit)}>
                        <fieldset disabled={updateProfile.isPending} className={`${cardGrid} min-w-0 disabled:opacity-70`}>
                            <ProfileCard id="account-details-heading" title="Edit your profile" icon={UserRound}>
                                <div className="grid gap-5 sm:grid-cols-2">
                                    <div className="min-w-0 space-y-2.5">
                                        <Label htmlFor="profile-name" className={fieldLabelClass}>Display name</Label>
                                        <Input id="profile-name" autoFocus autoComplete="nickname" placeholder="Your display name" className={fieldInputClass} aria-invalid={!!errors.name} aria-describedby={errors.name ? "profile-name-help profile-name-error" : "profile-name-help"} {...register("name", { validate: (value) => value.trim().length > 0 || "Please enter your display name." })} />
                                        <p id="profile-name-help" className="text-sm leading-5 text-muted-foreground">Choose the name shown on your profile.</p>
                                        {errors.name && <p id="profile-name-error" role="alert" className="text-sm text-destructive">{errors.name.message}</p>}
                                    </div>
                                    <div className="min-w-0 space-y-2.5">
                                        <Label htmlFor="profile-email" className={fieldLabelClass}>Email address</Label>
                                        <Input id="profile-email" type="email" readOnly value={user?.email ?? ""} className={`${fieldInputClass} border-border bg-muted/40 text-muted-foreground`} aria-describedby="profile-email-help" />
                                        <p id="profile-email-help" className="text-sm leading-5 text-muted-foreground">Your login email stays the same when you change your display name.</p>
                                    </div>
                                    <div className="min-w-0 space-y-2.5">
                                        <Label htmlFor="profile-phone" className={fieldLabelClass}>Phone number</Label>
                                        <Input id="profile-phone" type="tel" autoComplete="tel" className={fieldInputClass} placeholder="+60123456789" {...register("phone")} />
                                    </div>
                                    <div className="min-w-0 space-y-2.5">
                                        <Label htmlFor="profile-country" className={fieldLabelClass}>Country / region</Label>
                                        <Input id="profile-country" autoComplete="country-name" className={fieldInputClass} placeholder="Malaysia" {...register("country")} />
                                    </div>
                                    <div className="min-w-0 space-y-2.5 sm:col-span-2">
                                        <Label htmlFor="profile-address" className={fieldLabelClass}>Billing address</Label>
                                        <Input id="profile-address" autoComplete="street-address" className={fieldInputClass} placeholder="Street, city, postcode" {...register("billingAddress")} />
                                    </div>
                                    <div className="space-y-2.5 sm:col-span-2">
                                        <Label htmlFor="profile-bio" className={fieldLabelClass}>About you</Label>
                                        <textarea id="profile-bio" rows={3} className="w-full resize-y rounded-xl border border-control/60 bg-white px-4 py-3 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 disabled:opacity-50" placeholder="Tell us a little about yourself" {...register("bio")} />
                                    </div>
                                </div>
                            </ProfileCard>
                            <ProfileCard id="profile-social-links" title="Social links" icon={Link2}>
                                <p id="profile-social-help" className="text-base text-muted-foreground">Add links to your social profiles or website.</p>
                                {fields.length > 0 && (
                                    <ul className="mt-4 space-y-3">
                                        {fields.map((field, index) => {
                                            const inputId = `profile-social-${field.id}`;
                                            const error = errors.socialLinks?.[index]?.url;
                                            const platform = getSocialPlatform(draftSocialLinks?.[index]?.url ?? "");
                                            return (
                                                <li key={field.id}>
                                                    <Label htmlFor={inputId} className="sr-only">Social link {index + 1}</Label>
                                                    <div className="flex items-center gap-2">
                                                        <div className="relative min-w-0 flex-1">
                                                            <SocialLinkIcon icon={platform?.icon} className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-brand-link" />
                                                            <Input
                                                                id={inputId}
                                                                inputMode="url"
                                                                autoCapitalize="none"
                                                                spellCheck={false}
                                                                placeholder="instagram.com/username"
                                                                className={`${fieldInputClass} pl-9`}
                                                                aria-invalid={!!error}
                                                                aria-describedby={error ? `${inputId}-error` : "profile-social-help"}
                                                                {...register(`socialLinks.${index}.url`, {
                                                                    validate: (value) => !value.trim() || !!normalizeSocialLink(value) || "Enter a URL like instagram.com/username.",
                                                                })}
                                                            />
                                                        </div>
                                                        <Button type="button" variant="ghost" size="icon" aria-label={`Remove social link ${index + 1}`} title="Remove link" className="size-11 rounded-full text-brand-link hover:bg-muted" onClick={() => { remove(index); addLinkRef.current?.focus(); }}>
                                                            <X aria-hidden="true" />
                                                        </Button>
                                                    </div>
                                                    {error && <p id={`${inputId}-error`} role="alert" className="mt-1.5 text-sm text-destructive">{error.message}</p>}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                                <Button ref={addLinkRef} type="button" variant="outline" className={`${secondaryButton} mt-4`} onClick={() => append({ url: "" })}>
                                    <Plus aria-hidden="true" /> Add link
                                </Button>
                            </ProfileCard>
                        </fieldset>
                        {updateProfile.error && (
                            <p role="alert" className="mt-5 text-sm text-red-700">
                                {updateProfile.error instanceof SocialLinksSaveError
                                    ? updateProfile.error.message
                                    : "Failed to save your profile. Please try again."}
                            </p>
                        )}
                        <div className="mt-6 flex flex-col justify-end gap-3 border-t pt-5 sm:flex-row">
                            <Button type="button" variant="outline" disabled={updateProfile.isPending} className={secondaryButton} onClick={() => { updateProfile.reset(); setIsEditing(false); }}>Cancel</Button>
                            <Button type="submit" disabled={updateProfile.isPending} className={primaryButton}>{updateProfile.isPending ? "Saving…" : "Save changes"}</Button>
                        </div>
                    </form>
                ) : (
                    <div className={cardGrid}>
                        <ProfileCard id="account-details-heading" title="Account details" icon={UserRound}>
                            <dl className="grid gap-6 sm:grid-cols-2 sm:gap-8">
                                {[
                                    { label: "Email address", value: user?.email },
                                    { label: "Phone number", value: phone },
                                    { label: "Account role", value: role },
                                    { label: "Country / region", value: country },
                                    { label: "Billing address", value: billingAddress },
                                ].map(({ label, value }) => (
                                    <div key={label} className="min-w-0">
                                        <dt className="text-sm text-muted-foreground">{label}</dt>
                                        <dd className="mt-1.5 font-semibold whitespace-pre-line wrap-anywhere">
                                            {value || <span className="font-normal text-muted-foreground">Not provided</span>}
                                        </dd>
                                    </div>
                                ))}
                                <div>
                                    <dt className="text-sm text-muted-foreground">Two-factor authentication</dt>
                                    <dd className="mt-1.5 flex flex-wrap items-center gap-3">
                                        {twoFactor.isLoading ? "Checking…" : twoFactor.isError ? "Unavailable" : twoFactor.data?.enabled ? (
                                            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800">
                                                <Check className="size-4" aria-hidden="true" /> Enabled
                                            </span>
                                        ) : (
                                            <>
                                                <span className="rounded-full bg-muted px-3 py-1.5 text-sm font-semibold text-brand-link">Not enabled</span>
                                                <Link to="/settings" className="home-focus rounded-sm font-semibold text-brand-link underline underline-offset-4">Set up</Link>
                                            </>
                                        )}
                                    </dd>
                                </div>
                            </dl>
                        </ProfileCard>
                        <ProfileCard id="profile-social-links" title="Social links" icon={Link2}>
                            {socialLinks.length > 0 ? (
                                <ul className="grid gap-3">
                                    {socialLinks.map((url) => {
                                        const platform = getSocialPlatform(url);
                                        const displayUrl = url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
                                        return (
                                            <li key={url} className="min-w-0">
                                                <a href={url} target="_blank" rel="noopener noreferrer" title={url} className="home-focus group flex min-h-16 items-center gap-2 rounded-2xl bg-muted/35 p-3 sm:gap-3 text-brand-link transition-colors hover:bg-muted">
                                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white sm:size-10 text-brand-link">
                                                        <SocialLinkIcon icon={platform?.icon} className="size-5" />
                                                    </span>
                                                    <span className="min-w-0 flex-1 wrap-anywhere">
                                                        {platform && <span className="block font-semibold">{platform.name}</span>}
                                                        <span className={`block group-hover:underline group-hover:underline-offset-4 ${platform ? "text-sm text-muted-foreground" : "text-sm font-semibold sm:text-base"}`}>{displayUrl}</span>
                                                    </span>
                                                    <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
                                                    <span className="sr-only"> (opens in a new tab)</span>
                                                </a>
                                            </li>
                                        );
                                    })}
                                </ul>
                            ) : (
                                <div className="space-y-4">
                                    <p className="text-muted-foreground">No links added yet.</p>
                                    <Button type="button" variant="outline" className={secondaryButton} onClick={() => startEditing(true)}>
                                        <Plus aria-hidden="true" /> Add link
                                    </Button>
                                </div>
                            )}
                        </ProfileCard>
                    </div>
                )}
            </div>
        </main>
    );
}
