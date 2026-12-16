import { useEffect, type ReactNode } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import "./AuthLayout.css";

export default function AuthLayout({ children, title, welcome, accent, artwork }: {
    children: ReactNode;
    title: string;
    welcome: string;
    accent: string;
    artwork: string;
}) {
    useEffect(() => {
        const previousTitle = document.title;
        document.title = `${title} | PasarPixel`;
        return () => { document.title = previousTitle; };
    }, [title]);

    return (
        <main className="auth-layout catalog-hero flex min-h-[calc(100dvh-73px)] items-center py-4 sm:py-8">
            <div className="home-content grid min-w-0 items-center gap-10 lg:grid-cols-[30rem_minmax(0,1fr)] xl:gap-20">
                <div className="mx-auto w-full min-w-0 max-w-[30rem]">
                    <Link to="/" className="home-focus inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-medium hover:underline">
                        <ArrowLeft className="size-4" aria-hidden="true" />
                        Back to home
                    </Link>
                    <div className="auth-panel glass-surface rounded-3xl border px-4 py-6 min-[360px]:px-6 sm:px-10 sm:py-8">
                        {children}
                    </div>
                </div>

                <aside className="hidden min-w-0 flex-col items-center gap-7 text-center lg:flex" aria-labelledby="auth-welcome">
                    <h2 id="auth-welcome" className="text-[clamp(3rem,4.6vw,4.5rem)] leading-[1.04] font-bold tracking-[-0.045em]">
                        {welcome} <span className="block text-primary">{accent}</span>
                    </h2>
                    <div className="auth-artwork">
                        <img src={artwork} alt="" loading="lazy" className="size-full object-contain" />
                    </div>
                    <Link to="/marketplace" className="home-focus glass-surface group inline-flex min-h-12 items-center gap-2 rounded-full border px-5 font-medium hover:bg-white">
                        Explore the marketplace
                        <ArrowUpRight className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" aria-hidden="true" />
                    </Link>
                </aside>
            </div>
        </main>
    );
}
