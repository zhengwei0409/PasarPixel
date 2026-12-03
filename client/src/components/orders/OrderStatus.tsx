import { cn } from "@/lib/utils";
import type { PaymentStatus } from "@/types/order";

const statuses: Record<PaymentStatus, { label: string; className: string }> = {
    COMPLETED: { label: "Completed", className: "bg-muted text-brand-link" },
    PENDING: { label: "Pending", className: "bg-[#f6efdf] text-[#886928]" },
    FAILED: { label: "Failed", className: "bg-[#f8eae6] text-[#9b5141]" },
    REFUNDED: { label: "Refunded", className: "bg-muted text-muted-foreground" },
};

export default function OrderStatus({ status, className }: { status: PaymentStatus; className?: string }) {
    const { label, className: statusStyle } = statuses[status];
    return (
        <span className={cn("inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium [overflow-wrap:anywhere]", statusStyle, className)}>
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
            {label}
        </span>
    );
}
