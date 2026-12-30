// macOS cross-build QA. The file names come from the local build only.
import { execFileSync } from "node:child_process";
import {
  readdirSync,
  linkSync,
  existsSync,
  readFileSync,
  statSync,
} from "node:fs";
import { join } from "node:path";
const { productName, version } = JSON.parse(readFileSync("package.json"));
const base = productName + "-" + version + "-";
for (const arch of ["arm64", "x64", "universal"]) {
  const bundle = join(
    "release",
    arch === "x64" ? "mac" : "mac-" + arch,
    productName + ".app",
  );
  execFileSync("codesign", ["--verify", "--deep", "--strict", bundle]);
  execFileSync(
    "hdiutil",
    ["verify", join("release", base + "mac-" + arch + ".dmg")],
    { stdio: "pipe" },
  );
  console.log(arch, "signature integrity, DMG OK");
}
for (const ext of ["exe", "zip"]) {
  const name = base + "win-x64." + ext,
    from = join("release", "windows", name),
    to = join("release", name);
  if (existsSync(to) && statSync(to).ino !== statSync(from).ino)
    throw Error("Unexpected separate target: " + name);
  if (!existsSync(to)) linkSync(from, to);
}
for (const name of readdirSync("release").filter(
  (x) => x.startsWith(base) && x.endsWith(".zip"),
)) {
  const path = join("release", name);
  execFileSync("unzip", ["-tq", path], { stdio: "pipe" });
  const entries = execFileSync("unzip", ["-Z1", path], {
    encoding: "utf8",
  }).split("\n");
  if (
    !entries.some((k) => k.endsWith("/app.asar")) ||
    entries.some((k) =>
      /(?:^|\/)(\.private|\.env|first\.pip|desk\.json|id_rsa)(?:$|\/)/.test(k),
    )
  )
    throw Error("Unexpected package files");
  console.log(name, "ZIP OK");
}
execFileSync(
  process.execPath,
  ["scripts/checksums.mjs", "release", "--complete"],
  { stdio: "inherit" },
);
