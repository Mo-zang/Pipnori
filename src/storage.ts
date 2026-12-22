import fs from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { State, Pet, assetKey, schema, initial, files } from "./model";
import { unpack, identify, MB, MAX, encode, Manifest } from "./pack";

export function bounded(path: string, limit = MAX + MB) {
  const f = fs.lstatSync(path);
  if (!f.isFile() || f.size > limit) throw Error("Bad size");
  return fs.readFileSync(path);
}
function atomic(path: string, b: Buffer | string) {
  const tmp = path + ".tmp-" + randomUUID();
  fs.writeFileSync(tmp, b, { mode: 0o600, flush: true, flag: "wx" });
  fs.renameSync(tmp, path);
}
export class Storage {
  path: string;
  dir: string;
  constructor(readonly root: string) {
    this.dir = join(root, "assets");
    this.path = join(root, "desk.json");
    fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
  }
  image = (file: string) =>
    bounded(join(this.dir, assetKey.parse(file)), 8 * MB);
  put = (b: Buffer) => {
    const key = identify(b);
    const path = join(this.dir, key);
    if (!fs.existsSync(path)) atomic(path, b);
    return key;
  };
  async boot() {
    for (const p of [this.path, this.path + ".bak"])
      if (fs.existsSync(p))
        try {
          const state = schema.parse(JSON.parse(bounded(p, 4 * MB).toString()));
          for (const f of files(state.pets))
            if (identify(this.image(f)) !== f) throw Error("damaged");
          if (p !== this.path) atomic(this.path, JSON.stringify(state));
          return state;
        } catch {
          continue;
        }
    if (fs.existsSync(this.path) || fs.existsSync(this.path + ".bak"))
      throw Error("Recovery needed");
    const seed = join(this.root, "first.pip");
    const { m, images } = await unpack(
      bounded(
        fs.existsSync(seed) ? seed : join(__dirname, "art/pip/default.pip"),
      ),
    );
    if (m.type !== "pack") throw Error("bad starter");
    images.forEach(this.put);
    const state = initial(m.pets);
    this.save(state);
    return state;
  }
  save(state: State) {
    const data = JSON.stringify(schema.parse(state));
    if (Buffer.byteLength(data) > 4 * MB) throw Error("Storage limit");
    if (fs.existsSync(this.path))
      fs.copyFileSync(this.path, this.path + ".bak");
    atomic(this.path, data);
  }
  gc(state: State) {
    const keep = files(state.pets);
    try {
      const prev = schema.parse(
        JSON.parse(bounded(this.path + ".bak", 4 * MB).toString()),
      );
      for (const f of files(prev.pets)) keep.add(f);
    } catch {
      return;
    }
    for (const f of fs.readdirSync(this.dir))
      if (assetKey.safeParse(f).success && !keep.has(f))
        fs.unlinkSync(join(this.dir, f));
  }
  export(path: string, data: Manifest) {
    atomic(path, Buffer.from(encode(data, this.image)));
  }
  async defaults(id: string): Promise<Pet> {
    const { m, images } = await unpack(
      bounded(join(__dirname, "art/pip/default.pip")),
    );
    if (m.type !== "pack") throw Error();
    images.forEach(this.put);
    return { ...m.pets[0], id };
  }
}
