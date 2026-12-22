import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zipSync, unzipSync } from "fflate";
import { Storage } from "../src/storage";
import { unpack, encode, identify } from "../src/pack";
import { schema, occurs, initial, eligible, fit, Task } from "../src/model";
const bytes = readFileSync("art/pip/default.pip");
test("art pack can roundtrip a complete local backup", async () => {
  const { m, images } = await unpack(bytes);
  assert(m.type === "pack");
  const s = initial(m.pets);
  s.notes.push({ id: "abc", text: "일기", color: "#ffabcd", pin: true });
  const b = encode({ type: "backup", version: 1, state: s }, (k) =>
    images.get(k)!,
  );
  const r = await unpack(Buffer.from(b));
  assert(r.m.type === "backup");
  assert.deepEqual(r.m.state, s);
  assert(!eligible(s.pets[0], false, false, false).includes("climb"));
  assert(!schema.safeParse({ ...s, pets: [...s.pets, ...s.pets] }).success);
  const storage = new Storage(mkdtempSync(join(tmpdir(), "pip-test-")));
  images.forEach(storage.put);
  storage.save(s);
  assert.deepEqual(await storage.boot(), s);
});
test("foreign files and unsafe filenames rejected", async () => {
  const list = unzipSync(bytes);
  for (const name of [
    "../exit",
    "images/code.exe",
    "/tmp/a.png",
    "images/../manifest.json",
    "file.js",
  ])
    await assert.rejects(
      unpack(Buffer.from(zipSync({ ...list, [name]: new Uint8Array([1]) }))),
    );
  const a = Object.keys(list).find((k) => k !== "manifest.json")!;
  list[a] = new Uint8Array([1]);
  await assert.rejects(unpack(Buffer.from(zipSync(list))));
  assert.throws(() => identify(Buffer.alloc(9 * 1024 * 1024)));
  assert.throws(() => identify(Buffer.from("<html>no</html>")));
});
test("repeats, negative display coordinates and work-area edges", () => {
  const t = { date: "2026-02-23", repeat: "weekly" } as Task;
  assert(occurs(t, "2026-03-02"));
  assert(!occurs(t, "2026-02-16"));
  assert(!occurs(t, "2026-02-24"));
  assert.deepEqual(
    fit(
      { x: 1000, y: -300, width: 150, height: 120 },
      { x: -1200, y: 0, width: 1200, height: 1000 },
    ),
    { x: -150, y: 0, width: 150, height: 120 },
  );
});
