import { useRef } from "react";
import type { LucideIcon } from "lucide-react";
import { LayoutGrid, List, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CollectionSearch({ label, value, onChange }: {
    label: string;
    value: string;
    onChange: (value: string) => void;
}) {
    return (
        <label className="glass-surface flex h-13 w-full min-w-0 items-center gap-3 rounded-full border px-5 focus-within:ring-2 focus-within:ring-primary">
            <Search className="size-5 shrink-0 text-brand-link" aria-hidden="true" />
            <input type="search" aria-label={label} placeholder={label} value={value}
                onChange={(event) => onChange(event.target.value)}
                className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />
        </label>
    );
}

export function CollectionFilters<T extends string>({ label, options, selected, onSelect }: {
    label: string;
    options: { value: T; label: string; count?: number; icon?: LucideIcon }[];
    selected: T;
    onSelect: (value: T) => void;
}) {
    const start = useRef<HTMLDivElement>(null);
    return (
        <>
            <div ref={start} className="scroll-mt-[73px]" />
            <div className="sticky top-[73px] z-30 border-b bg-background">
                <div className="catalog-content">
                    <div role="group" aria-label={label} className="market-categories">
                        {options.map(({ value, label, count, icon: Icon }) => (
                            <button key={value} type="button" aria-pressed={selected === value}
                                className="home-focus flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-medium hover:bg-muted aria-pressed:bg-muted aria-pressed:text-brand-link lg:text-base"
                                onClick={(event) => {
                                    onSelect(value);
                                    event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
                                    if (start.current && start.current.getBoundingClientRect().top < 73) {
                                        start.current.scrollIntoView();
                                    }
                                }}>
                                {Icon && <Icon className="size-5 text-primary" aria-hidden="true" />}
                                {label}
                                {count !== undefined && <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold tabular-nums text-brand-link ring-1 ring-border">{count}</span>}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </>
    );
}

export function ViewSwitch({ list, onChange }: { list: boolean; onChange: (list: boolean) => void }) {
    return (
        <div role="group" aria-label="Display results" className="flex rounded-full border bg-white p-0.5">
            <button type="button" className="market-view home-focus" aria-label="Grid view" aria-pressed={!list} onClick={() => onChange(false)}><LayoutGrid size={18} /></button>
            <button type="button" className="market-view home-focus" aria-label="List view" aria-pressed={list} onClick={() => onChange(true)}><List size={19} /></button>
        </div>
    );
}

export function NoMatches({ onClear }: { onClear: () => void }) {
    return (
        <div className="market-message">
            <Search className="mx-auto mb-3 text-brand-link" aria-hidden="true" />
            <h3 className="text-xl font-semibold">No matching assets</h3>
            <Button onClick={onClear}>Clear filters</Button>
        </div>
    );
}
