import test from "node:test";
import assert from "node:assert/strict";
import { parseLink, publicAddress } from "../src/download";
test("HTTPS direct images: public host, no local addresses, ports or credentials", () => {
  assert.equal(
    parseLink("https://images.example.org/photo.gif?size=320").hostname,
    "images.example.org",
  );
  for (const bad of [
    "file:///tmp/x",
    "http://example.org",
    "https://127.0.0.1",
    "https://localhost",
    "https://example.org:9999",
    "https://u:p@example.org",
    "https://[::1]",
    "https://host.internal",
  ])
    assert.throws(() => parseLink(bad));
  for (const address of [
    "127.0.0.1",
    "10.0.0.1",
    "172.16.4.2",
    "169.254.1.1",
    "192.168.1.1",
    "0.0.0.0",
    "::ffff:127.0.0.1",
    "224.0.0.1",
  ])
    assert(!publicAddress(address));
  assert(publicAddress("1.1.1.1"));
});
