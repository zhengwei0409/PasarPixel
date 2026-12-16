import type { RequestHandler } from "express";
import { getPresignedDownloadUrl } from "../lib/s3";

// Only traverse the API's asset, cart and order response shapes. Never sign
// arbitrary URLs embedded in user-supplied metadata or NFT manifests.
export async function signPreviews(body: unknown): Promise<void> {
    const pending: Promise<void>[] = [];
    const origin = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/`;

    function visit(value: unknown) {
        if (Array.isArray(value)) return value.forEach(visit);
        if (!value || typeof value !== "object") return;
        const row = value as Record<string, unknown>;
        for (const field of ["items", "orderItems", "asset", "files"]) {
            if (row[field]) visit(row[field]);
        }
        if (row.purpose !== "PREVIEW" && row.purpose !== "ORIGINAL") return;
        const field = row.purpose === "PREVIEW" ? "fileUrl" : "previewUrl";
        const url = row[field];
        if (typeof url !== "string" || !url.startsWith(origin)) return;
        const key = url.slice(origin.length);
        // Match the upload key format exactly, including the owning asset.
        const match = /^previews\/\d+\/(\d+)\/([\w.-]+)$/.exec(key);
        if (!match || match[1] !== String(row.assetId) || /^\.{1,2}$/.test(match[2])) return;
        pending.push(getPresignedDownloadUrl(key).then(signed => { row[field] = signed.url; }));
    }

    visit(body);
    await Promise.all(pending);
}

// Sign only at the HTTP boundary. Database records retain stable object URLs.
export const previewUrls: RequestHandler = (_req, res, next) => {
    const json = res.json.bind(res);
    res.json = (body) => {
        res.json = json;
        signPreviews(body).then(() => json(body)).catch(next);
        return res;
    };
    next();
};
