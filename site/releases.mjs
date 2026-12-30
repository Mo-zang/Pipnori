import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { join } from "node:path";
export const repo = "https://github.com/Mo-zang/Pipnori";
export function formatRelease(r) {
  if (
    !r ||
    r.draft !== false ||
    typeof r.prerelease !== "boolean" ||
    !/^v\d+\.\d+\.\d+(-[a-z\d.-]+)?$/i.test(r.tag_name) ||
    !Number.isFinite(Date.parse(r.published_at)) ||
    !Array.isArray(r.assets)
  )
    return null;
  const tag = r.tag_name,
    base = repo + "/releases/download/" + tag + "/",
    brand = /^v0\.1\./.test(tag) ? "Pipnori" : "DakkuPet",
    prefix = brand + "-" + tag.slice(1) + "-";
  const assets = [];
  for (const a of r.assets) {
    if (
      a.state !== "uploaded" ||
      a.browser_download_url !== base + a.name ||
      !a.name.startsWith(prefix) ||
      !Number.isSafeInteger(a.size) ||
      a.size < 1 ||
      !Number.isSafeInteger(a.download_count) ||
      a.download_count < 0
    )
      continue;
    const match = /^(mac-(?:arm64|x64|universal)|win-x64)\.(zip|exe|dmg)$/.exec(
      a.name.slice(prefix.length),
    );
    if (
      !match ||
      !/^sha256:[a-f0-9]{64}$/.test(a.digest) ||
      (match[2] !== "zip" &&
        match[2] !== (match[1] === "win-x64" ? "exe" : "dmg"))
    )
      continue;
    assets.push({
      platform: match[1],
      ext: match[2],
      url: base + a.name,
      bytes: a.size,
      count: a.download_count,
      sha: a.digest.slice(7),
    });
  }
  if (!assets.length) return null;
  return {
    tag,
    date: r.published_at.slice(0, 10),
    preview: r.prerelease || tag.includes("-"),
    notes: String(r.body || "").slice(0, 6000),
    assets,
  };
}
export function cache(dir, get = fetch) {
  const file = join(dir, "last.json");
  let inflight,
    until = 0,
    last = [],
    stale = true;
  const clean = (rows) => rows.map(formatRelease).filter(Boolean);
  try {
    last = clean(JSON.parse(readFileSync(file, "utf8")));
  } catch {}
  async function refresh() {
    try {
      const res = await get(
        "https://api.github.com/repos/Mo-zang/Pipnori/releases?per_page=30",
        {
          headers: {
            "User-Agent": "DakkuPet-downloads",
            Accept: "application/vnd.github+json",
          },
          redirect: "error",
          signal: AbortSignal.timeout(6500),
        },
      );
      if (!res.ok) throw Error();
      const rows = await res.json(),
        filtered = clean(rows);
      if (rows.length && !filtered.length) throw Error();
      last = filtered;
      stale = false;
      until = Date.now() + 600000;
      mkdirSync(dir, { recursive: true });
      writeFileSync(file + ".tmp", JSON.stringify(rows), { mode: 0o600 });
      renameSync(file + ".tmp", file);
    } catch {
      stale = true;
      until = Date.now() + 90000;
    }
  }
  return async () => {
    if (Date.now() > until) {
      inflight ??= refresh().finally(() => {
        inflight = undefined;
      });
      await inflight;
    }
    return { releases: last, stale };
  };
}
