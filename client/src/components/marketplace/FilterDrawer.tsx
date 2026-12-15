import { useState } from "react";
import { Dialog, Slider } from "radix-ui";
import { SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clearGroups, type FilterGroup } from "@/lib/marketplaceFilters";

interface FilterProps {
    groups: FilterGroup[];
    count: number;
    search: URLSearchParams;
    onApply: (next: URLSearchParams) => void;
}

export default function FilterDrawer({ groups, count, search, onApply }: FilterProps) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(search);
    const invalid = groups.find((group) => {
        if (group.type !== "range") return false;
        const min = Number(draft.get(group.key));
        const max = draft.has(group.maxKey) ? Number(draft.get(group.maxKey)) : Infinity;
        return min < 0 || max < min || Number.isNaN(min) || Number.isNaN(max);
    });

    function update(key: string, value: string, multi = false) {
        const next = new URLSearchParams(draft);
        if (!value) next.delete(key);
        else if (!multi) next.set(key, value);
        else if (next.has(key, value)) next.delete(key, value);
        else next.append(key, value);
        setDraft(next);
    }

    // Text fields accept prices outside the slider's initial range.
    const min = Number(draft.get("minPrice"));
    const max = Number(draft.get("maxPrice"));
    const ceiling = Math.max(1000, min, max);

    return (
        <Dialog.Root open={open} onOpenChange={(visible) => {
            if (visible) setDraft(new URLSearchParams(search));
            setOpen(visible);
        }}>
            <Dialog.Trigger asChild>
                <button className="market-control glass-surface home-focus" type="button">
                    <SlidersHorizontal aria-hidden="true" className="size-4 text-primary" />
                    Filters
                    {count > 0 && <span className="rounded-full bg-primary px-2 text-xs leading-5 text-white">{count}</span>}
                </button>
            </Dialog.Trigger>
            <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-xs" />
                <Dialog.Content className="filter-drawer fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col bg-background shadow-xl">
                    <div className="flex items-center justify-between border-b px-5 py-4">
                        <Dialog.Title className="text-2xl font-bold tracking-tight">Filters</Dialog.Title>
                        <Dialog.Description className="sr-only">Narrow down marketplace results.</Dialog.Description>
                        <Dialog.Close asChild>
                            <Button size="icon" variant="ghost" aria-label="Close filters" className="size-11 rounded-full"><X /></Button>
                        </Dialog.Close>
                    </div>
                    <form className="flex min-h-0 flex-1 flex-col" onSubmit={(event) => {
                        event.preventDefault();
                        if (invalid) return;
                        onApply(new URLSearchParams(draft));
                        setOpen(false);
                    }}>
                        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-6">
                            {groups.map((group) => (
                                <fieldset key={group.key} className="min-w-0">
                                    <legend className="mb-2 font-semibold">{group.label}</legend>
                                    {group.type === "range" && <>
                                        <div className="grid grid-cols-2 gap-4">
                                            {[group.key, group.maxKey].map((key, i) => (
                                                <label key={key} className="text-sm text-muted-foreground">
                                                    {i ? "Maximum" : "Minimum"}
                                                    <Input type="number" min="0" step="any" placeholder={i ? "Any" : "0"}
                                                        className="mt-1.5 h-11 bg-white" value={draft.get(key) ?? ""}
                                                        onChange={(event) => update(key, event.target.value)} />
                                                </label>
                                            ))}
                                        </div>
                                        {group.key === "minPrice" && (
                                            <Slider.Root className="relative mt-2 flex h-10 touch-none items-center select-none"
                                                value={[Math.max(0, min), draft.has("maxPrice") ? Math.max(0, max) : ceiling]}
                                                max={ceiling} onValueChange={([low, high]) => {
                                                    const next = new URLSearchParams(draft);
                                                    if (low === 0) next.delete("minPrice");
                                                    else next.set("minPrice", String(low));
                                                    if (high === ceiling && !draft.has("maxPrice")) next.delete("maxPrice");
                                                    else next.set("maxPrice", String(high));
                                                    setDraft(next);
                                                }}>
                                                <Slider.Track className="relative h-1.5 grow rounded-full bg-muted">
                                                    <Slider.Range className="absolute h-full rounded-full bg-primary" />
                                                </Slider.Track>
                                                {["Minimum price", "Maximum price"].map((name) => (
                                                    <Slider.Thumb key={name} aria-label={name} className="home-focus block size-5 cursor-grab rounded-full border-2 border-primary bg-white shadow-sm" />
                                                ))}
                                            </Slider.Root>
                                        )}
                                    </>}
                                    {group.type === "select" && <>
                                        <select aria-label={group.label} className="home-focus h-11 w-full rounded-xl border bg-white px-3 text-sm"
                                            value={draft.get(group.key) ?? ""} onChange={(event) => update(group.key, event.target.value)}>
                                            <option value="">Any</option>
                                            {group.options.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                                        </select>
                                        {group.note && <p className="mt-2 text-xs text-muted-foreground">{group.note}</p>}
                                    </>}
                                    {(group.type === "multi" || group.type === "single") && (
                                        <div className="grid grid-cols-2 gap-x-3">
                                            {group.options.map(({ value, label }) => {
                                                const checked = draft.has(group.key, value);
                                                return (
                                                    <label key={value} className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
                                                        <input type="checkbox" checked={checked} className="home-focus size-4 accent-primary"
                                                            onChange={() => update(group.key, checked && group.type === "single" ? "" : value, group.type === "multi")} />
                                                        {label}
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    )}
                                </fieldset>
                            ))}
                        </div>
                        <div className="border-t p-5">
                            {invalid && <p role="alert" className="mb-3 text-sm text-destructive">{invalid.label} must be non-negative with the minimum no higher than the maximum.</p>}
                            <div className="flex items-center justify-between gap-3">
                                <Button type="button" variant="ghost" className="h-11 rounded-full text-brand-link" onClick={() => {
                                    const next = new URLSearchParams(draft);
                                    clearGroups(next, groups);
                                    setDraft(next);
                                }}>Reset filters</Button>
                                <Button type="submit" disabled={!!invalid} className="h-11 rounded-full px-6 hover:bg-primary-hover">Apply filters</Button>
                            </div>
                        </div>
                    </form>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
