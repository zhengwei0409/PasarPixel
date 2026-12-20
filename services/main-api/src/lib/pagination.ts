export function parsePositiveInt(value: unknown, fallback: number, max?: number): number {
    const n = parseInt(String(value ?? ""), 10);
    if (isNaN(n) || n < 1) return fallback;
    if (max !== undefined && n > max) return max;
    return n;
}
