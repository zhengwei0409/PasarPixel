const { test } = require("node:test");
const assert = require("node:assert/strict");
Object.assign(process.env, {
    AWS_ACCESS_KEY_ID: "test", AWS_SECRET_ACCESS_KEY: "test",
    AWS_REGION: "ap-southeast-2", S3_BUCKET_NAME: "test-bucket",
    S3_PRESIGNED_URL_EXPIRES_IN: "900",
});
require("ts-node/register/transpile-only");
const { signPreviews } = require("../src/services/preview.service");
const { getPresignedUploadUrl } = require("../src/lib/s3");
const root = "https://test-bucket.s3.ap-southeast-2.amazonaws.com/";
const original = root + "assets/1/2/photo.jpg";
const preview = root + "previews/1/2/photo.preview.jpg";
test("sign derived images and explicit covers in detail, upload and nested responses", async () => {
    for (const wrap of [f => f, f => ({files:[f]}), f => ({items:[{orderItems:[{asset:{files:[f]}}]}]})]) {
        const photo = {assetId:2, purpose:"ORIGINAL", fileUrl:original, previewUrl:preview};
        const cover = {assetId:2, purpose:"PREVIEW", fileUrl:preview};
        await signPreviews(wrap(photo));
        await signPreviews(wrap(cover));
        assert.equal(photo.fileUrl, original);
        for (const url of [photo.previewUrl, cover.fileUrl]) {
            assert.equal(url.split("?")[0], preview);
            assert.ok(new URL(url).searchParams.has("X-Amz-Signature"));
        }
    }
});
test("never sign private keys, other assets, external hosts or traversal paths", async () => {
    for (const fileUrl of [original, root+"nft-originals/test", preview.replace("/2/", "/3/"),
        preview.replace("test-bucket", "another"), preview+"?x=1", preview+"/../x",root+"previews/1/2/.."]) {
        const file = {assetId:2, purpose:"PREVIEW", fileUrl};
        await signPreviews(file);
        assert.equal(file.fileUrl,fileUrl);
    }
});
test("browser PUT does not sign a checksum for an empty body", async () => {
    const {url} = await getPresignedUploadUrl({key:"assets/1/2/photo.jpg", contentType:"image/jpeg",contentLength:10});
    assert.equal(new URL(url).searchParams.has("x-amz-checksum-crc32"),false);
});
