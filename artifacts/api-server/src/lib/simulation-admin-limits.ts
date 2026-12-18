import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const COOLDOWN_MS = [15 * 60 * 1000, 60 * 60 * 1000, 24 * 60 * 60 * 1000] as const;

export type LimitDecision =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

function retryAfterSeconds(until: Date, now: Date): number {
  return Math.max(1, Math.ceil((until.getTime() - now.getTime()) / 1000));
}

function databaseDate(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === "string") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

export async function getLoginCooldown(sourceHash: string): Promise<LimitDecision> {
  const now = new Date();
  await db.execute(sql`
    DELETE FROM simulation_admin_login_failures
    WHERE updated_at < ${new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)}
  `);
  const rows = await db.execute(sql`
    SELECT cooldown_until
    FROM simulation_admin_login_failures
    WHERE source_hash = ${sourceHash}
  `);
  const cooldownUntil = databaseDate(rows.rows[0]?.cooldown_until);
  if (!cooldownUntil || cooldownUntil <= now) return { allowed: true };
  return { allowed: false, retryAfterSeconds: retryAfterSeconds(cooldownUntil, now) };
}

export async function recordFailedLogin(sourceHash: string): Promise<LimitDecision> {
  return db.transaction(async (tx) => {
    const now = new Date();
    await tx.execute(sql`
      DELETE FROM simulation_admin_login_failures
      WHERE updated_at < ${new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)}
    `);
    await tx.execute(sql`
      INSERT INTO simulation_admin_login_failures
        (source_hash, failure_count, window_started_at, cooldown_level, updated_at)
      VALUES (${sourceHash}, 0, ${now}, 0, ${now})
      ON CONFLICT (source_hash) DO NOTHING
    `);

    const rows = await tx.execute(sql`
      SELECT failure_count, window_started_at, cooldown_level, cooldown_until
      FROM simulation_admin_login_failures
      WHERE source_hash = ${sourceHash}
      FOR UPDATE
    `);
    const current = rows.rows[0];
    if (!current) throw new Error("Login limiter row missing after insert");

    const currentCooldown = databaseDate(current.cooldown_until);
    if (currentCooldown && currentCooldown > now) {
      return {
        allowed: false,
        retryAfterSeconds: retryAfterSeconds(currentCooldown, now),
      };
    }

    const windowStartedAt = databaseDate(current.window_started_at) ?? now;
    const cooldownExpired =
      currentCooldown !== null && currentCooldown <= now;
    const windowExpired = now.getTime() - windowStartedAt.getTime() >= LOGIN_WINDOW_MS;
    const resetWindow = cooldownExpired || windowExpired;
    const failureCount = resetWindow ? 1 : Number(current.failure_count) + 1;
    let cooldownLevel = Number(current.cooldown_level);
    let cooldownUntil: Date | null = null;
    let nextWindowStartedAt = resetWindow ? now : windowStartedAt;

    if (failureCount >= 5) {
      cooldownLevel = Math.min(cooldownLevel + 1, COOLDOWN_MS.length);
      cooldownUntil = new Date(now.getTime() + COOLDOWN_MS[cooldownLevel - 1]);
      nextWindowStartedAt = now;
    }

    await tx.execute(sql`
      UPDATE simulation_admin_login_failures
      SET failure_count = ${cooldownUntil ? 0 : failureCount},
          window_started_at = ${nextWindowStartedAt},
          cooldown_level = ${cooldownLevel},
          cooldown_until = ${cooldownUntil},
          updated_at = ${now}
      WHERE source_hash = ${sourceHash}
    `);

    if (cooldownUntil) {
      return {
        allowed: false,
        retryAfterSeconds: retryAfterSeconds(cooldownUntil, now),
      };
    }
    return { allowed: true };
  });
}

export async function clearLoginFailures(sourceHash: string): Promise<void> {
  await db.execute(sql`
    DELETE FROM simulation_admin_login_failures
    WHERE source_hash = ${sourceHash}
  `);
}

export async function consumeAdminLimit(
  bucketKey: string,
  limit: number,
  windowSeconds: number,
): Promise<LimitDecision> {
  const now = new Date();
  await db.execute(sql`
    DELETE FROM simulation_admin_rate_limits
    WHERE expires_at < ${now}
  `);

  const rows = await db.execute(sql`
    INSERT INTO simulation_admin_rate_limits
      (bucket_key, request_count, window_started_at, expires_at)
    VALUES (
      ${bucketKey},
      1,
      ${now},
      ${new Date(now.getTime() + windowSeconds * 2000)}
    )
    ON CONFLICT (bucket_key) DO UPDATE
    SET request_count = CASE
          WHEN simulation_admin_rate_limits.window_started_at
            <= NOW() - (${windowSeconds}::int * INTERVAL '1 second') THEN 1
          ELSE simulation_admin_rate_limits.request_count + 1
        END,
        window_started_at = CASE
          WHEN simulation_admin_rate_limits.window_started_at
            <= NOW() - (${windowSeconds}::int * INTERVAL '1 second') THEN ${now}
          ELSE simulation_admin_rate_limits.window_started_at
        END,
        expires_at = CASE
          WHEN simulation_admin_rate_limits.window_started_at
            <= NOW() - (${windowSeconds}::int * INTERVAL '1 second')
            THEN ${new Date(now.getTime() + windowSeconds * 2000)}
          ELSE simulation_admin_rate_limits.expires_at
        END
    RETURNING request_count, window_started_at
  `);

  const row = rows.rows[0];
  if (!row) throw new Error("Admin rate limit row missing after upsert");
  const requestCount = Number(row.request_count);
  if (requestCount <= limit) return { allowed: true };

  const startedAt = databaseDate(row.window_started_at) ?? now;
  return {
    allowed: false,
    retryAfterSeconds: retryAfterSeconds(
      new Date(startedAt.getTime() + windowSeconds * 1000),
      now,
    ),
  };
}

