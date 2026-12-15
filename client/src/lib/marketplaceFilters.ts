import { FORMAT_OPTIONS, ORIENTATION_OPTIONS } from "./assetSpecifications";
import type { AssetCategory, BrowseAssetsParams } from "../types/asset";

type Option = { value: string; label: string };
type RangeKey = "minPrice" | "videoMinDuration" | "audioMinDuration";
type FormatKey = "modelFormat" | "imageFormat" | "videoFormat" | "animationFormat" | "fontFormat" | "audioFormat";

export type FilterGroup =
    | { type: "range"; key: RangeKey; maxKey: "maxPrice" | "videoMaxDuration" | "audioMaxDuration"; label: string }
    | { type: "single"; key: "listingType" | "isAiGenerated"; label: string; options: Option[] }
    | { type: "multi"; key: FormatKey | "imageOrientation" | "videoOrientation" | "audioType"; label: string; options: Option[] }
    | { type: "select"; key: "imageMinResolution" | "videoMinResolution" | "videoMinFrameRate"; label: string; options: Option[]; note?: string };

const general: FilterGroup[] = [
    { type: "range", key: "minPrice", maxKey: "maxPrice", label: "Price range" },
    { type: "single", key: "listingType", label: "Listing type", options: [
        { value: "TRADITIONAL", label: "Traditional" }, { value: "BLOCKCHAIN", label: "Blockchain" },
    ] },
    { type: "single", key: "isAiGenerated", label: "Creation source", options: [
        { value: "true", label: "AI-generated" }, { value: "false", label: "Human-made" },
    ] },
];

const formatKeys: Record<AssetCategory, FormatKey> = {
    IMAGE: "imageFormat", VIDEO: "videoFormat", THREE_D_MODEL: "modelFormat",
    SOUND_EFFECT: "audioFormat", FONT: "fontFormat", ANIMATION: "animationFormat",
};

export function groupsFor(category?: AssetCategory): FilterGroup[] {
    if (!category) return general;
    const groups: FilterGroup[] = [
        ...general,
        { type: "multi", key: formatKeys[category], label: category === "ANIMATION" ? "Download file format" : "File format", options: FORMAT_OPTIONS[category] },
    ];
    if (category === "IMAGE" || category === "VIDEO") {
        const image = category === "IMAGE";
        groups.push(
            { type: "multi", key: image ? "imageOrientation" : "videoOrientation", label: "Orientation", options: ORIENTATION_OPTIONS },
            {
                type: "select", key: image ? "imageMinResolution" : "videoMinResolution", label: "Minimum resolution",
                options: image
                    ? [{ value: "1920", label: "HD — 1920px+" }, { value: "3840", label: "4K — 3840px+" }]
                    : [{ value: "720", label: "HD — 720p+" }, { value: "1080", label: "Full HD — 1080p+" }, { value: "2160", label: "4K — 2160p+" }],
                note: `Measured by the ${image ? "longest" : "shorter"} side.`,
            },
        );
    }
    if (category === "VIDEO") groups.push(
        { type: "select", key: "videoMinFrameRate", label: "Minimum frame rate", options: ["24", "30", "60"].map((value) => ({ value, label: `${value} fps+` })) },
        { type: "range", key: "videoMinDuration", maxKey: "videoMaxDuration", label: "Duration (seconds)" },
    );
    if (category === "SOUND_EFFECT") groups.push(
        { type: "multi", key: "audioType", label: "Audio type", options: [{ value: "MUSIC", label: "Music" }, { value: "SOUND_EFFECT", label: "Sound effect" }] },
        { type: "range", key: "audioMinDuration", maxKey: "audioMaxDuration", label: "Duration (seconds)" },
    );
    return groups;
}

export function clearGroups(params: URLSearchParams, groups: FilterGroup[]) {
    for (const group of groups) {
        params.delete(group.key);
        if (group.type === "range") params.delete(group.maxKey);
    }
}

const categoryGroups = (Object.keys(formatKeys) as AssetCategory[]).flatMap((category) =>
    groupsFor(category).filter((group) => !general.includes(group)),
);

export function categoryParams(params: URLSearchParams, category: string) {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (category === next.get("category")) return next;
    // Keep general filters, sorting and view while changing category.
    clearGroups(next, categoryGroups);
    if (category === "ALL") next.delete("category");
    else next.set("category", category);
    return next;
}

export function readFilters(search: URLSearchParams, groups: FilterGroup[]) {
    const filters: BrowseAssetsParams = {};
    const chips: { key: string; value: string; label: string }[] = [];
    for (const group of groups) {
        const { key } = group;
        if (group.type === "range") {
            for (const field of [group.key, group.maxKey]) {
                const value = search.get(field)?.trim();
                if (!value || !Number.isFinite(Number(value)) || Number(value) < 0) continue;
                filters[field] = Number(value);
                const limit = field === key ? "Min" : "Max";
                chips.push({ key: field, value, label: key === "minPrice" ? `${limit} price: ${value}` : `${limit} duration: ${value}s` });
            }
        } else if (group.type === "multi") {
            const selected = group.options.filter((option) => search.getAll(key).includes(option.value));
            if (selected.length) filters[group.key] = selected.map((option) => option.value).join(",");
            for (const option of selected) chips.push({ key, ...option });
        } else {
            const selected = group.options.find((option) => option.value === search.get(key));
            if (!selected) continue;
            chips.push({ key, ...selected });
            if (group.type === "select") filters[group.key] = Number(selected.value);
            else if (key === "isAiGenerated") filters.isAiGenerated = selected.value === "true";
            else filters.listingType = selected.value === "BLOCKCHAIN" ? "BLOCKCHAIN" : "TRADITIONAL";
        }
    }
    return { filters, chips };
}
