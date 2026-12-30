const { execFileSync } = require("node:child_process");
const { join } = require("node:path");
// Local integrity only. Never auto-select a developer's identity.
module.exports = async ({ electronPlatformName, appOutDir }) => {
  if (electronPlatformName !== "darwin" || appOutDir.endsWith("-temp")) return;
  const bundle = join(appOutDir, require("../package.json").productName + ".app");
  execFileSync("/usr/bin/codesign", [
    "--force",
    "--deep",
    "--sign",
    "-",
    "--timestamp=none",
    bundle,
  ]);
  execFileSync("/usr/bin/codesign", ["--verify", "--deep", "--strict", bundle]);
};
