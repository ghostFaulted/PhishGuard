import { randomInt } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { Router, type IRouter, type Response } from "express";
import {
  EvaluateSimulationSessionBody,
  EvaluateSimulationSessionResponse,
  GetSimulationSessionResponse,
} from "@workspace/api-zod";
import { db, simulationScenariosTable, type SimulationScenario } from "@workspace/db";

const DEFAULT_SESSION_COUNT = 6;
const MIN_SESSION_COUNT = 2;
const MAX_SESSION_COUNT = 12;

const router: IRouter = Router();

function disableCaching(res: Response): void {
  res.set("Cache-Control", "no-store, max-age=0").set("Pragma", "no-cache");
}

function shuffleInPlace<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

function parseSessionCount(raw: unknown): number | null {
  if (raw === undefined) return DEFAULT_SESSION_COUNT;
  if (typeof raw !== "string" || !/^\d+$/.test(raw.trim())) return null;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isInteger(parsed) || parsed < MIN_SESSION_COUNT || parsed > MAX_SESSION_COUNT) {
    return null;
  }
  return parsed;
}

function toPlayableScenario(record: SimulationScenario) {
  return {
    id: record.id,
    senderName: record.senderName,
    senderEmail: record.senderEmail,
    recipient: record.recipient,
    subject: record.subject,
    body: record.body,
    receivedAt: record.receivedAt,
    links: record.links.map((link) => ({
      label: link.label,
      url: link.url,
    })),
    attachments: record.attachments.map((attachment) => ({
      displayName: attachment.displayName,
      realName: attachment.realName,
      size: attachment.size,
    })),
    category: record.category,
    difficulty: record.difficulty as "beginner" | "intermediate" | "advanced",
  };
}

router.get("/simulation/session", async (req, res): Promise<void> => {
  disableCaching(res);
  const requestedCount = parseSessionCount(req.query.count);
  if (requestedCount === null) {
    res.status(400).json({ error: "invalid_count" });
    return;
  }

  const activeRows = await db
    .select()
    .from(simulationScenariosTable)
    .where(eq(simulationScenariosTable.active, true));

  const safePool = shuffleInPlace(activeRows.filter((row) => row.verdict === "safe"));
  const suspiciousPool = shuffleInPlace(activeRows.filter((row) => row.verdict === "suspicious"));

  if (safePool.length === 0 || suspiciousPool.length === 0) {
    res.json(
      GetSimulationSessionResponse.parse({
        status: "insufficient_scenarios",
        scenarios: [],
        availableSafe: safePool.length,
        availableSuspicious: suspiciousPool.length,
      }),
    );
    return;
  }

  const targetTotal = Math.min(requestedCount, safePool.length + suspiciousPool.length);
  let safeCount = Math.min(safePool.length, Math.max(1, Math.floor(targetTotal / 2)));
  let suspiciousCount = Math.min(suspiciousPool.length, targetTotal - safeCount);

  if (safeCount + suspiciousCount < targetTotal) {
    const remaining = targetTotal - (safeCount + suspiciousCount);
    if (safePool.length - safeCount >= remaining) {
      safeCount += remaining;
    } else {
      suspiciousCount = Math.min(suspiciousPool.length, suspiciousCount + remaining);
    }
  }

  const selected = shuffleInPlace([
    ...safePool.slice(0, safeCount),
    ...suspiciousPool.slice(0, suspiciousCount),
  ]);

  res.json(
    GetSimulationSessionResponse.parse({
      status: "ready",
      scenarios: selected.map(toPlayableScenario),
      availableSafe: safePool.length,
      availableSuspicious: suspiciousPool.length,
    }),
  );
});

router.post("/simulation/evaluate", async (req, res): Promise<void> => {
  disableCaching(res);
  const parsed = EvaluateSimulationSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid_request" });
    return;
  }

  const seenIds = new Set<string>();
  for (const answer of parsed.data.answers) {
    if (seenIds.has(answer.scenarioId)) {
      res.status(400).json({ error: "duplicate_scenario_answer" });
      return;
    }
    seenIds.add(answer.scenarioId);
  }

  const ids = [...seenIds];
  const rows = await db
    .select()
    .from(simulationScenariosTable)
    .where(inArray(simulationScenariosTable.id, ids));

  const byId = new Map(rows.map((row) => [row.id, row]));
  for (const id of ids) {
    if (!byId.has(id)) {
      res.status(404).json({ error: "scenario_not_found" });
      return;
    }
  }

  const items = parsed.data.answers.map((answer) => {
    const record = byId.get(answer.scenarioId)!;
    const verdict = record.verdict as "safe" | "suspicious";
    const isCorrect = verdict === answer.decision;

    return {
      scenarioId: record.id,
      senderName: record.senderName,
      senderEmail: record.senderEmail,
      senderExplanation: record.senderExplanation,
      subject: record.subject,
      category: record.category,
      difficulty: record.difficulty as "beginner" | "intermediate" | "advanced",
      playerDecision: answer.decision,
      verdict,
      isCorrect,
      clues: record.clues,
      tips: record.tips,
      links: record.links,
      attachments: record.attachments,
    };
  });

  const correctCount = items.filter((item) => item.isCorrect).length;
  const total = items.length;
  const scorePercent = Math.round((correctCount / total) * 100);

  res.json(
    EvaluateSimulationSessionResponse.parse({
      total,
      correctCount,
      scorePercent,
      items,
    }),
  );
});

export default router;
