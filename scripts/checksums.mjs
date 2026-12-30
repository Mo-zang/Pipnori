import { createHash } from "node:crypto";
import {
  createReadStream,
  writeFileSync,
  readdirSync,
  readFileSync,
} from "node:fs";
import { join } from "node:path";
const dir = process.argv[2] || "release",
  { productName, version } = JSON.parse(readFileSync("package.json"));
const files = readdirSync(dir)
  .filter(
    (name) =>
      name.startsWith(productName + "-" + version + "-") &&
      /-(?:win-x64\.(?:zip|exe)|mac-(?:arm64|x64|universal)\.(?:zip|dmg))$/.test(
        name,
      ),
  )
  .sort();
if (
  !files.length ||
  (process.argv.includes("--complete") && files.length !== 8)
)
  throw Error("Missing distribution files");
let result = "";
for (const f of files) {
  const hash = createHash("sha256");
  for await (const b of createReadStream(join(dir, f))) hash.update(b);
  result += hash.digest("hex") + "  " + f + "\n";
}
writeFileSync(join(dir, "SHA256SUMS.txt"), result);
console.log(result);
