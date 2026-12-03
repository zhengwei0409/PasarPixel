import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";

export function PreviewUnavailable({ poster, alt, detail, onRetry }: {
    poster?: string | null;
    alt?: string;
    detail?: string;
    onRetry?: () => void;
}) {
    return (
        <div className="relative flex h-full w-full flex-col items-center justify-center gap-2 bg-muted p-4 text-center text-sm text-muted-foreground">
            {poster && <ImageWithFallback src={poster} alt={alt ?? ""} className="absolute inset-0 size-full object-cover" fallback={null} />}
            <div className="relative grid justify-items-center gap-2 rounded-xl bg-card px-4 py-3" role="status">
                <ImageOff className="size-5 text-brand-link" aria-hidden="true" />
                <span>Preview unavailable</span>
                {detail && <span>{detail}</span>}
                {onRetry && <Button variant="outline" onClick={onRetry}>Retry preview</Button>}
            </div>
        </div>
    );
}

export function MediaPreview({ src, kind, poster, alt }: {
    src: string;
    kind: "audio" | "video";
    poster?: string;
    alt: string;
}) {
    const [failed, setFailed] = useState(false);

    if (failed) return <PreviewUnavailable poster={poster} alt={alt} onRetry={() => setFailed(false)} />;

    const Media = kind;
    return (
        <div className={cn("flex h-full w-full flex-col items-center justify-center", kind === "audio" && "gap-4 p-6")}>
            {kind === "audio" && <p className="text-sm text-muted-foreground">Audio preview</p>}
            <Media
                src={src}
                aria-label={`${alt} ${kind} preview`}
                poster={kind === "video" ? poster : undefined}
                controls
                controlsList="nodownload"
                preload="metadata"
                className={kind === "video" ? "h-full w-full object-cover" : "w-full"}
                onError={() => setFailed(true)}
            />
        </div>
    );
}
