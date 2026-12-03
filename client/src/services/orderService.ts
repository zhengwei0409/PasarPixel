import axios from "axios";
import apiClient from "../lib/apiClient";
import { transferStoredFile } from "../lib/storageTransfer";
import type {
    LicenseVerification,
    Order,
    OrdersParams,
    OrdersResponse,
} from "../types/order";

export async function getOrders(params: OrdersParams = {}): Promise<OrdersResponse> {
    const res = await apiClient.get<OrdersResponse>("/orders", { params });
    return res.data;
}

export async function getOrderById(id: number): Promise<Order> {
    const res = await apiClient.get<Order>(`/orders/${id}`);
    return res.data;
}

// FR-3.5: public licence verification. The backend returns 404 for unknown or
// unpaid keys; we map that to a clean { valid: false } so the page can render a
// "not valid" state instead of treating it as an error.
export async function verifyLicense(
    licenseKey: string
): Promise<LicenseVerification | { valid: false }> {
    try {
        const res = await apiClient.get<LicenseVerification>(
            `/orders/verify/${encodeURIComponent(licenseKey)}`
        );
        return res.data;
    } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 404) {
            return { valid: false };
        }
        throw err;
    }
}

// FR-3.5: download the PDF licence certificate for one purchased item. Auth'd
// request (token attached by the interceptor), fetched as a blob then saved.
export async function downloadCertificate(
    orderId: number,
    itemId: number,
    licenseKey: string
): Promise<void> {
    const res = await apiClient.get<Blob>(
        `/orders/${orderId}/items/${itemId}/certificate`,
        { responseType: "blob" }
    );

    const objectUrl = URL.createObjectURL(res.data);
    try {
        const a = document.createElement("a");
        a.href = objectUrl;
        a.download = `certificate-${licenseKey}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

// FR-3.4: fetch a short-lived signed link, download the ZIP as a blob, then
// trigger a browser save. Keeping the token out of the address bar.
export async function downloadOrder(id: number, itemId?: number): Promise<void> {
    const { data } = await apiClient.get<{ url: string }>(
        `/orders/${id}/download-url`,
        { params: itemId === undefined ? undefined : { itemId } },
    );

    const downloadUrl = apiClient.getUri({ url: data.url });
    const archive = await transferStoredFile<Blob>(downloadUrl, { method: "GET", responseType: "blob" });

    const objectUrl = URL.createObjectURL(archive);
    try {
        const a = document.createElement("a");
        a.href = objectUrl;
        a.download = itemId === undefined ? `order-${id}.zip` : `order-${id}-asset-${itemId}.zip`;
        document.body.appendChild(a);
        a.click();
        a.remove();
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

export async function downloadReceipt(orderId: number): Promise<void> {
    const { data } = await apiClient.get<Blob>(`/orders/${orderId}/receipt`, { responseType: "blob" });
    const objectUrl = URL.createObjectURL(data);
    try {
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = `receipt-${orderId}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}
