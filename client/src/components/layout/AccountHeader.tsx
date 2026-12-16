import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

type AccountHeaderProps = {
    title: ReactNode;
    description?: string;
    badge?: ReactNode;
    back?: { to: string; label: string };
    children?: ReactNode;
};

export default function AccountHeader({ title, description, badge, back, children }: AccountHeaderProps) {
    return (
        <header className="catalog-hero">
            <div className="catalog-content py-7 md:py-10">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className="text-4xl font-bold tracking-[-0.04em] lg:text-5xl">{title}</h1>
                            {badge}
                        </div>
                        {description && <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground sm:text-lg">{description}</p>}
                    </div>
                    {back && (
                        <Link to={back.to} className="glass-surface home-focus inline-flex min-h-11 items-center gap-2 rounded-full border px-5 font-semibold hover:text-brand-link hover:[--glass-opacity:75%]">
                            <ArrowLeft size={18} aria-hidden="true" /> {back.label}
                        </Link>
                    )}
                </div>
                {children}
            </div>
        </header>
    );
}
