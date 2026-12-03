import { useEffect, type ReactNode } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function AuthLayout({ children, title, welcome, accent, description }: {
    children: ReactNode;
    title: string;
    welcome: string;
    accent: string;
    description: string;
}) {
    useEffect(() => {
        const previousTitle = document.title;
        document.title = `${title} | PasarPixel`;
        return () => { document.title = previousTitle; };
    }, [title]);

    return (
        <main className="flex min-h-[calc(100dvh-73px)] items-center bg-background py-4 text-foreground sm:py-8">
            <div className="home-content grid min-w-0 items-center gap-12 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] xl:gap-20">
                <div className="mx-auto w-full min-w-0 max-w-[460px]">
                    <Link to="/" className="home-focus mb-2 inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground hover:underline">
                        <ArrowLeft className="size-4" aria-hidden="true" />
                        Back to home
                    </Link>

                    <div className="rounded-2xl border border-border bg-card px-4 py-6 min-[360px]:px-6 sm:px-10 sm:py-8">
                        {children}
                    </div>
                </div>

                <aside className="hidden min-w-0 flex-col items-start rounded-2xl border border-border bg-brand-peach p-10 lg:flex xl:p-14" aria-labelledby="auth-welcome">
                    <h2 id="auth-welcome" className="text-[clamp(2.75rem,5vw,4.5rem)] leading-[1.06] font-medium tracking-[-0.04em]">
                        {welcome} <span className="block text-brand-link">{accent}</span>
                    </h2>
                    <p className="mt-6 max-w-[360px] text-base leading-7 text-muted-foreground">{description}</p>

                    <Link to="/marketplace" className="home-focus group mt-6 inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-medium text-brand-link underline-offset-4 hover:underline">
                        Explore the marketplace
                        <ArrowUpRight className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" aria-hidden="true" />
                    </Link>
                </aside>
            </div>
        </main>
    );
}
