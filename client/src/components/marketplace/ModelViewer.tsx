import "@google/model-viewer";
import { useEffect, useRef, useState } from "react";
import { PreviewUnavailable } from "./MediaPreview";

declare module "react" {
    // eslint-disable-next-line @typescript-eslint/no-namespace -- Register a custom intrinsic element with React.
    namespace JSX {
        interface IntrinsicElements {
            "model-viewer": React.DetailedHTMLProps<
                React.HTMLAttributes<HTMLElement> & {
                    src: string;
                    alt?: string;
                    "camera-controls"?: boolean;
                    "auto-rotate"?: boolean;
                    "shadow-intensity"?: string | number;
                    "environment-image"?: string;
                    exposure?: string | number;
                    poster?: string;
                },
                HTMLElement
            >;
        }
    }
}

interface Props {
    src: string;
    alt: string;
    poster?: string;
}

let webGLAvailable: boolean | undefined;

function supportsWebGL2() {
    if (webGLAvailable !== undefined) return webGLAvailable;
    try {
        const context = document.createElement("canvas").getContext("webgl2");
        webGLAvailable = context !== null;
        context?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
        webGLAvailable = false;
    }
    return webGLAvailable;
}

export default function ModelViewer({ src, alt, poster }: Props) {
    const [supports3D] = useState(supportsWebGL2);
    const ref = useRef<HTMLElement>(null);
    const [progress, setProgress] = useState(0);
    const [loaded, setLoaded] = useState(false);
    const [showHint, setShowHint] = useState(true);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;

        let isLoaded = false;
        const onError = () => {
            clearTimeout(timer);
            setFailed(true);
        };
        let timer = setTimeout(onError, 30_000);
        const onProgress = (e: Event) => {
            clearTimeout(timer);
            if (!isLoaded) timer = setTimeout(onError, 30_000);
            const detail = (e as CustomEvent<{ totalProgress: number }>).detail;
            if (detail) setProgress(detail.totalProgress);
        };
        const onLoad = () => {
            isLoaded = true;
            clearTimeout(timer);
            setLoaded(true);
        };

        el.addEventListener("progress", onProgress);
        el.addEventListener("load", onLoad);
        el.addEventListener("error", onError);
        return () => {
            el.removeEventListener("progress", onProgress);
            el.removeEventListener("load", onLoad);
            el.removeEventListener("error", onError);
            clearTimeout(timer);
        };
    }, [attempt, src]);

    if (!supports3D) return <PreviewUnavailable poster={poster} alt={alt} detail="This device can’t display interactive 3D previews." />;

    if (failed) {
        return <PreviewUnavailable poster={poster} alt={alt} onRetry={() => {
            setProgress(0);
            setLoaded(false);
            setFailed(false);
            setShowHint(true);
            setAttempt((previous) => previous + 1);
        }} />;
    }

    const dismissHint = () => setShowHint(false);

    return (
        <div className="relative h-full w-full">
            <model-viewer
                ref={ref}
                src={src}
                alt={alt}
                poster={poster}
                camera-controls
                auto-rotate
                shadow-intensity="1"
                exposure="1"
                style={{ width: "100%", height: "100%", backgroundColor: "var(--muted)" }}
            />

            {!loaded && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-3">
                    <div className="h-1 w-full overflow-hidden rounded-full bg-black/10">
                        <div
                            className="h-full bg-primary transition-[width] duration-150 motion-reduce:transition-none"
                            style={{ width: `${Math.round(progress * 100)}%` }}
                        />
                    </div>
                    <p className="mt-1 text-center text-xs text-muted-foreground">
                        Loading 3D model… {Math.round(progress * 100)}%
                    </p>
                </div>
            )}

            {loaded && showHint && (
                <button
                    type="button"
                    onClick={dismissHint}
                    onPointerDown={dismissHint}
                    className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs text-white shadow-sm transition-opacity hover:opacity-80"
                >
                    Drag to rotate · scroll to zoom
                </button>
            )}
        </div>
    );
}
