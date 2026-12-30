import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { unzipSync } from "fflate";
const require = createRequire(import.meta.url);
const asar = require("@electron/asar");
const git = (...args) => execFileSync("git", args, { maxBuffer: 16000000 });
let count = 0;
const inspect = (name, b) => {
  const badPath =
    /(^|\/)(\.env[^/]*|\.private|\.aws|first\.pip|desk\.json|id_rsa|id_ed25519|node_modules|cache|release|dist)(\/|$)|\.(p12|pfx|pem|key|exe|dmg|zip|jpe?g|mobileprovision)$/i;
  if (badPath.test(name))
    throw Error("Unexpected tracked or packaged path: " + name);
  count++;
  if (b.includes(0)) return;
  const patterns = [
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /(?:gh[pousr]_|github_pat_)[a-zA-Z0-9_]{24,}/,
    /AKIA[A-Z0-9]{16}/,
    /(?:\/Users\/|[A-Z]:\\Users\\)[\w.-]+[\\/]/i,
    /(?:password|passwd|secret|api_key|access_token)\s*[:=]\s*['"][^'"\s]{6,}/i,
    /(?:[0-9]{1,3}\.){3}[0-9]{1,3}:\d+(?:\/|$)/m,
  ];
  if (patterns.some((re) => re.test(b.toString())))
    throw Error("Review sensitive text: " + name);
};
const paths = git("ls-files", "-z").toString().split("\0").filter(Boolean);
for (const f of paths) inspect(f, readFileSync(f));
if (process.argv.includes("--history")) {
  const ids = new Set();
  for (const rev of git("rev-list", "--all")
    .toString()
    .trim()
    .split("\n")
    .filter(Boolean)) {
    for (const line of git("ls-tree", "-r", "-z", rev)
      .toString()
      .split("\0")
      .filter(Boolean)) {
      const [meta, file] = line.split("\t"),
        id = meta.split(" ")[2];
      if (ids.has(id + file)) continue;
      inspect(file, git("cat-file", "blob", id));
      ids.add(id + file);
    }
  }
  console.log("History objects:", ids.size);
}
const pack = readFileSync("art/pip/default.pip");
const contents = unzipSync(pack),
  manifest = JSON.parse(Buffer.from(contents["manifest.json"]));
if (
  manifest.pets.length !== 1 ||
  manifest.pets[0].name !== "Pip" ||
  manifest.pets[0].license !== "CC0-1.0"
)
  throw Error("Unexpected starter");
for (const [key, data] of Object.entries(contents))
  inspect(key, Buffer.from(data));
let bundles = 0;
function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, e.name);
    if (e.isDirectory()) walk(path);
    if (e.name !== "app.asar") continue;
    bundles++;
    const manifest = JSON.parse(
      asar.extractFile(path, "package.json").toString(),
    );
    if (
      manifest.main !== "main.cjs" ||
      manifest.version !== JSON.parse(readFileSync("package.json")).version
    )
      throw Error("Wrong application entry or version");
    for (const key of [
      "main.cjs",
      "preload.cjs",
      "index.html",
      "ui.css",
      "ui.js",
      "manual.html",
      "art/pip/default.pip",
    ]) {
      if (!asar.extractFile(path, join(key)).length)
        throw Error("Missing required file: " + key);
    }
    for (const item of asar.listPackage(path)) {
      const name = item.replaceAll("\\", "/").replace(/^\//, "");
      // ASAR follows the host path separator, unlike the portable allowlist.
      const nativeName = join(name);
      if (asar.statFile(path, nativeName).files) continue;
      const bytes = asar.extractFile(path, nativeName);
      inspect(name, bytes);
      if (
        !/^(?:[A-Za-z0-9_.-]+\.(?:html|cjs|js|css|md)|LICENSE|(?:screen|studio|calc)\.png|package\.json|fonts\/[\w.-]+\.woff2|art\/(?:icon\.png|tray\.png|pip\/default\.pip))$/.test(
          name,
        )
      )
        throw Error("Unexpected package member: " + name);
      if (
        name !== "package.json" &&
        !bytes.equals(readFileSync(join("dist", name)))
      )
        throw Error("Stale bundle: " + name);
      if (name.endsWith(".pip") && !bytes.equals(pack))
        throw Error("Private asset");
    }
  }
}
const output = process.argv.find((arg) => arg.startsWith("--dir="))?.slice(6) || "release";
if (existsSync(output)) walk(output);
if (!bundles) throw Error("No packaged application found");
console.log("Checked files:", count, "app archives:", bundles);
