import cookieParser from "cookie-parser";
import { and, desc, eq, gt, ilike, inArray, lt, or } from "drizzle-orm";
import express, { Router, type IRouter, type Request, type Response } from "express";
import {
  CreateSimulationScenarioBody,
  CreateSimulationScenarioResponse,
  DeleteSimulationScenarioParams,
  GetSimulationAdminSessionResponse,
  ImportSimulationScenariosBody,
  ImportSimulationScenariosResponse,
  ListSimulationScenariosQueryParams,
  ListSimulationScenariosResponse,
  LoginSimulationAdminBody,
  LoginSimulationAdminResponse,
  PreviewSimulationScenarioImportBody,
  PreviewSimulationScenarioImportResponse,
  UpdateSimulationScenarioBody,
  UpdateSimulationScenarioParams,
  UpdateSimulationScenarioResponse,
} from "@workspace/api-zod";
import type { AdminScenarioInput } from "@workspace/api-zod";
import {
  adminSessionsTable,
  db,
  getScenarioContentHash,
  simulationScenariosTable,
} from "@workspace/db";
import {
  clearLoginFailures,
  consumeAdminLimit,
  getLoginCooldown,
  recordFailedLogin,
} from "../lib/simulation-admin-limits";
import {
  createAdminSessionToken,
  hashAdminRateBucket,
  hashAdminSource,
  hashSessionToken,
  parseAdminPasswordHash,
  verifyAdminPassword,
} from "../lib/simulation-admin-security";

const SESSION_COOKIE = "phishguard_admin";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const sessionCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "strict" as const,
  path: "/api/admin",
};

const router: IRouter = Router();
const importJsonParser = express.json({ limit: "5mb", strict: true });
const adminJsonParser = express.json({ limit: "64kb", strict: true });
router.use(cookieParser());

function disableCaching(res: Response): void {
  res.set("Cache-Control", "no-store, max-age=0").set("Pragma", "no-cache");
}

function reject(res: Response, status: number, error: string): void {
  disableCaching(res);
  res.status(status).json({ error });
}

function rejectRateLimited(res: Response, retryAfterSeconds: number): void {
  res.set("Retry-After", String(retryAfterSeconds));
  reject(res, 429, "rate_limited");
}

function originMatchesRequest(req: Request): boolean {
  const origin = req.get("origin");
  const host = req.get("host");
  if (!origin || !host) return false;

  try {
    const parsedOrigin = new URL(origin);
    const protocolAllowed =
      process.env.NODE_ENV === "production"
        ? parsedOrigin.protocol === "https:"
        : parsedOrigin.protocol === "https:" || parsedOrigin.protocol === "http:";
    return protocolAllowed && parsedOrigin.host === host;
  } catch {
    return false;
  }
}

function requireSameOrigin(req: Request, res: Response, next: express.NextFunction): void {
  if (!originMatchesRequest(req)) {
    reject(res, 403, "origin_not_allowed");
    return;
  }
  next();
}

function getSecurityMaterial(): { passwordHash: NonNullable<ReturnType<typeof parseAdminPasswordHash>>; sessionSecret: string } | null {
  const passwordHash = parseAdminPasswordHash(process.env.PHISHGUARD_ADMIN_PASSWORD_HASH);
  const sessionSecret = process.env.SESSION_SECRET;
  if (!passwordHash || !sessionSecret || sessionSecret.length < 32) return null;
  return { passwordHash, sessionSecret };
}

async function requireAdmin(req: Request, res: Response, next: express.NextFunction): Promise<void> {
  disableCaching(res);
  if (!getSecurityMaterial()) {
    reject(res, 503, "admin_auth_unavailable");
    return;
  }
  const token = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== "string" || token.length < 40 || token.length > 100) {
    reject(res, 401, "authentication_required");
    return;
  }

  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const [session] = await db
    .select({ tokenHash: adminSessionsTable.tokenHash })
    .from(adminSessionsTable)
    .where(
      and(
        eq(adminSessionsTable.tokenHash, tokenHash),
        gt(adminSessionsTable.expiresAt, now),
      ),
    )
    .limit(1);

  if (!session) {
    reject(res, 401, "authentication_required");
    return;
  }

  res.locals.adminSessionHash = tokenHash;
  next();
}

async function useSessionWriteLimit(_req: Request, res: Response, next: express.NextFunction): Promise<void> {
  const sessionHash = res.locals.adminSessionHash;
  if (typeof sessionHash !== "string") {
    reject(res, 401, "authentication_required");
    return;
  }
  const decision = await consumeAdminLimit(
    hashAdminRateBucket(sessionHash, "writes"),
    60,
    60,
  );
  if (!decision.allowed) {
    rejectRateLimited(res, decision.retryAfterSeconds);
    return;
  }
  next();
}

async function useImportLimit(_req: Request, res: Response, next: express.NextFunction): Promise<void> {
  const sessionHash = res.locals.adminSessionHash;
  if (typeof sessionHash !== "string") {
    reject(res, 401, "authentication_required");
    return;
  }
  const decision = await consumeAdminLimit(
    hashAdminRateBucket(sessionHash, "imports"),
    3,
    60,
  );
  if (!decision.allowed) {
    rejectRateLimited(res, decision.retryAfterSeconds);
    return;
  }
  next();
}

function scenarioRecordToResponse(record: typeof simulationScenariosTable.$inferSelect) {
  return {
    id: record.id,
    senderName: record.senderName,
    senderEmail: record.senderEmail,
    senderExplanation: record.senderExplanation,
    recipient: record.recipient,
    subject: record.subject,
    body: record.body,
    receivedAt: record.receivedAt,
    links: record.links,
    attachments: record.attachments,
    verdict: record.verdict,
    clues: record.clues,
    tips: record.tips,
    category: record.category,
    difficulty: record.difficulty,
    active: record.active,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

type ImportIssue = { row: number; field: string; message: string };
type ImportInspection = {
  scenarios: AdminScenarioInput[];
  errors: ImportIssue[];
  duplicateCount: number;
  validCount: number;
};

async function inspectImportRows(body: unknown): Promise<ImportInspection> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return {
      scenarios: [],
      errors: [{ row: 1, field: "request", message: "Oczekiwano obiektu z polem scenarios." }],
      duplicateCount: 0,
      validCount: 0,
    };
  }
  const extraField = Object.keys(body).find((key) => key !== "scenarios");
  if (extraField) {
    return {
      scenarios: [],
      errors: [{ row: 1, field: extraField, message: "Nieznane pole na poziomie importu." }],
      duplicateCount: 0,
      validCount: 0,
    };
  }
  const scenariosValue =
    "scenarios" in body
      ? (body as { scenarios?: unknown }).scenarios
      : undefined;
  if (!Array.isArray(scenariosValue)) {
    return {
      scenarios: [],
      errors: [{ row: 1, field: "scenarios", message: "Oczekiwano tablicy scenariuszy." }],
      duplicateCount: 0,
      validCount: 0,
    };
  }
  if (scenariosValue.length === 0) {
    return {
      scenarios: [],
      errors: [{ row: 1, field: "scenarios", message: "Dodaj co najmniej jeden scenariusz." }],
      duplicateCount: 0,
      validCount: 0,
    };
  }
  if (scenariosValue.length > 500) {
    return {
      scenarios: [],
      errors: [{ row: 501, field: "scenarios", message: "Maksymalna wielkość partii to 500 scenariuszy." }],
      duplicateCount: 0,
      validCount: 0,
    };
  }

  const parsedRows: Array<{ row: number; scenario: AdminScenarioInput; hash: string }> = [];
  const errors: ImportIssue[] = [];

  scenariosValue.forEach((value, index) => {
    const parsed = CreateSimulationScenarioBody.safeParse(value);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push({
          row: index + 1,
          field: issue.path.map(String).join(".") || "scenario",
          message: issue.message,
        });
      }
      return;
    }
    parsedRows.push({
      row: index + 1,
      scenario: parsed.data,
      hash: getScenarioContentHash(parsed.data),
    });
  });

  const seen = new Set<string>();
  const duplicateRows = new Set<number>();
  for (const item of parsedRows) {
    if (seen.has(item.hash)) duplicateRows.add(item.row);
    seen.add(item.hash);
  }

  const hashes = [...seen];
  const existing =
    hashes.length > 0
      ? await db
          .select({ contentHash: simulationScenariosTable.contentHash })
          .from(simulationScenariosTable)
          .where(inArray(simulationScenariosTable.contentHash, hashes))
      : [];
  const existingHashes = new Set(existing.map((row) => row.contentHash));

  for (const item of parsedRows) {
    if (existingHashes.has(item.hash)) duplicateRows.add(item.row);
  }

  for (const row of duplicateRows) {
    errors.push({
      row,
      field: "scenario",
      message: "Ten scenariusz powtarza się w pliku lub bibliotece.",
    });
  }

  const validScenarios = parsedRows
    .filter((item) => !duplicateRows.has(item.row))
    .map((item) => item.scenario);
  return {
    scenarios: validScenarios,
    errors: errors.sort((a, b) => a.row - b.row || a.field.localeCompare(b.field)),
    duplicateCount: duplicateRows.size,
    validCount: validScenarios.length,
  };
}

function sendImportPreview(res: Response, inspection: ImportInspection): void {
  res.json(
    PreviewSimulationScenarioImportResponse.parse({
      validCount: inspection.validCount,
      duplicateCount: inspection.duplicateCount,
      errors: inspection.errors,
    }),
  );
}

function pgUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

router.post("/login", requireSameOrigin, adminJsonParser, async (req, res): Promise<void> => {
  disableCaching(res);
  const input = LoginSimulationAdminBody.safeParse(req.body);
  if (!input.success) {
    reject(res, 400, "invalid_request");
    return;
  }

  const security = getSecurityMaterial();
  if (!security) {
    reject(res, 503, "admin_auth_unavailable");
    return;
  }

  const source = req.ip ?? req.socket.remoteAddress;
  if (!source) {
    reject(res, 503, "admin_auth_unavailable");
    return;
  }
  const sourceHash = hashAdminSource(source, security.sessionSecret);
  const cooldown = await getLoginCooldown(sourceHash);
  if (!cooldown.allowed) {
    rejectRateLimited(res, cooldown.retryAfterSeconds);
    return;
  }

  const validPassword = await verifyAdminPassword(input.data.password, security.passwordHash);
  if (!validPassword) {
    const failedLogin = await recordFailedLogin(sourceHash);
    if (!failedLogin.allowed) {
      rejectRateLimited(res, failedLogin.retryAfterSeconds);
      return;
    }
    reject(res, 401, "invalid_credentials");
    return;
  }

  await clearLoginFailures(sourceHash);
  const token = createAdminSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.delete(adminSessionsTable).where(lt(adminSessionsTable.expiresAt, new Date()));
  await db.insert(adminSessionsTable).values({
    tokenHash: hashSessionToken(token),
    expiresAt,
  });
  res.cookie(SESSION_COOKIE, token, {
    ...sessionCookieOptions,
    expires: expiresAt,
  });
  res.json(LoginSimulationAdminResponse.parse({ authenticated: true }));
});

router.get("/session", async (req, res): Promise<void> => {
  disableCaching(res);
  if (!getSecurityMaterial()) {
    reject(res, 503, "admin_auth_unavailable");
    return;
  }
  const token = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== "string" || token.length < 40 || token.length > 100) {
    res.json(GetSimulationAdminSessionResponse.parse({ authenticated: false }));
    return;
  }
  const [session] = await db
    .select({ tokenHash: adminSessionsTable.tokenHash })
    .from(adminSessionsTable)
    .where(
      and(
        eq(adminSessionsTable.tokenHash, hashSessionToken(token)),
        gt(adminSessionsTable.expiresAt, new Date()),
      ),
    )
    .limit(1);
  res.json(GetSimulationAdminSessionResponse.parse({ authenticated: Boolean(session) }));
});

router.post("/logout", requireAdmin, requireSameOrigin, async (req, res): Promise<void> => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (typeof token === "string") {
    await db
      .delete(adminSessionsTable)
      .where(eq(adminSessionsTable.tokenHash, hashSessionToken(token)));
  }
  res.clearCookie(SESSION_COOKIE, sessionCookieOptions);
  disableCaching(res);
  res.status(204).end();
});

router.get("/scenarios", requireAdmin, async (req, res): Promise<void> => {
  const query = ListSimulationScenariosQueryParams.safeParse(req.query);
  const activeParam = req.query.active;
  if (
    !query.success ||
    (activeParam !== undefined &&
      activeParam !== "true" &&
      activeParam !== "false")
  ) {
    reject(res, 400, "invalid_request");
    return;
  }

  const conditions = [];
  if (query.data.q?.trim()) {
    const term = `%${query.data.q.trim()}%`;
    conditions.push(
      or(
        ilike(simulationScenariosTable.senderName, term),
        ilike(simulationScenariosTable.senderEmail, term),
        ilike(simulationScenariosTable.subject, term),
        ilike(simulationScenariosTable.body, term),
        ilike(simulationScenariosTable.category, term),
      ),
    );
  }
  if (activeParam === "true" || activeParam === "false") {
    conditions.push(eq(simulationScenariosTable.active, activeParam === "true"));
  }

  const rows = await db
    .select()
    .from(simulationScenariosTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(simulationScenariosTable.updatedAt))
    .limit(2000);
  res.json(
    ListSimulationScenariosResponse.parse({
      items: rows.map(scenarioRecordToResponse),
      total: rows.length,
    }),
  );
});

router.post(
  "/scenarios",
  requireAdmin,
  requireSameOrigin,
  useSessionWriteLimit,
  adminJsonParser,
  async (req, res): Promise<void> => {
    const input = CreateSimulationScenarioBody.safeParse(req.body);
    if (!input.success) {
      reject(res, 400, "invalid_request");
      return;
    }

    const contentHash = getScenarioContentHash(input.data);
    try {
      const [created] = await db
        .insert(simulationScenariosTable)
        .values({ ...input.data, contentHash })
        .onConflictDoNothing({ target: simulationScenariosTable.contentHash })
        .returning();
      if (!created) {
        reject(res, 409, "duplicate_scenario");
        return;
      }
      res.status(201).json(CreateSimulationScenarioResponse.parse(scenarioRecordToResponse(created)));
    } catch (error) {
      if (pgUniqueViolation(error)) {
        reject(res, 409, "duplicate_scenario");
        return;
      }
      throw error;
    }
  },
);

router.patch(
  "/scenarios/:id",
  requireAdmin,
  requireSameOrigin,
  useSessionWriteLimit,
  adminJsonParser,
  async (req, res): Promise<void> => {
    const path = UpdateSimulationScenarioParams.safeParse(req.params);
    const input = UpdateSimulationScenarioBody.safeParse(req.body);
    if (!path.success || !input.success || Object.keys(input.data).length === 0) {
      reject(res, 400, "invalid_request");
      return;
    }

    const [existing] = await db
      .select()
      .from(simulationScenariosTable)
      .where(eq(simulationScenariosTable.id, path.data.id))
      .limit(1);
    if (!existing) {
      reject(res, 404, "scenario_not_found");
      return;
    }
    const merged = { ...existing, ...input.data };
    const contentHash = getScenarioContentHash(merged);
    try {
      const [updated] = await db
        .update(simulationScenariosTable)
        .set({ ...input.data, contentHash, updatedAt: new Date() })
        .where(eq(simulationScenariosTable.id, path.data.id))
        .returning();
      if (!updated) {
        reject(res, 404, "scenario_not_found");
        return;
      }
      res.json(UpdateSimulationScenarioResponse.parse(scenarioRecordToResponse(updated)));
    } catch (error) {
      if (pgUniqueViolation(error)) {
        reject(res, 409, "duplicate_scenario");
        return;
      }
      throw error;
    }
  },
);

router.delete(
  "/scenarios/:id",
  requireAdmin,
  requireSameOrigin,
  useSessionWriteLimit,
  async (req, res): Promise<void> => {
    const path = DeleteSimulationScenarioParams.safeParse(req.params);
    if (!path.success) {
      reject(res, 400, "invalid_request");
      return;
    }
    const deleted = await db
      .delete(simulationScenariosTable)
      .where(eq(simulationScenariosTable.id, path.data.id))
      .returning({ id: simulationScenariosTable.id });
    if (!deleted.length) {
      reject(res, 404, "scenario_not_found");
      return;
    }
    res.status(204).end();
  },
);

router.post(
  "/import/preview",
  requireAdmin,
  requireSameOrigin,
  useImportLimit,
  importJsonParser,
  async (req, res): Promise<void> => {
    const input = PreviewSimulationScenarioImportBody.safeParse(req.body);
    if (!input.success && !(typeof req.body === "object" && req.body !== null && "scenarios" in req.body)) {
      reject(res, 400, "invalid_request");
      return;
    }
    sendImportPreview(res, await inspectImportRows(req.body));
  },
);

router.post(
  "/import",
  requireAdmin,
  requireSameOrigin,
  useImportLimit,
  importJsonParser,
  async (req, res): Promise<void> => {
    const input = ImportSimulationScenariosBody.safeParse(req.body);
    if (!input.success && !(typeof req.body === "object" && req.body !== null && "scenarios" in req.body)) {
      reject(res, 400, "invalid_request");
      return;
    }
    const inspection = await inspectImportRows(req.body);
    if (inspection.errors.length || inspection.scenarios.length === 0) {
      res.status(400).json({
        error: "invalid_import",
        validCount: inspection.validCount,
        duplicateCount: inspection.duplicateCount,
        errors: inspection.errors,
      });
      return;
    }

    try {
      const inserted = await db.transaction(async (tx) => {
        const rows = await tx
          .insert(simulationScenariosTable)
          .values(
            inspection.scenarios.map((scenario) => ({
              ...scenario,
              contentHash: getScenarioContentHash(scenario),
            })),
          )
          .onConflictDoNothing({ target: simulationScenariosTable.contentHash })
          .returning({ id: simulationScenariosTable.id });
        if (rows.length !== inspection.scenarios.length) {
          throw new Error("Scenario batch changed after validation");
        }
        return rows.length;
      });
      res.status(201).json(ImportSimulationScenariosResponse.parse({ insertedCount: inserted }));
    } catch (error) {
      if (pgUniqueViolation(error) || (error instanceof Error && error.message === "Scenario batch changed after validation")) {
        reject(res, 409, "duplicate_scenario");
        return;
      }
      throw error;
    }
  },
);

export default router;
