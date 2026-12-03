import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function StatusPanel({ title, description, actions, className, alert = false }: {
    title: string;
    description: string;
    actions?: ReactNode;
    className?: string;
    alert?: boolean;
}) {
    return (
        <div role={alert ? "alert" : undefined} className={cn("rounded-2xl border border-border bg-card px-5 py-9 text-center sm:px-8", className)}>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{description}</p>
            {actions && <div className="mt-5 flex flex-wrap justify-center gap-2">{actions}</div>}
        </div>
    );
}
