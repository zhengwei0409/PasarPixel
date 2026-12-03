import { useState, type ComponentProps, type ReactNode } from "react";

type Props = Omit<ComponentProps<"img">, "src" | "onError"> & {
    src?: string | null;
    fallback: ReactNode;
};

function ImagePreview({ fallback, ...props }: Props) {
    const [failed, setFailed] = useState(false);

    return failed ? fallback : <img {...props} src={props.src ?? undefined} onError={() => setFailed(true)} />;
}

export function ImageWithFallback({ src, fallback, ...props }: Props) {
    return src ? <ImagePreview key={src} {...props} src={src} fallback={fallback} /> : fallback;
}
