import {
  createHash,
  createHmac,
  randomBytes,
  scrypt as nodeScrypt,
  type ScryptOptions,
  timingSafeEqual,
} from "node:crypto";
const SCRYPT_N = 32_768;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;

function deriveScrypt(
  password: string,
  salt: Buffer,
  keyLength: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    nodeScrypt(password, salt, keyLength, options, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

export type PasswordHash = {
  salt: Buffer;
  digest: Buffer;
  cost: number;
  blockSize: number;
  parallelization: number;
};

export function parseAdminPasswordHash(value: string | undefined): PasswordHash | null {
  if (!value) return null;
  const [scheme, rawCost, rawBlockSize, rawParallelization, rawSalt, rawDigest] =
    value.split("$");
  const cost = Number(rawCost);
  const blockSize = Number(rawBlockSize);
  const parallelization = Number(rawParallelization);

  if (
    scheme !== "scrypt" ||
    !Number.isInteger(cost) ||
    cost < 16_384 ||
    cost > 131_072 ||
    (cost & (cost - 1)) !== 0 ||
    blockSize !== 8 ||
    parallelization !== 1 ||
    !rawSalt ||
    !rawDigest
  ) {
    return null;
  }

  try {
    const salt = Buffer.from(rawSalt, "base64url");
    const digest = Buffer.from(rawDigest, "base64url");
    if (salt.length < 16 || salt.length > 64 || digest.length !== KEY_LENGTH) return null;
    return { salt, digest, cost, blockSize, parallelization };
  } catch {
    return null;
  }
}

export async function verifyAdminPassword(
  password: string,
  hash: PasswordHash,
): Promise<boolean> {
  try {
    const computed = await deriveScrypt(password, hash.salt, hash.digest.length, {
      N: hash.cost,
      r: hash.blockSize,
      p: hash.parallelization,
      maxmem: 256 * 1024 * 1024,
    });
    return timingSafeEqual(computed, hash.digest);
  } catch {
    return false;
  }
}

export function createAdminPasswordHash(password: string): Promise<string> {
  const salt = randomBytes(24);
  return deriveScrypt(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: 64 * 1024 * 1024,
  }).then((digest) => {
    const encodedSalt = salt.toString("base64url");
    const encodedDigest = digest.toString("base64url");
    return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${encodedSalt}$${encodedDigest}`;
  });
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function createAdminSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashAdminSource(source: string, secret: string): string {
  return createHmac("sha256", secret).update(source, "utf8").digest("hex");
}

export function hashAdminRateBucket(sessionHash: string, bucket: string): string {
  return createHash("sha256").update(`${sessionHash}:${bucket}`).digest("hex");
}

