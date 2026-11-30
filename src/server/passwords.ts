import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const cost = { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 };
const prefix = "scrypt:131072:8:1";
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 32, cost, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  );
}
export async function passwordHash(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return [prefix, salt.toString("hex"), key.toString("hex")].join(":");
}
const dummy = [prefix, "00".repeat(16), "00".repeat(32)].join(":");
export async function matchesPassword(password: string, hash?: string) {
  const encoded = hash || dummy;
  const [, , , , salt, key] = encoded.split(":");
  if (
    !encoded.startsWith(prefix + ":") ||
    !/^[0-9a-f]{32}$/.test(salt) ||
    !/^[0-9a-f]{64}$/.test(key)
  )
    return false;
  const actual = await derive(password, Buffer.from(salt, "hex"));
  return timingSafeEqual(actual, Buffer.from(key, "hex")) && Boolean(hash);
}
