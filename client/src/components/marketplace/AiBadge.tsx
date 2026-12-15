interface AiBadgeProps {
    className?: string;
}

export function AiBadge({ className = "" }: AiBadgeProps) {
    return (
        <span
            className={`inline-flex items-center rounded-full bg-violet-100/90 px-2 py-0.5 text-xs font-medium text-violet-900 backdrop-blur-sm ${className}`}
        >
            AI-generated
        </span>
    );
}
