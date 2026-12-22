import { build } from "esbuild";
import {
  cpSync,
  rmSync,
  existsSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
if (!existsSync("art/pip/default.pip")) await import("./art.mjs");
rmSync("dist", { recursive: true, force: true });
await build({
  entryPoints: ["src/main.ts", "src/preload.ts"],
  outdir: "dist",
  bundle: true,
  platform: "node",
  format: "cjs",
  external: ["electron"],
  outExtension: { ".js": ".cjs" },
  target: "node22",
});
await build({
  entryPoints: ["src/ui.tsx"],
  outdir: "dist",
  bundle: true,
  platform: "browser",
  format: "iife",
  jsx: "automatic",
  minify: true,
  loader: { ".woff2": "file" },
  assetNames: "fonts/[name]-[hash]",
  define: { "process.env.NODE_ENV": '"production"' },
});
cpSync("src/index.html", "dist/index.html");
for (const name of ["icon.png", "tray.png", "pip/default.pip"])
  cpSync("art/" + name, "dist/art/" + name);
await import("./notices.mjs");
for (const name of ["LICENSE", "ART-LICENSE.md", "THIRD_PARTY_NOTICES.md"])
  cpSync(name, "dist/" + name);
for (const name of ["studio.png", "calc.png", "language.js"])
  cpSync("site/public/" + name, "dist/" + name);
const { name, version, description, license, author, productName } = JSON.parse(
  readFileSync("package.json", "utf8"),
);
writeFileSync(
  "dist/package.json",
  JSON.stringify({
    name,
    version,
    description,
    license,
    author,
    productName,
    main: "main.cjs",
  }),
);
if (existsSync("site/public/manual.html"))
  cpSync("site/public/manual.html", "dist/manual.html");
if (existsSync("site/public/screen.png"))
  cpSync("site/public/screen.png", "dist/screen.png");
