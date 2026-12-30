import fs from "node:fs";
import sharp from "sharp";
import enc from "gifenc";
import toIco from "png-to-ico";
import { zipSync } from "fflate";
import { createHash } from "node:crypto";
const { GIFEncoder, quantize, applyPalette } = enc;
for (const d of ["art", "art/pip", "docs", "site/public"])
  fs.mkdirSync(d, { recursive: true });
const modes = [
  "idle",
  "walk",
  "run",
  "dance",
  "jump",
  "rest",
  "sleep",
  "roll",
  "sit",
  "peek",
  "hang",
  "climb",
  "greet",
  "chase",
  "celebrate",
  "cheer",
];
function draw(m, i, icon = false) {
  const t = (i * Math.PI) / 4,
    k = Math.sin(t),
    j = Math.cos(t),
    walk = ["walk", "run", "chase", "climb"].includes(m),
    happy = ["dance", "greet", "celebrate", "cheer", "jump"].includes(m),
    sleep = m === "sleep",
    hug = m === "rest" || m === "sit",
    lean = m === "peek",
    up = m === "hang" || m === "climb",
    roll = m === "roll";
  const bob = walk
    ? -6 * Math.abs(k)
    : happy
      ? (-(m === "jump" ? 24 : 9) * (1 - j)) / 2
      : 2 * k;
  const cy = sleep ? 139 + 1.5 * k : hug ? 126 : 116 + bob;
  const cx = 100 + (lean ? 10 * k : roll ? 23 * k : 0),
    face = roll ? 50 * k : lean ? 18 : walk ? 7 : 0;
  const oval = (x, y, rx, ry, c = "#fff7df", s = 4) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" stroke-width="${s}"/>`;
  const spark = (x, y, r) =>
    `<path fill="${i % 2 ? "#ffe066" : "#ffabbd"}" stroke-width="2.6" d="M${x} ${y - r}q0 ${r} ${r} ${r}q-${r} 0 -${r} ${r}q0 -${r} -${r} -${r}q${r} 0 ${r} -${r}"/>`;
  const closed = sleep || (i === 6 && m === "idle") || (happy && j < 0);
  const eye = (x) =>
    closed
      ? `<path fill="none" d="M${x - 6} 0q6 ${sleep ? 6 : -9} 12 0"/>`
      : oval(x, 0, 5, 7, "#57383b", 0) + oval(x - 1, -2, 1.8, 2.2, "white", 0);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="512" height="512" stroke="#563741" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round">
${icon ? '<rect width="200" height="200" rx="48" fill="#ffb5c4" stroke="none"/>' : ""}
<g transform="translate(${cx},${cy})">
${!sleep && !roll ? [-1, 1].map((n) => oval(n * (23 + (walk ? 10 * k : 0)), (hug ? 51 : 54) + (walk ? 10 * j * n : happy ? 5 * n * k : 0), 13, 10, "#ffb57b")).join("") : ""}
<g transform="translate(${roll ? 43 * k : 0},${sleep ? -36 : roll ? -47 * j : -55}) rotate(${roll ? 85 * k : 12 * k})"><path fill="#9ed6a0" d="M0 7Q-34 7 -29 -20Q-4 -26 0 0Q5 -31 32 -24Q35 8 0 7Z"/></g>
${sleep ? '<path fill="#fff7df" d="M-76 10Q-76-39-21-42Q22-44 45-22Q82-12 75 22Q69 42 0 41Q-77 44-76 10Z"/>' : roll ? oval(0, 0, 60, 55) : '<path fill="#fff7df" d="M-61 5C-67 -36 -40 -60 0 -60C40 -60 67 -36 61 5Q70 57 0 57Q-70 57 -61 5Z"/>'}
<g transform="translate(${sleep ? -13 : face},${sleep ? 0 : -9})">
${
  roll && j < -0.45
    ? ""
    : `${oval(-37, 10, 11, 6, "#ffb6ac", 0)}${oval(37, 10, 11, 6, "#ffb6ac", 0)}${eye(-21)}${eye(21)}
${happy ? '<path fill="#f79995" d="M-8 6Q0 9 8 6Q8 22 0 22Q-8 22-8 6Z"/>' : '<path fill="none" stroke-width="3.6" d="M-7 8q3 6 7 0q4 6 8 0"/>'}`
}</g>
${sleep ? "" : `<path fill="#f7919d" stroke-width="3" d="M-43 21Q-2 34 43 21L28 32L38 47L15 35Q-1 48 -43 21Z"/>`}
${[-1, 1].map((n) => oval(n * (sleep ? 23 : up ? 44 : hug ? 29 : happy ? 60 : 47), sleep ? 26 : up ? -29 + (m === "climb" ? 14 * k * n : 0) : happy ? (n > 0 || m !== "greet" ? -16 + 18 * n * k : 25) : roll ? 26 * j * n : walk ? 24 + k * n * 12 : 27, 11, 13)).join("")}
</g>
${happy || m === "cheer" ? spark(22, 54 + 9 * k, 10) + spark(171, 40 - 8 * k, 14) + spark(181, 81, 7) : ""}
${sleep ? oval(145, 76 - 9 * k, 8 + 3 * k, 8 + 3 * k, "#e4f6fd", 3) + oval(159, 55 - 12 * k, 4, 4, "#e4f6fd", 2) : ""}</svg>`;
  return Buffer.from(s);
}
const pet = {
  id: "pip",
  name: "Pip",
  author: "DakkuPet",
  license: "CC0-1.0",
  info: "A pocket sprout",
  size: 136,
  speed: 66,
  frequency: 52,
  pattern: "play",
  visible: true,
  ax: 50,
  ay: 100,
  click: "tasks",
  double: "notes",
  right: "menu",
  speech: "",
  clips: {},
};
const zip = {};
for (const m of modes) {
  const frames = [];
  for (let i = 0; i < 8; i++)
    frames.push(await sharp(draw(m, i)).resize(240, 240).png().toBuffer());
  const bytes = await sharp({
    create: { width: 960, height: 480, channels: 4, background: "#00000000" },
  })
    .composite(
      frames.map((input, i) => ({
        input,
        left: (i % 4) * 240,
        top: Math.floor(i / 4) * 240,
      })),
    )
    .png()
    .toBuffer();
  const file = createHash("sha256").update(bytes).digest("hex") + ".png";
  zip["images/" + file] = bytes;
  pet.clips[m] = {
    file,
    rate: 1,
    weight: 60,
    repeat: 0,
    cols: 4,
    rows: 2,
    ms: m === "idle" ? 240 : m === "sleep" ? 300 : m === "run" ? 65 : 115,
  };
}
const data = JSON.stringify({ type: "pack", version: 1, pets: [pet] });
zip["manifest.json"] = Buffer.from(data);
fs.writeFileSync("art/pip/default.pip", zipSync(zip, { level: 0 }));
await sharp(draw("greet", 2, true))
  .resize(1024, 1024)
  .png()
  .toFile("art/icon.png");
await sharp(draw("idle", 0)).resize(64, 64).png().toFile("art/tray.png");
fs.copyFileSync("art/icon.png", "site/public/pip.png");
fs.writeFileSync("art/icon.ico", await toIco("art/icon.png"));
const gif = GIFEncoder();
for (const m of ["idle", "walk", "dance", "sleep", "celebrate"]) {
  for (let i = 0; i < 8; i++) {
    const rgba = await sharp(draw(m, i))
      .resize(260, 260)
      .ensureAlpha()
      .raw()
      .toBuffer();
    const palette = quantize(rgba, 192, {
      format: "rgba4444",
      oneBitAlpha: true,
    });
    const idx = applyPalette(rgba, palette, "rgba4444");
    gif.writeFrame(idx, 260, 260, {
      palette,
      transparent: true,
      transparentIndex: palette.findIndex((c) => c[3] === 0),
      delay: pet.clips[m].ms,
      dispose: 2,
      repeat: 0,
    });
  }
}
gif.finish();
fs.writeFileSync("site/public/motion.gif", gif.bytes());
