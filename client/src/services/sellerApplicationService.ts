import { isAxiosError } from "axios";
import apiClient from "../lib/apiClient";
import { transferStoredFile } from "../lib/storageTransfer";
import type {
    SellerApplication,
    SellerApplicationWithUser,
    SellerApplicationDetail,
    SubmitApplicationPayload,
    IdDocumentUploadUrlPayload,
    IdDocumentUploadUrlResponse,
} from "../types/sellerApplication";

export async function submitApplication(payload: SubmitApplicationPayload): Promise<SellerApplication> {
    const res = await apiClient.post<SellerApplication>("/seller-applications", payload);
    return res.data;
}

export async function getIdDocumentUploadUrl(
    payload: IdDocumentUploadUrlPayload,
): Promise<IdDocumentUploadUrlResponse> {
    const res = await apiClient.post<IdDocumentUploadUrlResponse>(
        "/seller-applications/id-document/upload-url",
        payload,
    );
    return res.data;
}

export async function uploadIdDocumentToS3(uploadUrl: string, file: File): Promise<void> {
    await transferStoredFile(uploadUrl, {
        method: "PUT",
        data: file,
        headers: { "Content-Type": file.type },
    });
}

export async function getMyApplication(): Promise<SellerApplication | null> {
    try {
        const { data } = await apiClient.get<SellerApplication>("/seller-applications/me");
        return data;
    } catch (error) {
        if (isAxiosError(error) && error.response?.status === 404) return null;
        throw error;
    }
}

export async function listApplications(status?: string): Promise<SellerApplicationWithUser[]> {
    const res = await apiClient.get<SellerApplicationWithUser[]>("/seller-applications", {
        params: status ? { status } : undefined,
    });
    return res.data;
}

export async function getApplication(id: number): Promise<SellerApplicationDetail> {
    const res = await apiClient.get<SellerApplicationDetail>(`/seller-applications/${id}`);
    return res.data;
}

export async function getIdDocumentDownloadUrl(id: number): Promise<string> {
    const res = await apiClient.get<{ downloadUrl: string }>(`/seller-applications/${id}/id-document`);
    return res.data.downloadUrl;
}

export async function approveApplication(id: number): Promise<void> {
    await apiClient.patch(`/seller-applications/${id}/approve`);
}

export async function rejectApplication(id: number, adminNote: string): Promise<void> {
    await apiClient.patch(`/seller-applications/${id}/reject`, { adminNote });
}

export async function revokeSeller(userId: number, adminNote: string): Promise<void> {
    await apiClient.post(`/seller-applications/sellers/${userId}/revoke`, { adminNote });
}

export async function reinstateSeller(userId: number): Promise<void> {
    await apiClient.post(`/seller-applications/sellers/${userId}/reinstate`);
}
