import { get } from "node:https";
import { Resolver } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { identify, MB } from "./pack";

const special = new BlockList();
for (const prefix of [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "172.16.0.0/12",
  "192.0.0.0/24",
  "192.0.2.0/24",
  "192.88.99.0/24",
  "192.168.0.0/16",
  "198.18.0.0/15",
  "198.51.100.0/24",
  "203.0.113.0/24",
  "224.0.0.0/3",
]) {
  const [net, bits] = prefix.split("/");
  special.addSubnet(net, +bits);
}
export const publicAddress = (addr: string) =>
  isIP(addr) === 4 && !special.check(addr);
export function parseLink(value: unknown) {
  if (typeof value !== "string" || value.length > 2048 || /[\s\\]/.test(value))
    throw Error("Bad link");
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.hash ||
    isIP(url.hostname) ||
    !/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
      url.hostname,
    ) ||
    /\.(local|internal|localhost|lan|home|arpa|test|invalid)$/i.test(
      url.hostname,
    )
  )
    throw Error("Public HTTPS only");
  return url;
}
export async function downloadImage(value: unknown) {
  const url = parseLink(value);
  const addresses = await new Resolver({ timeout: 2500, tries: 1 }).resolve4(
    url.hostname,
  );
  if (!addresses.length || !addresses.every(publicAddress))
    throw Error("Non-public address");
  // Connect to the vetted address only, retaining the original name for TLS verification.
  return new Promise<Buffer>((resolve, reject) => {
    const req = get(
      {
        hostname: addresses[0],
        servername: url.hostname,
        agent: false,
        port: 443,
        path: url.pathname + url.search,
        signal: AbortSignal.timeout(12000),
        headers: {
          Host: url.host,
          Accept: "image/png,image/gif,image/webp,image/apng",
          "Accept-Encoding": "identity",
        },
      },
      (res) => {
        const type = String(res.headers["content-type"] || "")
          .split(";")[0]
          .trim()
          .toLowerCase();
        function fail() {
          res.destroy();
          reject(Error("Unsupported response"));
        }
        res.on("error", reject);
        if (
          res.statusCode !== 200 ||
          !["image/png", "image/gif", "image/webp", "image/apng"].includes(
            type,
          ) ||
          Number(res.headers["content-length"]) > 8 * MB
        )
          return fail();
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (b: Buffer) => {
          size += b.length;
          if (size > 8 * MB) return fail();
          chunks.push(b);
        });
        res.on("end", () => {
          try {
            const body = Buffer.concat(chunks);
            if (
              !res.complete ||
              !identify(body).endsWith(
                "." + (type === "image/apng" ? "png" : type.slice(6)),
              )
            )
              return fail();
            resolve(body);
          } catch {
            fail();
          }
        });
      },
    );
    req.on("error", reject);
  });
}
