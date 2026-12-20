import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import app from "../app";
import {
  SIMULATION_CSV_COLUMNS,
  db,
  formatSimulationScenariosCsv,
  getScenarioContentHash,
  scenarioContentSchema,
  seedSimulationScenarios,
  simulationScenariosTable,
  simulationSeedScenarios,
} from "@workspace/db";

let server: Server | undefined;
let origin = "";
const cleanupHashes = new Set<string>();
const deactivatedIds: string[] = [];

function listen(): Promise<void> {
  if (server) return Promise.resolve();
  server = createServer(app);
  server.listen(0, "127.0.0.1");
  return once(server, "listening").then(() => {
    const address = server?.address();
    if (!address || typeof address === "string") {
      throw new Error("Test server did not open a TCP port");
    }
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

function makeScenario(
  suffix: string,
  verdict: "safe" | "suspicious",
  active: boolean,
) {
  return {
    senderName: `Nadawca ${suffix}`,
    senderEmail: `test-${suffix}@example.invalid`,
    senderExplanation: `Wyjaśnienie werdyktu ${verdict} (${suffix}).`,
    recipient: "gracz@example.invalid",
    subject: `Temat symulacji ${suffix}`,
    body: `Treść testowej wiadomości ${suffix}.`,
    receivedAt: "Dzisiaj, 12:00",
    links: [
      {
        label: `Link ${suffix}`,
        url: `https://link-${suffix}.example.invalid/check`,
        httpsNote: `Notatka HTTPS ${suffix}`,
        isSuspicious: verdict === "suspicious",
        suspiciousDomainPart:
          verdict === "suspicious" ? `link-${suffix}.example.invalid` : undefined,
      },
    ],
    attachments: [
      {
        displayName: `Dokument-${suffix}.pdf`,
        realName:
          verdict === "suspicious" ? `dokument-${suffix}.pdf.exe` : `dokument-${suffix}.pdf`,
        size: "24 KB",
        explanation: `Opis załącznika ${suffix}`,
        isSuspicious: verdict === "suspicious",
      },
    ],
    verdict,
    clues: [{ title: `Sygnał ${suffix}`, explanation: `Szczegóły sygnału ${suffix}.` }],
    tips: [`Wskazówka ${suffix}`],
    category: "test",
    difficulty: "beginner" as const,
    active,
  };
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"' && cell.length === 0) {
      quoted = true;
      continue;
    }
    if (ch === ",") {
      row.push(cell);
      cell = "";
      continue;
    }
    if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell);
      cell = "";
      if (row.length > 1 || row[0] !== "") {
        rows.push(row);
      }
      row = [];
      continue;
    }
    cell += ch;
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

test("seedSimulationScenarios is idempotent and CSV export matches admin 15-column schema", async () => {
  const firstSeed = await seedSimulationScenarios();
  assert.equal(firstSeed.totalCount, simulationSeedScenarios.length);

  const secondSeed = await seedSimulationScenarios();
  assert.equal(secondSeed.insertedCount, 0);
  assert.equal(secondSeed.existingCount, simulationSeedScenarios.length);

  // Verify exported CSV file in workspace parses cleanly and matches schema
  const csvPath = path.resolve(
    process.cwd(),
    "../../exports/simulation-scenarios-production.csv",
  );
  const diskCsv = await readFile(csvPath, "utf8");
  const freshCsv = formatSimulationScenariosCsv(simulationSeedScenarios);
  assert.equal(diskCsv, freshCsv, "Workspace CSV export should match current seed dataset");

  const rows = parseCsv(diskCsv);
  assert.equal(rows.length, simulationSeedScenarios.length + 1);
  assert.deepEqual(rows[0], [...SIMULATION_CSV_COLUMNS]);

  for (let i = 1; i < rows.length; i += 1) {
    const cells = rows[i];
    assert.equal(cells.length, SIMULATION_CSV_COLUMNS.length, `Row ${i} must have 15 columns`);
    const record: Record<string, unknown> = {};
    SIMULATION_CSV_COLUMNS.forEach((col, colIdx) => {
      const raw = cells[colIdx];
      if (col === "links" || col === "attachments" || col === "clues" || col === "tips") {
        record[col] = JSON.parse(raw);
      } else if (col === "active") {
        record[col] = raw === "true";
      } else {
        record[col] = raw;
      }
    });
    const parsed = scenarioContentSchema.safeParse(record);
    assert.equal(parsed.success, true, `Row ${i} failed schema validation`);
  }
});

test("10-email session enforces 3/4/3 difficulty and 5/5 verdict balance with deterministic dev mode and randomized production mode", async () => {
  await listen();
  await seedSimulationScenarios();

  const previousNodeEnv = process.env.NODE_ENV;
  try {
    // 1. Development mode: deterministic, identical 10 scenarios in identical order
    process.env.NODE_ENV = "development";
    const devRes1 = await fetch(`${origin}/api/simulation/session`);
    const devRes2 = await fetch(`${origin}/api/simulation/session`, { headers: { "Accept-Language": "en" } });
    const polishRes = await fetch(`${origin}/api/simulation/session`, { headers: { "Accept-Language": "pl" } });
    assert.equal(devRes1.status, 200);
    assert.equal(devRes2.status, 200);
    assert.equal(polishRes.status, 200);
    assert.match(polishRes.headers.get("Vary") ?? "", /Accept-Language/i);

    const devData1 = (await devRes1.json()) as {
      status: string;
      scenarios: Array<{ id: string; difficulty: string }>;
    };
    const devData2 = (await devRes2.json()) as {
      status: string;
      scenarios: Array<{ id: string; difficulty: string }>;
    };

    const polishData = (await polishRes.json()) as typeof devData1;
    assert.equal(devData1.status, "ready");
    assert.deepEqual(devData1.scenarios, devData2.scenarios);
    assert.deepEqual(polishData.scenarios.map((s) => s.id), devData1.scenarios.map((s) => s.id));
    assert.notDeepEqual(polishData.scenarios, devData1.scenarios);
    assert.equal(devData1.scenarios.length, 10);
    assert.deepEqual(
      devData1.scenarios.map((s) => s.id),
      devData2.scenarios.map((s) => s.id),
      "Development mode must return the exact same 10 scenarios in the exact same order",
    );

    const devEvalRes = await fetch(`${origin}/api/simulation/evaluate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answers: devData1.scenarios.map((s) => ({ scenarioId: s.id, decision: "safe" })),
      }),
    });
    assert.equal(devEvalRes.status, 200);
    const devEval = (await devEvalRes.json()) as {
      items: Array<{ difficulty: string; verdict: string }>;
    };

    assert.equal(devEval.items.filter((i) => i.difficulty === "beginner").length, 3);
    assert.equal(devEval.items.filter((i) => i.difficulty === "intermediate").length, 4);
    assert.equal(devEval.items.filter((i) => i.difficulty === "advanced").length, 3);
    assert.equal(devEval.items.filter((i) => i.verdict === "safe").length, 5);
    assert.equal(devEval.items.filter((i) => i.verdict === "suspicious").length, 5);

    const polishEvalRes = await fetch(`${origin}/api/simulation/evaluate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept-Language": "pl" },
      body: JSON.stringify({ answers: devData1.scenarios.map((s) => ({ scenarioId: s.id, decision: "safe" })) }),
    });
    assert.equal(polishEvalRes.status, 200);
    const polishEval = (await polishEvalRes.json()) as typeof devEval;
    assert.deepEqual(polishEval.items.map((item) => item.verdict), devEval.items.map((item) => item.verdict));
    assert.notDeepEqual(polishEval.items, devEval.items);

    // 2. Production mode: randomized draws preserving exact 3/4/3 difficulty and 5/5 verdict balance
    process.env.NODE_ENV = "production";
    const prodRuns: string[][] = [];
    for (let run = 0; run < 5; run += 1) {
      const prodRes = await fetch(`${origin}/api/simulation/session`);
      assert.equal(prodRes.status, 200);
      const prodData = (await prodRes.json()) as {
        status: string;
        scenarios: Array<{ id: string; difficulty: string }>;
      };
      assert.equal(prodData.status, "ready");
      assert.equal(prodData.scenarios.length, 10);
      prodRuns.push(prodData.scenarios.map((s) => s.id));

      const evalRes = await fetch(`${origin}/api/simulation/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: prodData.scenarios.map((s) => ({ scenarioId: s.id, decision: "safe" })),
        }),
      });
      assert.equal(evalRes.status, 200);
      const evalData = (await evalRes.json()) as {
        items: Array<{ difficulty: string; verdict: string }>;
      };
      assert.equal(evalData.items.filter((i) => i.difficulty === "beginner").length, 3);
      assert.equal(evalData.items.filter((i) => i.difficulty === "intermediate").length, 4);
      assert.equal(evalData.items.filter((i) => i.difficulty === "advanced").length, 3);
      assert.equal(evalData.items.filter((i) => i.verdict === "safe").length, 5);
      assert.equal(evalData.items.filter((i) => i.verdict === "suspicious").length, 5);
    }

    const uniqueOrders = new Set(prodRuns.map((ids) => ids.join(",")));
    assert.ok(
      uniqueOrders.size > 1,
      "Production mode should randomize session draws across repeated requests",
    );
  } finally {
    if (previousNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousNodeEnv;
    }
  }
});

test("public simulation session draws active balanced scenarios without leaking answers and evaluates once per scenario", async () => {
  await listen();

  const tag = randomUUID().slice(0, 8);
  const inactiveScenario = makeScenario(`inactive-${tag}`, "suspicious", false);
  const extraSafe = makeScenario(`safe-${tag}`, "safe", true);
  const extraSuspicious = makeScenario(`susp-${tag}`, "suspicious", true);

  for (const sc of [inactiveScenario, extraSafe, extraSuspicious]) {
    const hash = getScenarioContentHash(sc);
    cleanupHashes.add(hash);
    await db.insert(simulationScenariosTable).values({ ...sc, contentHash: hash });
  }

  try {
    // 1. Invalid count rejected
    const badCount = await fetch(`${origin}/api/simulation/session?count=1`);
    assert.equal(badCount.status, 400);
    const badCount2 = await fetch(`${origin}/api/simulation/session?count=abc`);
    assert.equal(badCount2.status, 400);

    // 2. Public session returns balanced active set without admin auth
    const sessionRes = await fetch(`${origin}/api/simulation/session?count=10`);
    assert.equal(sessionRes.status, 200);
    assert.match(sessionRes.headers.get("cache-control") ?? "", /no-store/);
    const sessionData = (await sessionRes.json()) as {
      status: string;
      scenarios: Array<Record<string, unknown>>;
      availableSafe: number;
      availableSuspicious: number;
    };

    assert.equal(sessionData.status, "ready");
    assert.equal(sessionData.scenarios.length, 10);
    assert.ok(sessionData.availableSafe >= 1);
    assert.ok(sessionData.availableSuspicious >= 1);

    const ids = sessionData.scenarios.map((s) => String(s.id));
    assert.equal(new Set(ids).size, ids.length, "Scenarios must not repeat in a session");

    // Verify inactive scenario is never included and no verdict/explanation fields leak
    for (const s of sessionData.scenarios) {
      assert.notEqual(s.subject, inactiveScenario.subject);
      assert.equal("verdict" in s, false);
      assert.equal("clues" in s, false);
      assert.equal("tips" in s, false);
      assert.equal("senderExplanation" in s, false);
      for (const link of s.links as Array<Record<string, unknown>>) {
        assert.equal("isSuspicious" in link, false);
        assert.equal("suspiciousDomainPart" in link, false);
        assert.equal("httpsNote" in link, false);
      }
      for (const att of s.attachments as Array<Record<string, unknown>>) {
        assert.equal("isSuspicious" in att, false);
        assert.equal("explanation" in att, false);
      }
    }

    // 3. Evaluate session and verify both categories were included
    const answers = ids.map((scenarioId) => ({ scenarioId, decision: "safe" as const }));
    const evalRes = await fetch(`${origin}/api/simulation/evaluate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers }),
    });
    assert.equal(evalRes.status, 200);
    const evalData = (await evalRes.json()) as {
      total: number;
      correctCount: number;
      scorePercent: number;
      items: Array<{
        scenarioId: string;
        verdict: "safe" | "suspicious";
        playerDecision: "safe" | "suspicious";
        isCorrect: boolean;
        clues: Array<{ title: string; explanation: string }>;
        tips: string[];
        senderExplanation: string;
      }>;
    };

    assert.equal(evalData.total, 10);
    const safeReturned = evalData.items.filter((i) => i.verdict === "safe").length;
    const suspiciousReturned = evalData.items.filter((i) => i.verdict === "suspicious").length;
    assert.equal(safeReturned, 5, "10-question session must include 5 safe scenarios");
    assert.equal(suspiciousReturned, 5, "10-question session must include 5 suspicious scenarios");
    assert.equal(evalData.correctCount, safeReturned);
    assert.equal(evalData.scorePercent, Math.round((safeReturned / 10) * 100));
    for (const item of evalData.items) {
      assert.equal(item.isCorrect, item.verdict === item.playerDecision);
      assert.ok(Array.isArray(item.clues));
      assert.ok(Array.isArray(item.tips));
      assert.equal(typeof item.senderExplanation, "string");
    }

    // 4. Duplicate scenarioId in evaluate is rejected (each message scored once)
    const dupRes = await fetch(`${origin}/api/simulation/evaluate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answers: [
          { scenarioId: ids[0], decision: "safe" },
          { scenarioId: ids[0], decision: "suspicious" },
        ],
      }),
    });
    assert.equal(dupRes.status, 400);

    // 5. Unknown scenarioId returns 404
    const missingRes = await fetch(`${origin}/api/simulation/evaluate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answers: [{ scenarioId: randomUUID(), decision: "safe" }],
      }),
    });
    assert.equal(missingRes.status, 404);

    // 6. Insufficient scenarios when all active safe scenarios are temporarily deactivated
    const activeSafeRows = await db
      .select({ id: simulationScenariosTable.id })
      .from(simulationScenariosTable)
      .where(eq(simulationScenariosTable.verdict, "safe"));
    for (const row of activeSafeRows) {
      const [current] = await db
        .select({ active: simulationScenariosTable.active })
        .from(simulationScenariosTable)
        .where(eq(simulationScenariosTable.id, row.id));
      if (current?.active) {
        deactivatedIds.push(row.id);
      }
    }
    if (deactivatedIds.length > 0) {
      await db
        .update(simulationScenariosTable)
        .set({ active: false })
        .where(inArray(simulationScenariosTable.id, deactivatedIds));
    }

    const insufficientRes = await fetch(`${origin}/api/simulation/session`);
    assert.equal(insufficientRes.status, 200);
    const insufficientData = (await insufficientRes.json()) as {
      status: string;
      scenarios: unknown[];
      availableSafe: number;
      availableSuspicious: number;
    };
    assert.equal(insufficientData.status, "insufficient_scenarios");
    assert.equal(insufficientData.scenarios.length, 0);
    assert.equal(insufficientData.availableSafe, 0);
  } finally {
    if (deactivatedIds.length > 0) {
      await db
        .update(simulationScenariosTable)
        .set({ active: true })
        .where(inArray(simulationScenariosTable.id, deactivatedIds));
    }
    if (cleanupHashes.size > 0) {
      await db
        .delete(simulationScenariosTable)
        .where(inArray(simulationScenariosTable.contentHash, [...cleanupHashes]));
    }
  }
});

after(async () => {
  await closeServer();
  await db.$client.end();
});
