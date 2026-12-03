import axios, { type AxiosProgressEvent, type AxiosRequestConfig } from "axios";

export class StorageTransferError extends Error {}

const IDLE_TIMEOUT_MS = 45_000;

// Presigned requests use a separate client so the API bearer token is never sent to file storage.
export async function transferStoredFile<T>(url: string, config: AxiosRequestConfig): Promise<T> {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const resetTimer = () => {
        clearTimeout(timer);
        timer = setTimeout(() => controller.abort(), IDLE_TIMEOUT_MS);
    };
    const onProgress = (callback?: (event: AxiosProgressEvent) => void) => (event: AxiosProgressEvent) => {
        resetTimer();
        callback?.(event);
    };

    resetTimer();
    try {
        const { data } = await axios.request<T>({
            ...config,
            url,
            signal: controller.signal,
            onUploadProgress: onProgress(config.onUploadProgress),
            onDownloadProgress: onProgress(config.onDownloadProgress),
        });
        return data;
    } catch (error) {
        if (controller.signal.aborted || (axios.isAxiosError(error) && !error.response)) {
            throw new StorageTransferError("File storage couldn’t respond. Please try again.", { cause: error });
        }
        throw error;
    } finally {
        clearTimeout(timer);
    }
}
