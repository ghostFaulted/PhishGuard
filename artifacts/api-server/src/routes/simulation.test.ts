import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import app from "../app";
import { db, getScenarioContentHash, simulationScenariosTable } from "@workspace/db";

let server: Server | undefined;
let origin = "";
const cleanupHashes = new Set<string>();
const deactivatedIds: string[] = [];

function listen(): Promise<void> {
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
        suspiciousDomainPart: verdict === "suspicious" ? `link-${suffix}.example.invalid` : undefined,
      },
    ],
    attachments: [
      {
        displayName: `Dokument-${suffix}.pdf`,
        realName: verdict === "suspicious" ? `dokument-${suffix}.pdf.exe` : `dokument-${suffix}.pdf`,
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

    // 2. Public session returns randomized active set without admin auth
    const sessionRes = await fetch(`${origin}/api/simulation/session?count=6`);
    assert.equal(sessionRes.status, 200);
    assert.match(sessionRes.headers.get("cache-control") ?? "", /no-store/);
    const sessionData = (await sessionRes.json()) as {
      status: string;
      scenarios: Array<Record<string, unknown>>;
      availableSafe: number;
      availableSuspicious: number;
    };

    assert.equal(sessionData.status, "ready");
    assert.equal(sessionData.scenarios.length, 6);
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

    assert.equal(evalData.total, 6);
    const safeReturned = evalData.items.filter((i) => i.verdict === "safe").length;
    const suspiciousReturned = evalData.items.filter((i) => i.verdict === "suspicious").length;
    assert.ok(safeReturned >= 1, "Session must include at least one safe scenario");
    assert.ok(suspiciousReturned >= 1, "Session must include at least one suspicious scenario");
    assert.equal(evalData.correctCount, safeReturned);
    assert.equal(evalData.scorePercent, Math.round((safeReturned / 6) * 100));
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
    await closeServer();
  }
});

after(async () => {
  await db.$client.end();
});
