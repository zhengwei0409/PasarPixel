import { Package } from "lucide-react";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import type { OrderItem } from "@/types/order";

export default function OrderThumbnail({ item }: { item?: OrderItem }) {
    const image = item?.asset.files.find((file) => file.purpose === "PREVIEW" && file.fileType.startsWith("image/"))
        ?? item?.asset.files.find((file) => file.previewUrl && file.fileType.startsWith("image/"));
    return (
        <span className="grid size-full place-items-center overflow-hidden rounded-2xl bg-linear-to-br from-brand-peach via-muted to-brand-lavender/70 text-brand-link">
            <ImageWithFallback src={image?.previewUrl ?? image?.fileUrl} alt="" loading="lazy" className="size-full object-cover" fallback={<Package className="size-7" aria-hidden="true" />} />
        </span>
    );
}
