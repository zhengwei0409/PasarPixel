const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");

function load(file, dependencies = {}) {
    const exports = {};
    const source = readFileSync(join(__dirname, "../src/lib", file), "utf8");
    const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
    runInNewContext(code, { exports, URLSearchParams, require: name => dependencies[name] });
    return exports;
}
const { categoryParams, clearGroups, groupsFor, readFilters } = load("marketplaceFilters.ts", {
    "./assetSpecifications": load("assetSpecifications.ts"),
});

test("changing categories drops technical filters and pagination, retaining general filters and layout", () => {
    const current = new URLSearchParams("category=VIDEO&videoFormat=mov&videoFormat=mp4&videoMaxDuration=20&page=2&keyword=rain&minPrice=3.5&isAiGenerated=false&sort=price_asc&view=list");
    const next = categoryParams(current, "IMAGE");
    assert.deepEqual(Object.fromEntries(next), {
        category: "IMAGE", keyword: "rain", minPrice: "3.5", isAiGenerated: "false", sort: "price_asc", view: "list",
    });
    assert.equal(categoryParams(current, "ALL").has("category"), false);
    assert.deepEqual(categoryParams(current, "VIDEO").getAll("videoFormat"), ["mov", "mp4"]);
    assert.equal(current.get("page"), "2");
});

test("selected formats are distinct chips and a single comma-separated API parameter", () => {
    const search = new URLSearchParams("modelFormat=glb&modelFormat=obj&modelFormat=unsupported&minPrice=0&isAiGenerated=false");
    const { filters, chips } = readFilters(search, groupsFor("THREE_D_MODEL"));
    assert.deepEqual({ ...filters }, { modelFormat: "glb,obj", minPrice: 0, isAiGenerated: false });
    assert.equal(chips.length, 4);
    search.delete("modelFormat", "obj");
    assert.equal(readFilters(search, groupsFor("THREE_D_MODEL")).filters.modelFormat, "glb");
    assert.equal(readFilters(search, groupsFor()).filters.modelFormat, undefined);
});

test("video filters preserve numeric types and ignore invalid parameters", () => {
    const search = new URLSearchParams("videoMinFrameRate=60&videoMinResolution=1080&videoMinDuration=0.5&videoMaxDuration=-1&minPrice=oops&videoOrientation=portrait&imageFormat=png");
    const { filters } = readFilters(search, groupsFor("VIDEO"));
    assert.deepEqual({ ...filters }, { videoMinFrameRate: 60, videoMinResolution: 1080, videoMinDuration: 0.5, videoOrientation: "portrait" });
});

test("resetting the drawer clears both ends of ranges without changing search or category", () => {
    const search = new URLSearchParams("category=SOUND_EFFECT&keyword=rain&audioType=SOUND_EFFECT&audioFormat=wav&audioMinDuration=2&audioMaxDuration=8&minPrice=1&maxPrice=100&listingType=TRADITIONAL");
    const groups = groupsFor("SOUND_EFFECT");
    assert.equal(readFilters(search, groups).chips.length, 7);
    clearGroups(search, groups);
    assert.deepEqual(Object.fromEntries(search), { category: "SOUND_EFFECT", keyword: "rain" });
});
