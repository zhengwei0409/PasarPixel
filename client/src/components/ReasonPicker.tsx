import { useState } from "react";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "./ui/select";
import { Textarea } from "./ui/textarea";
import { cn } from "../lib/utils";

const OTHER = "__other__";

interface ReasonPickerProps {
    presets: string[];
    onChange: (reason: string) => void;
    placeholder?: string;
    contentClassName?: string;
    id?: string;
    maxLength?: number;
    "aria-describedby"?: string;
}

// Dropdown of preset reasons with an "Other" option that reveals a free-text box.
// Emits the final reason string via onChange ("" while nothing valid is chosen),
// so the parent only needs to keep a single reason string.
export default function ReasonPicker({
    presets, onChange, placeholder = "Select a reason", contentClassName, id, maxLength,
    "aria-describedby": describedBy,
}: ReasonPickerProps) {
    const [selected, setSelected] = useState("");
    const [customText, setCustomText] = useState("");

    const handleSelect = (value: string) => {
        setSelected(value);
        onChange(value === OTHER ? customText.trim() : value);
    };

    const handleCustomText = (text: string) => {
        setCustomText(text);
        onChange(text.trim());
    };

    return (
        <div className="space-y-2">
            <Select value={selected} onValueChange={handleSelect}>
                <SelectTrigger id={id} aria-describedby={describedBy} aria-label={id ? undefined : "Reason"} className="h-auto min-h-11 w-full border-control text-left text-base whitespace-normal [overflow-wrap:anywhere] data-[size=default]:h-auto [&_[data-slot=select-value]]:line-clamp-none [&_[data-slot=select-value]]:min-w-0">
                    <SelectValue placeholder={placeholder} />
                </SelectTrigger>
                <SelectContent position="popper" align="start" className={cn("max-w-[calc(100vw-3rem)] [&_[data-slot=select-item]]:min-h-11 [&_[data-slot=select-item]]:[overflow-wrap:anywhere] [&_[data-slot=select-item]]:text-base", contentClassName)}>
                    {presets.map((reason) => (
                        <SelectItem key={reason} value={reason}>
                            {reason}
                        </SelectItem>
                    ))}
                    <SelectItem value={OTHER}>Other (write a reason)</SelectItem>
                </SelectContent>
            </Select>

            {selected === OTHER && (
                <Textarea
                    aria-label="Custom reason"
                    aria-describedby={describedBy}
                    className="min-h-24 border-control text-base md:text-base"
                    rows={3}
                    placeholder="Type the reason"
                    value={customText}
                    maxLength={maxLength}
                    onChange={(e) => handleCustomText(e.target.value)}
                />
            )}
        </div>
    );
}
