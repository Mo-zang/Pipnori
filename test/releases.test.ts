import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { repo, formatRelease, cache } from "../site/releases.mjs";
const name = "Pipnori-0.1.0-win-x64.exe";
const item = {
  name,
  browser_download_url: repo + "/releases/download/v0.1.0/" + name,
  size: 120,
  download_count: 5,
  state: "uploaded",
  digest: "sha256:" + "f".repeat(64),
};
const record = {
  tag_name: "v0.1.0",
  draft: false,
  prerelease: false,
  published_at: "2026-12-22T00:00:00Z",
  assets: [item],
};
test("accept only the right product name for each release on the original repository", () => {
  for (const [version, product] of [["0.1.1", "Pipnori"], ["0.2.0", "DakkuPet"], ["1.0.0", "DakkuPet"]]) {
    for (const prefix of ["Pipnori", "DakkuPet", "Other"]) {
      const name = prefix + "-" + version + "-mac-arm64.dmg";
      const url = repo + "/releases/download/v" + version + "/" + name;
      const release = (src: string) => formatRelease({
        ...record, tag_name: "v" + version, assets: [{...item, name, browser_download_url: src}]
      });
      assert.equal(!!release(url), product === prefix);
      assert.equal(release(url.replace("/Pipnori/", "/DakkuPet/")), null);
    }
  }
});
test("release allowlist, stale cache and channel separation", async () => {
  for (const bad of [
    { draft: true },
    { tag_name: "not-a-tag" },
    { assets: [{ ...item, browser_download_url: "https://example.org" }] },
    { assets: [{ ...item, digest: "" }] },
  ])
    assert.equal(formatRelease({ ...record, ...bad }), null);
  for (const suffix of [
    "win-x64.exe",
    "win-x64.zip",
    "mac-arm64.zip",
    "mac-x64.dmg",
    "mac-universal.dmg",
  ]) {
    const n = "Pipnori-0.1.0-" + suffix;
    assert.equal(
      formatRelease({
        ...record,
        assets: [
          {
            ...item,
            name: n,
            browser_download_url: item.browser_download_url.replace(name, n),
          },
        ],
      })!.assets[0].platform,
      suffix.split(".")[0],
    );
  }
  assert(formatRelease({ ...record, prerelease: true })!.preview);
  const d = mkdtempSync(join(tmpdir(), "pip-cache-"));
  const load = cache(d, async () => Response.json([record]));
  assert.equal((await load()).stale, false);
  const fallback = await cache(d, async () => {
    throw Error();
  })();
  assert(fallback.stale);
  assert.equal(fallback.releases[0].assets[0].count, 5);
});
