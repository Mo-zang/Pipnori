import fs from "node:fs";
// Electron resolves its runtime lazily on fresh CI runners.
import "electron";
const load = (file) => fs.readFileSync(file, "utf8");
const { packages: p } = JSON.parse(load("package-lock.json"));
let out =
  "# Third-party notices\n\nGenerated from package-lock.json by npm run notices. Runtime JavaScript, icons and local fonts retain the terms below. See ART-LICENSE.md for the original sprout artwork. Build/test tools (including sharp/libvips) are not shipped in app.asar.\n\n";
const index = new Set();
for (const [dir, meta] of Object.entries(p)) {
  if (!dir) continue;
  const name = dir.split("node_modules/").pop();
  if (!meta.license) throw Error(name + " lacks license metadata");
  index.add(
    "- " +
      name +
      "@" +
      meta.version +
      " : " +
      meta.license +
      (meta.dev ? " (development)" : ""),
  );
  if (meta.dev && name !== "electron") continue;
  const file = dir + (name === "electron" ? "/dist/LICENSE" : "/LICENSE");
  out +=
    "## [" +
    name +
    " " +
    meta.version +
    "](https://www.npmjs.com/package/" +
    name +
    "/v/" +
    meta.version +
    ") · " +
    meta.license +
    "\n\n~~~text\n" +
    load(file).trim() +
    "\n~~~\n\n";
}
out +=
  "## Chromium\n\nSee LICENSES.chromium.html included with the runtime.\n\n## Lockfile inventory, including platform-specific build tools\n\n" +
  [...index].sort().join("\n") +
  "\n";
fs.writeFileSync("THIRD_PARTY_NOTICES.md", out);
fs.mkdirSync("dist", { recursive: true });
fs.copyFileSync(
  "node_modules/electron/dist/LICENSES.chromium.html",
  "dist/LICENSES.chromium.html",
);
