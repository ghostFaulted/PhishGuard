import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import app from "../app";
import {
  adminLoginFailuresTable,
  adminRateLimitsTable,
  adminSessionsTable,
  db,
  getScenarioContentHash,
  simulationScenariosTable,
} from "@workspace/db";
import {
  clearLoginFailures,
  getLoginCooldown,
  recordFailedLogin,
} from "../lib/simulation-admin-limits";
import {
  createAdminPasswordHash,
  hashAdminRateBucket,
  hashAdminSource,
  hashSessionToken,
} from "../lib/simulation-admin-security";

const PASSWORD = "długa-testowa-fraza-administratora-123";
const TEST_SESSION_SECRET = "local-test-session-secret-at-least-thirty-two-characters";
const savedPasswordHash = process.env.PHISHGUARD_ADMIN_PASSWORD_HASH;
const savedSessionSecret = process.env.SESSION_SECRET;
let server: Server | undefined;
let origin = "";
const cleanupTokenHashes = new Set<string>();
const cleanupScenarioHashes = new Set<string>();
const cleanupSourceHashes = new Set<string>();
const cleanupBucketKeys = new Set<string>();

function listen(): Promise<void> {
  server = createServer(app);
  server.listen(0, "127.0.0.1");
  return once(server, "listening").then(() => {
    const address = server?.address();
    if (!address || typeof address === "string") throw new Error("Test server did not open a TCP port");
    origin = `http://127.0.0.1:${address.port}`;
  });
}

async function closeServer(): Promise<void> {
  if (!server) return;
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => {
    server?.close((error) => (error ? reject(error) : resolve()));
  });
  server = undefined;
}

async function send(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string;
    origin?: string;
  } = {},
): Promise<Response> {
  const headers = new Headers();
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  if (options.cookie) headers.set("Cookie", options.cookie);
  if (options.origin !== "") headers.set("Origin", options.origin ?? origin);
  return fetch(`${origin}/api/admin${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

async function login(): Promise<string> {
  const response = await send("/login", {
    method: "POST",
    body: { password: PASSWORD },
  });
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie")?.split(";", 1)[0];
  if (!cookie?.startsWith("phishguard_admin=")) {
    throw new Error("Successful login did not issue an admin cookie");
  }
  const value = cookie.slice("phishguard_admin=".length);
  const sessionHash = hashSessionToken(value);
  cleanupTokenHashes.add(sessionHash);
  cleanupBucketKeys.add(hashAdminRateBucket(sessionHash, "imports"));
  cleanupBucketKeys.add(hashAdminRateBucket(sessionHash, "writes"));
  return cookie;
}

function scenario(suffix: string) {
  return {
    senderName: "Testowy nadawca",
    senderEmail: "nadawca@example.invalid",
    senderExplanation: "Wiadomość fikcyjna używana wyłącznie w teście.",
    recipient: "odbiorca@example.invalid",
    subject: `Test importu ${suffix}`,
    body: `Treść fikcyjnej wiadomości ${suffix}.`,
    receivedAt: "Teraz",
    links: [],
    attachments: [],
    verdict: "safe" as const,
    clues: [{ title: "Wskazówka", explanation: "Opis wskazówki." }],
    tips: ["Zweryfikuj nadawcę innym kanałem."],
    category: "test",
    difficulty: "beginner" as const,
    active: true,
  };
}

test("scenario admin security, throttling, CRUD, imports, and persistence", async () => {
  process.env.SESSION_SECRET = TEST_SESSION_SECRET;
  delete process.env.PHISHGUARD_ADMIN_PASSWORD_HASH;
  await listen();

  try {
    const unauthenticated = await send("/scenarios");
    assert.equal(unauthenticated.status, 503);

    const missingSecret = await send("/login", {
      method: "POST",
      body: { password: PASSWORD },
    });
    assert.equal(missingSecret.status, 503);

    process.env.PHISHGUARD_ADMIN_PASSWORD_HASH = await createAdminPasswordHash(PASSWORD);
    assert.equal((await send("/scenarios")).status, 401);
    const firstCookie = await login();
    assert.equal((await send("/session", { cookie: firstCookie })).status, 200);
    assert.deepEqual(await (await send("/session", { cookie: firstCookie })).json(), { authenticated: true });
    const validPasswordHash = process.env.PHISHGUARD_ADMIN_PASSWORD_HASH;
    delete process.env.PHISHGUARD_ADMIN_PASSWORD_HASH;
    assert.equal((await send("/scenarios", { cookie: firstCookie })).status, 503);
    assert.equal((await send("/session", { cookie: firstCookie })).status, 503);
    process.env.PHISHGUARD_ADMIN_PASSWORD_HASH = validPasswordHash;

    const testSourceA = hashAdminSource(`source-a-${randomUUID()}`, TEST_SESSION_SECRET);
    const testSourceB = hashAdminSource(`source-b-${randomUUID()}`, TEST_SESSION_SECRET);
    cleanupSourceHashes.add(testSourceA);
    cleanupSourceHashes.add(testSourceB);
    let loginDecision = { allowed: true } as Awaited<ReturnType<typeof recordFailedLogin>>;
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      loginDecision = await recordFailedLogin(testSourceA);
      assert.equal(loginDecision.allowed, attempt < 5);
    }
    assert.equal(loginDecision.allowed, false);
    if (!loginDecision.allowed) assert.equal(loginDecision.retryAfterSeconds, 15 * 60);
    assert.deepEqual(await getLoginCooldown(testSourceB), { allowed: true });

    const [beforeBlockedRetry] = await db
      .select({ cooldownUntil: adminLoginFailuresTable.cooldownUntil })
      .from(adminLoginFailuresTable)
      .where(eq(adminLoginFailuresTable.sourceHash, testSourceA));
    const blockedRetry = await getLoginCooldown(testSourceA);
    assert.equal(blockedRetry.allowed, false);
    const [afterBlockedRetry] = await db
      .select({ cooldownUntil: adminLoginFailuresTable.cooldownUntil })
      .from(adminLoginFailuresTable)
      .where(eq(adminLoginFailuresTable.sourceHash, testSourceA));
    assert.equal(afterBlockedRetry.cooldownUntil?.getTime(), beforeBlockedRetry.cooldownUntil?.getTime());

    await db
      .update(adminLoginFailuresTable)
      .set({
        cooldownUntil: new Date(Date.now() - 1000),
        windowStartedAt: new Date(Date.now() - 16 * 60 * 1000),
      })
      .where(eq(adminLoginFailuresTable.sourceHash, testSourceA));
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      loginDecision = await recordFailedLogin(testSourceA);
    }
    assert.equal(loginDecision.allowed, false);
    if (!loginDecision.allowed) assert.equal(loginDecision.retryAfterSeconds, 60 * 60);

    await db
      .update(adminLoginFailuresTable)
      .set({
        cooldownUntil: new Date(Date.now() - 1000),
        windowStartedAt: new Date(Date.now() - 16 * 60 * 1000),
      })
      .where(eq(adminLoginFailuresTable.sourceHash, testSourceA));
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      loginDecision = await recordFailedLogin(testSourceA);
    }
    assert.equal(loginDecision.allowed, false);
    if (!loginDecision.allowed) assert.equal(loginDecision.retryAfterSeconds, 24 * 60 * 60);
    await clearLoginFailures(testSourceA);
    assert.deepEqual(await getLoginCooldown(testSourceA), { allowed: true });

    const expiredToken = firstCookie.split("=", 2)[1];
    await db
      .update(adminSessionsTable)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(adminSessionsTable.tokenHash, hashSessionToken(expiredToken)));
    assert.deepEqual(await (await send("/session", { cookie: firstCookie })).json(), { authenticated: false });

    const secondCookie = await login();
    const csrfRejected = await send("/scenarios", {
      method: "POST",
      cookie: secondCookie,
      origin: "https://attacker.example.invalid",
      body: scenario(randomUUID()),
    });
    assert.equal(csrfRejected.status, 403);

    const importPayload = scenario(randomUUID());
    cleanupScenarioHashes.add(getScenarioContentHash(importPayload));

    const oversized = await fetch(`${origin}/api/admin/import/preview`, {
      method: "POST",
      headers: {
        Origin: origin,
        Cookie: secondCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        scenarios: [],
        padding: "x".repeat(5 * 1024 * 1024),
      }),
    });
    const oversizedMessage = await oversized.text();
    assert.equal(oversized.status, 413, oversizedMessage);

    const malformedPreview = await send("/import/preview", {
      method: "POST",
      cookie: secondCookie,
      body: {
        scenarios: [
          importPayload,
          importPayload,
          { ...scenario(randomUUID()), body: undefined },
        ],
      },
    });
    assert.equal(malformedPreview.status, 200);
    const malformedResult = (await malformedPreview.json()) as {
      duplicateCount: number;
      errors: Array<{ row: number }>;
    };
    assert.equal(malformedResult.duplicateCount, 1);
    assert.ok(malformedResult.errors.some((error: { row: number }) => error.row === 2));
    assert.ok(malformedResult.errors.some((error: { row: number }) => error.row === 3));

    const validationCookie = await login();
    const extraImportField = await send("/import/preview", {
      method: "POST",
      cookie: validationCookie,
      body: { scenarios: [importPayload], unexpected: true },
    });
    assert.equal(extraImportField.status, 200);
    const extraImportResult = (await extraImportField.json()) as { errors: Array<{ field: string }> };
    assert.ok(extraImportResult.errors.some((error) => error.field === "unexpected"));

    const validPreview = await send("/import/preview", {
      method: "POST",
      cookie: secondCookie,
      body: { scenarios: [importPayload] },
    });
    assert.equal(validPreview.status, 200);
    assert.deepEqual(await validPreview.json(), {
      validCount: 1,
      duplicateCount: 0,
      errors: [],
    });
    const blockedImport = await send("/import", {
      method: "POST",
      cookie: secondCookie,
      body: { scenarios: [importPayload] },
    });
    assert.equal(blockedImport.status, 429);
    assert.ok(Number(blockedImport.headers.get("retry-after")) > 0);

    const thirdCookie = await login();
    const oversizedBatch = Array.from({ length: 501 }, (_, index) => scenario(`limit-${index}`));
    const tooManyPreview = await send("/import/preview", {
      method: "POST",
      cookie: thirdCookie,
      body: { scenarios: oversizedBatch },
    });
    assert.equal(tooManyPreview.status, 200);
    const tooManyResult = (await tooManyPreview.json()) as {
      validCount: number;
      errors: Array<{ row: number }>;
    };
    assert.equal(tooManyResult.validCount, 0);
    assert.ok(tooManyResult.errors.some((error: { row: number }) => error.row === 501));

    const successfulPreview = await send("/import/preview", {
      method: "POST",
      cookie: thirdCookie,
      body: { scenarios: [importPayload] },
    });
    assert.equal(successfulPreview.status, 200);
    assert.deepEqual(await successfulPreview.json(), {
      validCount: 1,
      duplicateCount: 0,
      errors: [],
    });

    const imported = await send("/import", {
      method: "POST",
      cookie: thirdCookie,
      body: { scenarios: [importPayload] },
    });
    assert.equal(imported.status, 201);
    assert.deepEqual(await imported.json(), { insertedCount: 1 });

    const duplicatePreview = await send("/import/preview", {
      method: "POST",
      cookie: thirdCookie,
      body: { scenarios: [importPayload] },
    });
    assert.equal(duplicatePreview.status, 429);
    assert.ok(Number(duplicatePreview.headers.get("retry-after")) > 0);

    const crudScenario = scenario(randomUUID());
    cleanupScenarioHashes.add(getScenarioContentHash(crudScenario));
    const created = await send("/scenarios", {
      method: "POST",
      cookie: thirdCookie,
      body: crudScenario,
    });
    assert.equal(created.status, 201);
    const createdRecord = (await created.json()) as { id: string };
    const edited = await send(`/scenarios/${createdRecord.id}`, {
      method: "PATCH",
      cookie: thirdCookie,
      body: { active: false, subject: `${crudScenario.subject} — zmieniono` },
    });
    cleanupScenarioHashes.add(
      getScenarioContentHash({
        ...crudScenario,
        subject: `${crudScenario.subject} — zmieniono`,
      }),
    );
    assert.equal(edited.status, 200);
    assert.equal(((await edited.json()) as { active: boolean }).active, false);

    const fourthCookie = await login();
    const fullBatch = Array.from({ length: 500 }, (_, index) => scenario(`exact-limit-${index}`));
    for (const item of fullBatch) cleanupScenarioHashes.add(getScenarioContentHash(item));
    const fullPreview = await send("/import/preview", {
      method: "POST",
      cookie: fourthCookie,
      body: { scenarios: fullBatch },
    });
    assert.equal(fullPreview.status, 200);
    assert.deepEqual(await fullPreview.json(), {
      validCount: 500,
      duplicateCount: 0,
      errors: [],
    });
    const fullImport = await send("/import", {
      method: "POST",
      cookie: fourthCookie,
      body: { scenarios: fullBatch },
    });
    assert.equal(fullImport.status, 201);
    assert.deepEqual(await fullImport.json(), { insertedCount: 500 });

    await closeServer();
    await listen();
    const persisted = await send(`/scenarios?q=${encodeURIComponent(importPayload.subject)}`, {
      cookie: fourthCookie,
    });
    assert.equal(persisted.status, 200);
    assert.equal(
      ((await persisted.json()) as { items: unknown[] }).items.length,
      1,
    );
    const importLimitAfterRestart = await send("/import/preview", {
      method: "POST",
      cookie: fourthCookie,
      body: { scenarios: [importPayload] },
    });
    assert.equal(importLimitAfterRestart.status, 200);
    const blockedImportAfterRestart = await send("/import/preview", {
      method: "POST",
      cookie: fourthCookie,
      body: { scenarios: [importPayload] },
    });
    assert.equal(blockedImportAfterRestart.status, 429);

    const deleted = await send(`/scenarios/${createdRecord.id}`, {
      method: "DELETE",
      cookie: fourthCookie,
    });
    assert.equal(deleted.status, 204);

    const loggedOut = await send("/logout", {
      method: "POST",
      cookie: fourthCookie,
    });
    assert.equal(loggedOut.status, 204);
    assert.deepEqual(await (await send("/session", { cookie: fourthCookie })).json(), { authenticated: false });

    const fifthCookie = await login();
    for (let write = 0; write < 60; write += 1) {
      const response = await send("/scenarios/not-a-uuid", {
        method: "DELETE",
        cookie: fifthCookie,
      });
      assert.equal(response.status, 400);
    }
    const blockedWrite = await send("/scenarios/not-a-uuid", {
      method: "DELETE",
      cookie: fifthCookie,
    });
    assert.equal(blockedWrite.status, 429);
    assert.ok(Number(blockedWrite.headers.get("retry-after")) > 0);
  } finally {
    await closeServer();
    if (cleanupScenarioHashes.size) {
      await db
        .delete(simulationScenariosTable)
        .where(inArray(simulationScenariosTable.contentHash, [...cleanupScenarioHashes]));
    }
    for (const hash of cleanupTokenHashes) {
      await db
        .delete(adminSessionsTable)
        .where(eq(adminSessionsTable.tokenHash, hash));
    }
    for (const hash of cleanupSourceHashes) {
      await db
        .delete(adminLoginFailuresTable)
        .where(eq(adminLoginFailuresTable.sourceHash, hash));
    }
    if (cleanupBucketKeys.size) {
      await db
        .delete(adminRateLimitsTable)
        .where(inArray(adminRateLimitsTable.bucketKey, [...cleanupBucketKeys]));
    }
    if (savedPasswordHash === undefined) delete process.env.PHISHGUARD_ADMIN_PASSWORD_HASH;
    else process.env.PHISHGUARD_ADMIN_PASSWORD_HASH = savedPasswordHash;
    if (savedSessionSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = savedSessionSecret;
  }
});

after(async () => {
  await db.$client.end();
});
