import {
  index,
  integer,
  pgTable,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export const adminSessionsTable = pgTable(
  "simulation_admin_sessions",
  {
    tokenHash: varchar("token_hash", { length: 64 }).primaryKey(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("simulation_admin_sessions_expires_idx").on(table.expiresAt)],
);

export const adminLoginFailuresTable = pgTable(
  "simulation_admin_login_failures",
  {
    sourceHash: varchar("source_hash", { length: 64 }).primaryKey(),
    failureCount: integer("failure_count").notNull().default(0),
    windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull(),
    cooldownLevel: integer("cooldown_level").notNull().default(0),
    cooldownUntil: timestamp("cooldown_until", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("simulation_admin_login_updated_idx").on(table.updatedAt)],
);

export const adminRateLimitsTable = pgTable(
  "simulation_admin_rate_limits",
  {
    bucketKey: varchar("bucket_key", { length: 160 }).primaryKey(),
    requestCount: integer("request_count").notNull().default(0),
    windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("simulation_admin_rate_expiry_idx").on(table.expiresAt)],
);

// This table intentionally stores only one-way hashes of opaque identifiers.
export const adminSecurityTableNames = [
  "simulation_admin_sessions",
  "simulation_admin_login_failures",
  "simulation_admin_rate_limits",
] as const;
