import { StorageTransferError } from "./storageTransfer";
import { isAxiosError } from "axios";

export function getErrorMessage(error: unknown, fallback = "Something went wrong"): string {
    if (isServiceUnavailable(error)) return "The service couldn’t respond. Please try again.";
    if (isAxiosError(error)) {
        const message: unknown = error.response?.data?.error;
        return typeof message === "string" ? message : fallback;
    }
    if (error instanceof StorageTransferError) return error.message;
    return fallback;
}

export function isServiceUnavailable(error: unknown): boolean {
    return isAxiosError(error) && error.code !== "ERR_CANCELED" &&
        (!error.response || error.response.status >= 500);
}
