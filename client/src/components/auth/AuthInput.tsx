import type { ComponentProps } from "react";
import { LockKeyhole, Mail } from "lucide-react";
import { Input } from "../ui/input";

export default function AuthInput(props: ComponentProps<"input"> & { type: "email" | "password" }) {
    const Icon = props.type === "email" ? Mail : LockKeyhole;
    return (
        <div className="relative">
            <Icon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-brand-link" />
            <Input
                {...props}
                className="h-12 rounded-2xl border-control bg-white/80 pr-4 pl-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:ring-0 motion-reduce:transition-none"
            />
        </div>
    );
}
