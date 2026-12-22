import { createHash } from "node:crypto";
import { imageSize } from "image-size";
import { fromBuffer } from "yauzl";
import { zipSync } from "fflate";
import { z } from "zod";
import { pet, schema, files, assetKey } from "./model";
export const MB = 1024 * 1024,
  MAX = 48 * MB;
export const hash = (data: Uint8Array) =>
  createHash("sha256").update(data).digest("hex");
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("Invalid image or archive");
}
export function identify(b: Buffer) {
  check(b.length > 12 && b.length <= 8 * MB);
  const { width: w, height: h, type } = imageSize(b);
  check(w && h && w <= 4096 && h <= 4096 && w * h <= 4194304);
  check(type === "gif" || type === "webp" || type === "png");
  if (type === "png")
    check(b.subarray(-8).toString("hex") === "49454e44ae426082");
  if (type === "gif") check(b.at(-1) === 59);
  if (type === "webp") check(b.readUInt32LE(4) + 8 === b.length);
  return hash(b) + "." + type;
}
export const manifest = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("pack"),
    version: z.literal(1),
    pets: z.array(pet).min(1).max(8),
  }),
  z.strictObject({
    type: z.literal("backup"),
    version: z.literal(1),
    state: schema,
  }),
]);
export type Manifest = z.infer<typeof manifest>;
export const members = (m: Manifest) =>
  files(m.type === "pack" ? m.pets : m.state.pets);
export function encode(m: Manifest, get: (key: string) => Buffer) {
  const data: Record<string, Uint8Array> = {
    "manifest.json": Buffer.from(JSON.stringify(manifest.parse(m))),
  };
  let total = data["manifest.json"].length;
  check(total <= 4 * MB);
  for (const file of members(m)) {
    const bytes = get(file);
    check(identify(bytes) === file);
    total += bytes.length;
    check(total <= MAX);
    data["images/" + file] = bytes;
  }
  return zipSync(data, { level: 0 });
}
export async function unpack(input: Buffer) {
  check(input.length <= MAX + MB);
  const archive = await new Promise<import("yauzl").ZipFile>(
    (resolve, reject) =>
      fromBuffer(
        input,
        {
          lazyEntries: true,
          strictFileNames: true,
          validateEntrySizes: true,
          autoClose: false,
        },
        (err, z) => (err ? reject(err) : resolve(z!)),
      ),
  );
  const list = new Map<string, Buffer>();
  let used = 0;
  try {
    check(archive.entryCount > 1 && archive.entryCount <= 129);
    await new Promise<void>((ok, fail) => {
      archive.once("error", fail);
      archive.once("end", ok);
      archive.on("entry", (e) => {
        const name: string = e.fileName,
          size = e.uncompressedSize;
        if (
          (name !== "manifest.json" &&
            !/^images\/[a-f0-9]{64}\.(png|webp|gif)$/.test(name)) ||
          list.has(name) ||
          e.isEncrypted() ||
          ![0, 8].includes(e.compressionMethod) ||
          ((e.externalFileAttributes >>> 16) & 0xf000) === 0xa000 ||
          !Number.isSafeInteger(size) ||
          size <= 0 ||
          size > (name === "manifest.json" ? 4 : 8) * MB ||
          size > e.compressedSize * 150 ||
          used + size > MAX
        )
          return fail(Error("Rejected ZIP entry"));
        used += size;
        archive.openReadStream(e, (err, stream) => {
          if (err || !stream) return fail(err);
          const chunks: Buffer[] = [];
          let n = 0;
          stream.on("error", fail);
          stream.on("data", (b: Buffer) => {
            n += b.length;
            if (n > size) {
              stream.destroy(Error("Size limit"));
              return;
            }
            chunks.push(b);
          });
          stream.on("end", () => {
            if (n !== size) return fail(Error("Truncated ZIP"));
            list.set(name, Buffer.concat(chunks));
            archive.readEntry();
          });
        });
      });
      archive.readEntry();
    });
  } finally {
    archive.close();
  }
  const m = manifest.parse(
    JSON.parse(list.get("manifest.json")!.toString("utf8")),
  );
  list.delete("manifest.json");
  check(members(m).size === list.size);
  const images = new Map<string, Buffer>();
  for (const key of members(m)) {
    const b = list.get("images/" + assetKey.parse(key));
    check(b && identify(b) === key);
    images.set(key, b);
  }
  return { m, images };
}
