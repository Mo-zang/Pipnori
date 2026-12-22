import { readFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";
import sharp from "sharp";
import assert from "node:assert/strict";
const b32 = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
function chunk(type, ...payload) {
  const v = Buffer.concat([Buffer.from(type), ...payload]);
  return Buffer.concat([b32(v.length - 4), v, b32(crc32(v))]);
}
function twoFramePng() {
  const size = b32(4),
    rect = [size, size, b32(0), b32(0)];
  const control = (i) =>
    chunk("fcTL", b32(i), ...rect, Buffer.from([0, 1, 0, 5, 0, 0]));
  const pixels = (red) =>
    deflateSync(
      Buffer.concat(
        Array.from({ length: 4 }, () =>
          Buffer.from([
            0,
            0,
            0,
            0,
            0,
            ...Array(3).fill([red, 32, 180, 220]).flat(),
          ]),
        ),
      ),
    );
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", size, size, Buffer.from([8, 6, 0, 0, 0])),
    chunk("acTL", b32(2), b32(0)),
    control(0),
    chunk("IDAT", pixels(250)),
    control(1),
    chunk("fdAT", b32(2), pixels(10)),
    chunk("IEND"),
  ]);
}
export async function verifyFormats(home, buddy) {
  const gif = readFileSync("site/public/motion.gif");
  const webp = await sharp(gif, { animated: true }).webp().toBuffer();
  const saved = await home.evaluate(
    async () => (await window.pip.call("read")).state.pets,
  );
  await home.evaluate(() => window.pip.call("prefs", { pause: false }));
  await buddy.evaluate(() => window.pip.call("grab"));
  const reports = [];
  for (const [type, buf] of [
    ["APNG", twoFramePng()],
    ["GIF", gif],
    ["WebP", webp],
  ]) {
    await home.evaluate(async (bytes) => {
      const call = window.pip.call,
        file = await call("dropImage", new Uint8Array(bytes));
      const group = (await call("read")).state.pets;
      group[0].clips = {
        idle: {
          file,
          weight: 60,
          rate: 1,
          repeat: 0,
          cols: 1,
          rows: 1,
          ms: 200,
        },
      };
      await call("pets", group);
    }, Array.from(buf));
    await buddy.waitForTimeout(170);
    const track = await buddy.evaluate(async () => {
      const { pet, prefs } = await window.pip.call("read"),
        file = pet.clips.idle.file;
      const data = await window.pip.call("image", file);
      const dec = new ImageDecoder({
        data,
        type: "image/" + file.split(".").pop(),
        preferAnimation: true,
      });
      await dec.tracks.ready;
      const t = dec.tracks.selectedTrack,
        res = [
          t.frameCount,
          t.repetitionCount,
          document.hidden,
          prefs.pause,
          !!document.querySelector("[role=alert]"),
        ];
      dec.close();
      return res;
    });
    assert(
      track[0] > 1 && !track[2] && !track[3] && !track[4],
      type + " track",
    );
    const count = await buddy.evaluate(async () => {
      const c = document.querySelector("canvas"),
        ctx = c.getContext("2d"),
        values = new Set();
      for (let i = 0; i < 18; i++) {
        const data = ctx.getImageData(0, 0, c.width, c.height).data;
        let v = 0;
        for (let j = 0; j < data.length; j += 124)
          v = (v + data[j] * 3 + data[j + 1] + data[j + 3]) % 100000000;
        if (v && data[3] === 0) values.add(v);
        await new Promise((r) => setTimeout(r, 100));
      }
      return values.size;
    });
    console.log(type, "distinct transparent frames:", count);
    reports.push([type, count]);
  }
  await home.evaluate((x) => window.pip.call("pets", x), saved);
  await buddy.evaluate(() => window.pip.call("drop"));
  for (const [type, count] of reports) assert(count >= 2, type + " animation");
}
