import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    approveAsset,
    takeDownAdminAsset,
    browseAssets,
    createAsset,
    getAsset,
    getPublicAsset,
    getRelatedAssets,
    getMyAssets,
    getPendingReviewAssets,
    getAssetForReview,
    getAssetFileDownloadUrl,
    getUploadUrl,
    uploadToS3,
    registerFile,
    reuseGlbPreview,
    rejectAsset,
    deleteAsset,
    deleteFile,
    cancelSubmission,
    reopenRejected,
    submitForReview,
    updateAsset,
    getAssetReviews,
    submitReview,
    deleteReview,
    getReviewEligibility,
    submitSellerReply,
} from "../services/assetService";
import type {
    Asset,
    AssetFile,
    AssetFilePurpose,
    BrowseAssetsParams,
    CreateAssetPayload,
    UpdateAssetPayload,
    Review,
    SubmitReviewPayload,
} from "../types/asset";

export function useAsset(assetId: number | null) {
    return useQuery({
        queryKey: ["asset", assetId],
        queryFn: () => getAsset(assetId as number),
        enabled: assetId != null,
    });
}

export function browseAssetOptions(params: BrowseAssetsParams) {
    return queryOptions({
        queryKey: ["assets", "browse", params],
        queryFn: ({ signal }) => browseAssets(params, signal),
    });
}

export function useBrowseAssets(params: BrowseAssetsParams) {
    return useQuery(browseAssetOptions(params));
}

export function usePublicAsset(assetId: number | null) {
    return useQuery({
        queryKey: ["assets", "public", assetId],
        queryFn: () => getPublicAsset(assetId as number),
        enabled: assetId != null,
    });
}

export function useRelatedAssets(assetId: number | null) {
    return useQuery({
        queryKey: ["assets", "related", assetId],
        queryFn: () => getRelatedAssets(assetId as number),
        enabled: assetId != null,
    });
}

export function useMyAssets() {
    return useQuery({
        queryKey: ["assets", "mine"],
        queryFn: () => getMyAssets(),
    });
}

export function usePendingReviewAssets() {
    return useQuery({
        queryKey: ["assets", "pending-review"],
        queryFn: () => getPendingReviewAssets(),
    });
}

export function useAssetForReview(assetId: number | null) {
    return useQuery({
        queryKey: ["assets", "review", assetId],
        queryFn: () => getAssetForReview(assetId as number),
        enabled: assetId != null,
    });
}

export interface AssetFileDownloadVars {
    assetId: number;
    fileId: number;
}

// On-demand: fetches a short-lived signed URL for one asset file so an admin
// can open/download it while reviewing. Not cached — each click re-issues.
export function useAssetFileDownloadUrl() {
    return useMutation<string, Error, AssetFileDownloadVars>({
        mutationFn: ({ assetId, fileId }) => getAssetFileDownloadUrl(assetId, fileId),
    });
}

export function useApproveAsset() {
    const queryClient = useQueryClient();
    return useMutation<Asset, Error, number>({
        mutationFn: (assetId: number) => approveAsset(assetId),
        onSuccess: (_data, assetId) => {
            queryClient.invalidateQueries({ queryKey: ["asset", assetId] });
            queryClient.invalidateQueries({ queryKey: ["assets", "pending-review"] });
            queryClient.invalidateQueries({ queryKey: ["admin-assets"] });
            queryClient.invalidateQueries({ queryKey: ["dashboardStats"] });
            queryClient.invalidateQueries({ queryKey: ["assets", "mine"] });
        },
    });
}

export function useDeleteAsset() {
    const queryClient = useQueryClient();
    return useMutation<Asset | null, Error, number>({
        mutationFn: (assetId: number) => deleteAsset(assetId),
        onSuccess: (_data, assetId) => {
            queryClient.invalidateQueries({ queryKey: ["asset", assetId] });
            queryClient.invalidateQueries({ queryKey: ["assets", "mine"] });
        },
    });
}

export function useCancelSubmission() {
    const queryClient = useQueryClient();
    return useMutation<Asset, Error, number>({
        mutationFn: (assetId: number) => cancelSubmission(assetId),
        onSuccess: (_data, assetId) => {
            queryClient.invalidateQueries({ queryKey: ["asset", assetId] });
            queryClient.invalidateQueries({ queryKey: ["assets", "mine"] });
        },
    });
}

export function useReopenRejected() {
    const queryClient = useQueryClient();
    return useMutation<Asset, Error, number>({
        mutationFn: (assetId: number) => reopenRejected(assetId),
        onSuccess: (_data, assetId) => {
            queryClient.invalidateQueries({ queryKey: ["asset", assetId] });
            queryClient.invalidateQueries({ queryKey: ["assets", "mine"] });
        },
    });
}

export interface RejectAssetVars {
    assetId: number;
    reason: string;
}

export function useRejectAsset() {
    const queryClient = useQueryClient();
    return useMutation<Asset, Error, RejectAssetVars>({
        mutationFn: ({ assetId, reason }) => rejectAsset(assetId, reason),
        onSuccess: (_data, vars) => {
            queryClient.invalidateQueries({ queryKey: ["asset", vars.assetId] });
            queryClient.invalidateQueries({ queryKey: ["assets", "pending-review"] });
            queryClient.invalidateQueries({ queryKey: ["admin-assets"] });
            queryClient.invalidateQueries({ queryKey: ["dashboardStats"] });
            queryClient.invalidateQueries({ queryKey: ["assets", "mine"] });
        },
    });
}

export function useCreateAsset() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload: CreateAssetPayload) => createAsset(payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["assets", "mine"] });
        },
    });
}

export interface UpdateAssetVars {
    assetId: number;
    payload: UpdateAssetPayload;
}

export function useUpdateAsset() {
    const queryClient = useQueryClient();
    return useMutation<Asset, Error, UpdateAssetVars>({
        mutationFn: ({ assetId, payload }) => updateAsset(assetId, payload),
        onSuccess: (_data, vars) => {
            return Promise.all([
                queryClient.invalidateQueries({ queryKey: ["assets"] }),
                queryClient.invalidateQueries({ queryKey: ["asset", vars.assetId] }),
            ]);
        },
    });
}

export interface UploadAssetFileVars {
    assetId: number;
    file: File;
    purpose?: AssetFilePurpose;
    onProgress?: (percent: number) => void;
}

export function useUploadAssetFile() {
    const queryClient = useQueryClient();
    return useMutation<AssetFile, Error, UploadAssetFileVars>({
        mutationFn: async ({ assetId, file, purpose, onProgress }) => {
            const { uploadUrl, key } = await getUploadUrl(assetId, {
                fileName: file.name,
                fileType: file.type || "application/octet-stream",
                fileSize: file.size,
                purpose,
            });
            await uploadToS3(uploadUrl, file, onProgress);
            return registerFile(assetId, {
                key,
                fileType: file.type || "application/octet-stream",
                fileSize: file.size,
                purpose,
            });
        },
        onSuccess: (_data, vars) => {
            return queryClient.invalidateQueries({ queryKey: ["asset", vars.assetId] });
        },
    });
}

export interface DeleteAssetFileVars {
    assetId: number;
    fileId: number;
}

export function useDeleteAssetFile() {
    const queryClient = useQueryClient();
    return useMutation<void, Error, DeleteAssetFileVars>({
        mutationFn: ({ assetId, fileId }) => deleteFile(assetId, fileId),
        onSuccess: (_data, vars) => {
            return queryClient.invalidateQueries({ queryKey: ["asset", vars.assetId] });
        },
    });
}

export function useSubmitForReview() {
    const queryClient = useQueryClient();
    return useMutation<Asset, Error, number>({
        mutationFn: (assetId: number) => submitForReview(assetId),
        onSuccess: (_data, assetId) => {
            queryClient.invalidateQueries({ queryKey: ["asset", assetId] });
            queryClient.invalidateQueries({ queryKey: ["assets", "mine"] });
        },
    });
}

export function useAssetReviews(assetId: number | null) {
    return useQuery({
        queryKey: ["assets", "reviews", assetId],
        queryFn: () => getAssetReviews(assetId as number),
        enabled: assetId != null,
    });
}

export interface SubmitReviewVars {
    assetId: number;
    payload: SubmitReviewPayload;
}

export function useSubmitReview() {
    const queryClient = useQueryClient();
    return useMutation<Review, Error, SubmitReviewVars>({
        mutationFn: ({ assetId, payload }) => submitReview(assetId, payload),
        onSuccess: (_data, vars) => {
            queryClient.invalidateQueries({ queryKey: ["assets", "reviews", vars.assetId] });
            // The asset's averageRating/reviewCount changed too.
            queryClient.invalidateQueries({ queryKey: ["assets", "public", vars.assetId] });
        },
    });
}

export function useDeleteReview() {
    const queryClient = useQueryClient();
    return useMutation<void, Error, number>({
        mutationFn: (assetId: number) => deleteReview(assetId),
        onSuccess: (_data, assetId) => {
            queryClient.invalidateQueries({ queryKey: ["assets", "reviews", assetId] });
            queryClient.invalidateQueries({ queryKey: ["assets", "public", assetId] });
        },
    });
}

export type { Asset };

export function useReviewEligibility(assetId: number, userId?: string) {
    return useQuery({
        queryKey: ["assets", "review-eligibility", assetId, userId],
        queryFn: () => getReviewEligibility(assetId),
        enabled: !!userId,
    });
}

export function useSellerReply() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ assetId, reviewId, reply }: { assetId: number; reviewId: number; reply: string }) =>
            submitSellerReply(assetId, reviewId, reply),
        onSuccess: (_data, vars) => {
            queryClient.invalidateQueries({ queryKey: ["assets", "reviews", vars.assetId] });
        },
    });
}

export function useReuseGlbPreview() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ assetId, fileId }: { assetId: number; fileId: number }) => reuseGlbPreview(assetId, fileId),
        onSuccess: (_file, { assetId }) => queryClient.invalidateQueries({ queryKey: ["asset", assetId] }),
    });
}

export function useTakeDownAdminAsset() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ assetId, reason }: { assetId: number; reason: string }) => takeDownAdminAsset(assetId, reason),
        onSuccess: async (_data, { assetId }) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["assets"] }),
                queryClient.invalidateQueries({ queryKey: ["asset", assetId] }),
                queryClient.invalidateQueries({ queryKey: ["admin-assets"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboardStats"] }),
            ]);
        },
    });
}
