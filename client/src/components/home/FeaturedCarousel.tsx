import { useRef, useState, type Touch } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import camera from "@/assets/camera.webp";
import kopitiam from "@/assets/kopitiam.webp";
import skater from "@/assets/skater.webp";
import { AiBadge } from "@/components/marketplace/AiBadge";
import { cardThumbnailUrl } from "@/lib/assetThumbnail";
import { shopDisplay } from "@/lib/store";
import type { BrowseAssetItem } from "@/types/asset";

interface Slide {
    src: string;
    title: string;
    href: string;
    seller?: string;
    isAiGenerated?: boolean;
}

const categories: Slide[] = [
    { src: kopitiam, title: "Explore 3D models", href: "/marketplace?category=THREE_D_MODEL" },
    { src: camera, title: "Explore images", href: "/marketplace?category=IMAGE" },
    { src: skater, title: "Explore animations", href: "/marketplace?category=ANIMATION" },
];

export default function FeaturedCarousel({ assets }: { assets: BrowseAssetItem[] }) {
    const [index, setIndex] = useState(0);
    const [failed, setFailed] = useState<string[]>([]);
    const touchStart = useRef<Touch | null>(null);

    // Keep the illustrated opening slide and fill the remaining slots with recent work.
    const slides = [...categories];
    let slot = 1;
    for (const asset of assets) {
        const src = cardThumbnailUrl(asset);
        if (!src || failed.includes(src)) continue;
        slides[slot++] = {
            src, title: asset.title, href: `/assets/${asset.id}`,
            seller: shopDisplay(asset.seller).name, isAiGenerated: asset.isAiGenerated,
        };
        if (slot === slides.length) break;
    }
    const slide = slides[index];
    const move = (step: number) => setIndex((current) => (current + step + slides.length) % slides.length);

    return (
        <section
            aria-label="Featured assets"
            aria-roledescription="carousel"
            className="home-showcase"
            data-slide={index}
            onKeyDown={(event) => {
                if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                    event.preventDefault();
                    move(event.key === "ArrowLeft" ? -1 : 1);
                }
            }}
        >
            <div className="home-glows" aria-hidden="true"><span /><span /><span /></div>
            <div
                className="home-stage"
                onTouchStart={({ touches }) => { touchStart.current = touches.length === 1 ? touches[0] : null; }}
                onTouchCancel={() => { touchStart.current = null; }}
                onTouchEnd={({ changedTouches }) => {
                    const start = touchStart.current;
                    touchStart.current = null;
                    if (!start) return;
                    const dx = changedTouches[0].clientX - start.clientX;
                    const dy = changedTouches[0].clientY - start.clientY;
                    if (Math.abs(dx) > Math.max(40, Math.abs(dy))) move(dx < 0 ? 1 : -1);
                }}
            >
                <button type="button" className="home-arrow home-focus glass-surface" aria-label="Previous slide" onClick={() => move(-1)}>
                    <ChevronLeft aria-hidden="true" />
                </button>
                <Link to={slide.href} className="home-artwork home-focus" aria-label={slide.title} draggable={false}>
                    <div key={slide.href} className="home-slide">
                        <img
                            src={slide.src}
                            alt=""
                            draggable={false}
                            className={slide.seller ? "home-preview" : undefined}
                            onError={slide.seller ? () => setFailed((urls) => [...urls, slide.src]) : undefined}
                        />
                        {slide.isAiGenerated && <AiBadge className="absolute start-2 top-2" />}
                    </div>
                </Link>
                <button type="button" className="home-arrow home-focus glass-surface" aria-label="Next slide" onClick={() => move(1)}>
                    <ChevronRight aria-hidden="true" />
                </button>
            </div>
            <div className="home-caption glass-surface">
                <div aria-live="polite" aria-atomic="true" className="min-w-0">
                    <span className="sr-only">Slide {index + 1} of {slides.length}</span>
                    <Link to={slide.href} className="home-focus flex min-h-11 items-center gap-1 rounded-md hover:underline">
                        <span className="truncate">
                            {slide.title}{slide.seller && <> · by {slide.seller}</>}
                        </span>
                        <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
                    </Link>
                </div>
                <div className="flex shrink-0 items-center before:me-1 before:h-5 before:border-s before:border-control/40">
                    {slides.map((item, i) => (
                        <button key={i} type="button" aria-label={`Show slide ${i + 1}: ${item.title}`}
                            aria-current={i === index ? "true" : undefined}
                            className="home-dot home-focus" onClick={() => setIndex(i)} />
                    ))}
                </div>
            </div>
        </section>
    );
}
