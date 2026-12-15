import type { BrowseAssetItem } from "@/types/asset";

// Use a static file or thumbnail. Playable media belongs on the listing.
export function cardThumbnailUrl(asset: BrowseAssetItem): string | null {
    const image = asset.files.find((file) => file.fileType.startsWith("image/"));
    if (image) return image.previewUrl || image.fileUrl || null;

    const font = asset.files.find((file) => file.fileType.startsWith("font/") && file.previewUrl);
    return font?.previewUrl ?? null;
}
