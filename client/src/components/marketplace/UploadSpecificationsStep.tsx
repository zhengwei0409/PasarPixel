import { specificationSourceKey, uploadSpecificationDefaults } from "../../lib/uploadSpecificationsState";
import { detectAssetFormats } from "../../lib/detectAssetFormat";
import { useState } from "react";
import {
    ArrowLeft,
    ArrowRight,
    Check,
    FileArchive,
    Loader2,
    SlidersHorizontal,
} from "lucide-react";
import {
    FORMAT_OPTIONS,
    ORIENTATION_OPTIONS,
    specificationsError,
    type AssetSpecifications,
} from "../../lib/assetSpecifications";
import type { AssetWithFiles, AudioType } from "../../types/asset";
import { useUpdateAsset } from "../../hooks/useAsset";
import { getErrorMessage } from "../../lib/errors";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "../ui/select";

const labels = {
    IMAGE: "Image",
    VIDEO: "Video",
    THREE_D_MODEL: "3D model",
    ANIMATION: "Animation",
    FONT: "Font",
    SOUND_EFFECT: "Audio",
};
const fieldClass =
    "h-12 data-[size=default]:h-12 w-full rounded-xl border-control/60 bg-white px-4 text-base shadow-none md:text-base";

interface Props {
    asset: AssetWithFiles;
    onBack: () => void;
    onNext: () => void;
}

export default function UploadSpecificationsStep(props: Props) {
    const sourceKey = specificationSourceKey(props.asset);
    const [initialSourceKey] = useState(sourceKey);
    return (
        <SpecificationsForm
            key={sourceKey}
            {...props}
            useSavedSpecifications={sourceKey === initialSourceKey}
        />
    );
}

function SpecificationsForm({
    asset,
    onBack,
    onNext,
    useSavedSpecifications,
}: Props & { useSavedSpecifications: boolean }) {
    const update = useUpdateAsset();
    const options = FORMAT_OPTIONS[asset.category];
    const originals = asset.files.filter((file) => file.purpose === "ORIGINAL");
    const detected = detectAssetFormats(asset.category, asset.files);
    const [initial] = useState(() =>
        uploadSpecificationDefaults(asset, useSavedSpecifications),
    );
    const [formatOverride, setFormatOverride] = useState<string | undefined>(
        initial.format || undefined,
    );
    const format = formatOverride ?? detected[0] ?? "";
    const [orientation, setOrientation] = useState(initial.orientation);
    const [measurements, setMeasurements] = useState(initial.measurements);
    const [audioType, setAudioType] = useState<AudioType | "">(
        asset.audioType ?? "",
    );
    const [error, setError] = useState("");
    const [saved, setSaved] = useState(false);
    const visual = asset.category === "IMAGE" || asset.category === "VIDEO";
    const timed =
        asset.category === "VIDEO" || asset.category === "SOUND_EFFECT";
    const dirty = () => {
        setSaved(false);
        setError("");
    };
    const measurement = (
        field: keyof typeof measurements,
        label: string,
        placeholder: string,
    ) => (
        <div className="min-w-0 space-y-2.5">
            <Label htmlFor={`spec-${field}`}>{label}</Label>
            <Input
                id={`spec-${field}`}
                type="number"
                min={field === "width" || field === "height" ? "1" : "0.001"}
                step={field === "width" || field === "height" ? "1" : "any"}
                placeholder={placeholder}
                value={measurements[field]}
                className={fieldClass}
                onChange={(event) => {
                    dirty();
                    setMeasurements((previous) => ({
                        ...previous,
                        [field]: event.target.value,
                    }));
                }}
            />
        </div>
    );

    const save = async (next: boolean) => {
        setError("");
        setSaved(false);
        const specifications: AssetSpecifications = {
            formats: format ? [format] : [],
            ...(visual && orientation ? { orientation } : {}),
        };
        for (const field of [
            ...(visual ? (["width", "height"] as const) : []),
            ...(timed ? (["durationSeconds"] as const) : []),
            ...(asset.category === "VIDEO" ? (["frameRate"] as const) : []),
        ]) {
            if (measurements[field] !== "")
                specifications[field] = Number(measurements[field]);
        }
        const validationError = specificationsError(
            asset.category,
            specifications,
        );
        if (validationError) {
            setError(validationError);
            return;
        }
        if (asset.category === "SOUND_EFFECT" && !audioType) {
            setError("Choose music or sound effect.");
            return;
        }
        try {
            await update.mutateAsync({
                assetId: asset.id,
                payload: {
                    technicalSpecifications: specifications,
                    ...(asset.category === "SOUND_EFFECT" && audioType
                        ? { audioType }
                        : {}),
                },
            });
            setSaved(true);
            if (next) onNext();
        } catch (err) {
            setError(getErrorMessage(err));
        }
    };

    return (
        <section className="rounded-3xl border bg-white p-5 shadow-xs sm:p-7" aria-labelledby="specifications-heading">
            <div className="mb-6 flex flex-wrap items-center gap-3">
                <h2 id="specifications-heading" className="text-2xl font-bold tracking-tight">Technical specifications</h2>
                <span className="rounded-full bg-muted px-3 py-1.5 text-sm font-semibold text-brand-link">
                    {labels[asset.category]}
                </span>
            </div>
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    void save(true);
                }}
                className="space-y-8"
            >
                <fieldset
                    disabled={update.isPending}
                    className="min-w-0 space-y-7 disabled:opacity-70"
                >
                    <div className="space-y-4">
                        <h3 className="flex items-center gap-2 text-lg font-semibold">
                            <SlidersHorizontal
                                className="size-4 text-brand-link"
                                aria-hidden="true"
                            />
                            File format
                        </h3>
                        <p
                            id="format-help"
                            className="text-sm text-muted-foreground"
                        >
                            {detected.length > 1
                                ? "Multiple source formats detected. Choose the main format for this asset."
                                : detected.length === 1
                                  ? `Detected ${options.find((option) => option.value === detected[0])?.label} from your source file. You can change it below.`
                                  : "Choose the main file format. For ZIP bundles, select the format of the asset inside."}
                        </p>
                        <fieldset
                            aria-describedby="format-help"
                            className="min-w-0 flex flex-wrap gap-3"
                        >
                            <legend className="sr-only">
                                Download file format (required)
                            </legend>
                            {options.map((option) => (
                                <label
                                    key={option.value}
                                    className={`flex cursor-pointer items-center gap-2.5 rounded-full border px-4 py-3 text-sm ${format === option.value ? "border-primary bg-muted/60 font-semibold text-brand-link" : "border-border bg-white text-muted-foreground hover:border-brand-lavender"}`}
                                >
                                    <input
                                        type="radio"
                                        name="asset-file-format"
                                        value={option.value}
                                        className="size-4 accent-primary"
                                        checked={format === option.value}
                                        onChange={() => {
                                            dirty();
                                            setFormatOverride(option.value);
                                        }}
                                    />
                                    {option.label}
                                </label>
                            ))}
                        </fieldset>
                    </div>
                    {(visual || timed) && (
                        <div className="space-y-5 border-t pt-6">
                            <div>
                                <h3 className="text-lg font-semibold">Attributes</h3>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    Add specifications for your main source
                                    file. Measurements are optional.
                                </p>
                            </div>
                            <div className="grid gap-5 md:grid-cols-2">
                                {asset.category === "SOUND_EFFECT" && (
                                    <div className="min-w-0 space-y-2.5">
                                        <Label htmlFor="spec-audio-type">
                                            Audio type
                                        </Label>
                                        <Select
                                            disabled={update.isPending}
                                            value={audioType}
                                            onValueChange={(value) => {
                                                dirty();
                                                setAudioType(
                                                    value as AudioType,
                                                );
                                            }}
                                        >
                                            <SelectTrigger
                                                id="spec-audio-type"
                                                className={fieldClass}
                                            >
                                                <SelectValue placeholder="Choose audio type" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="MUSIC">
                                                    Music
                                                </SelectItem>
                                                <SelectItem value="SOUND_EFFECT">
                                                    Sound effect
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}
                                {visual && (
                                    <>
                                        <div className="min-w-0 space-y-2.5">
                                            <Label htmlFor="spec-orientation">
                                                Orientation
                                            </Label>
                                            <Select
                                                disabled={update.isPending}
                                                value={
                                                    orientation || "unspecified"
                                                }
                                                onValueChange={(value) => {
                                                    dirty();
                                                    setOrientation(
                                                        value === "unspecified"
                                                            ? ""
                                                            : value,
                                                    );
                                                }}
                                            >
                                                <SelectTrigger
                                                    id="spec-orientation"
                                                    className={fieldClass}
                                                >
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="unspecified">
                                                        Not specified
                                                    </SelectItem>
                                                    {ORIENTATION_OPTIONS.map(
                                                        (option) => (
                                                            <SelectItem
                                                                key={
                                                                    option.value
                                                                }
                                                                value={
                                                                    option.value
                                                                }
                                                            >
                                                                {option.label}
                                                            </SelectItem>
                                                        ),
                                                    )}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="grid gap-3 min-[390px]:grid-cols-2">
                                            {measurement(
                                                "width",
                                                "Width (pixels)",
                                                "e.g. 1920",
                                            )}
                                            {measurement(
                                                "height",
                                                "Height (pixels)",
                                                "e.g. 1080",
                                            )}
                                        </div>
                                    </>
                                )}
                                {timed &&
                                    measurement(
                                        "durationSeconds",
                                        "Duration (seconds)",
                                        "e.g. 30",
                                    )}
                                {asset.category === "VIDEO" &&
                                    measurement(
                                        "frameRate",
                                        "Frame rate (fps)",
                                        "e.g. 24, 30, or 60",
                                    )}
                            </div>
                        </div>
                    )}
                    <div className="rounded-2xl bg-muted/40 p-5">
                        <p className="mb-3 flex items-center gap-2 text-sm font-medium">
                            <FileArchive
                                className="size-4 text-ring"
                                aria-hidden="true"
                            />
                            Source files from Step 1
                        </p>
                        {originals.length ? (
                            <ul className="space-y-1.5 text-sm text-muted-foreground">
                                {originals.map((file) => (
                                    <li key={file.id} className="truncate">
                                        {file.fileUrl.split("?")[0].split("/").pop()}
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                No source files uploaded yet. Return to Step 1
                                to add them.
                            </p>
                        )}
                    </div>
                </fieldset>
                {error && (
                    <p
                        role="alert"
                        className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive"
                    >
                        {error}
                    </p>
                )}
                {saved && (
                    <p
                        role="status"
                        className="rounded-xl border border-border bg-muted p-3 text-sm text-brand-link"
                    >
                        Technical specifications saved to your draft.
                    </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5 max-sm:flex-col max-sm:items-stretch">
                    <Button
                        type="button"
                        variant="ghost"
                        disabled={update.isPending}
                        className="h-12 rounded-full px-4 text-base font-semibold text-brand-link"
                        onClick={onBack}
                    >
                        <ArrowLeft className="size-4" />
                        Back
                    </Button>
                    <div className="flex gap-3 max-sm:flex-col">
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={update.isPending}
                            className="h-12 rounded-full px-5 text-base font-semibold hover:bg-brand-lavender/50"
                            onClick={() => void save(false)}
                        >
                            <Check className="size-4" />
                            Save draft
                        </Button>
                        <Button
                            type="submit"
                            disabled={update.isPending}
                            className="min-h-12 h-auto rounded-full px-6 py-2 text-base font-semibold whitespace-normal hover:bg-primary-hover"
                        >
                            {update.isPending ? (
                                <>
                                    <Loader2 className="size-4 animate-spin" />
                                    Saving…
                                </>
                            ) : (
                                <>
                                    Next step
                                    <ArrowRight className="size-4" />
                                </>
                            )}
                        </Button>
                    </div>
                </div>
            </form>
        </section>
    );
}
