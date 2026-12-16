import type { AccountStatus } from "../../../../shared/types/adminAccount";
import { ACCOUNT_STATUS_LABELS } from "../../lib/accountStatus";

const statusColors: Record<AccountStatus, string> = {
    ACTIVE: "bg-emerald-50 text-emerald-800",
    TWO_FACTOR_LOCKED: "bg-amber-100 text-amber-900",
    SUSPENDED: "bg-red-100 text-red-900",
};

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
    return (
        <span className={`inline-block rounded-full px-2.5 py-1 text-sm font-semibold ${statusColors[status]}`}>
            {ACCOUNT_STATUS_LABELS[status]}
        </span>
    );
}
