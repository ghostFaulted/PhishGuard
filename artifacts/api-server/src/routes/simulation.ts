import { randomInt } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { Router, type IRouter, type Response } from "express";
import {
  EvaluateSimulationSessionBody,
  EvaluateSimulationSessionResponse,
  GetSimulationSessionResponse,
} from "@workspace/api-zod";
import {
  db,
  localizeSimulationScenario,
  simulationScenariosTable,
  type SimulationScenario,
} from "@workspace/db";

export const DEFAULT_SESSION_COUNT = 10;
const MIN_SESSION_COUNT = 2;
const MAX_SESSION_COUNT = 12;

export type ScenarioDifficulty = "beginner" | "intermediate" | "advanced";
export type ScenarioVerdict = "safe" | "suspicious";

const DIFFICULTIES: readonly ScenarioDifficulty[] = [
  "beginner",
  "intermediate",
  "advanced",
];

const DIFFICULTY_WEIGHTS: Record<ScenarioDifficulty, number> = {
  beginner: 0.3,
  intermediate: 0.4,
  advanced: 0.3,
};

const router: IRouter = Router();

function disableCaching(res: Response): void {
  res.set("Cache-Control", "no-store, max-age=0").set("Pragma", "no-cache");
}

export function isDevelopmentMode(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === "development";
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

function compareDeterministic(a: SimulationScenario, b: SimulationScenario): number {
  const aRich = a.clues.length > 0 ? 0 : 1;
  const bRich = b.clues.length > 0 ? 0 : 1;
  if (aRich !== bRich) return aRich - bRich;
  const hashCmp = a.contentHash.localeCompare(b.contentHash);
  if (hashCmp !== 0) return hashCmp;
  return a.id.localeCompare(b.id);
}

function computeDifficultyQuotas(targetTotal: number): Record<ScenarioDifficulty, number> {
  if (targetTotal === 10) {
    return { beginner: 3, intermediate: 4, advanced: 3 };
  }

  const quotas: Record<ScenarioDifficulty, number> = {
    beginner: 0,
    intermediate: 0,
    advanced: 0,
  };
  const remainders: Array<{ difficulty: ScenarioDifficulty; remainder: number; tieOrder: number }> = [];
  const tieOrderByDifficulty: Record<ScenarioDifficulty, number> = {
    intermediate: 0,
    beginner: 1,
    advanced: 2,
  };

  let assigned = 0;
  for (const difficulty of DIFFICULTIES) {
    const exact = targetTotal * DIFFICULTY_WEIGHTS[difficulty];
    const base = Math.floor(exact);
    quotas[difficulty] = base;
    assigned += base;
    remainders.push({
      difficulty,
      remainder: exact - base,
      tieOrder: tieOrderByDifficulty[difficulty],
    });
  }

  remainders.sort((a, b) => {
    if (Math.abs(b.remainder - a.remainder) > 1e-9) {
      return b.remainder - a.remainder;
    }
    return a.tieOrder - b.tieOrder;
  });

  let remaining = targetTotal - assigned;
  for (let i = 0; i < remainders.length && remaining > 0; i += 1) {
    quotas[remainders[i].difficulty] += 1;
    remaining -= 1;
  }

  return quotas;
}

function computeCellQuotas(
  targetTotal: number,
  deterministic: boolean,
): Record<ScenarioDifficulty, Record<ScenarioVerdict, number>> {
  const difficultyQuotas = computeDifficultyQuotas(targetTotal);
  const targetSafe = Math.floor(targetTotal / 2);

  const cellQuotas: Record<ScenarioDifficulty, Record<ScenarioVerdict, number>> = {
    beginner: { safe: 0, suspicious: 0 },
    intermediate: { safe: 0, suspicious: 0 },
    advanced: { safe: 0, suspicious: 0 },
  };

  const oddDifficulties: ScenarioDifficulty[] = [];
  let assignedSafe = 0;

  for (const difficulty of DIFFICULTIES) {
    const half = Math.floor(difficultyQuotas[difficulty] / 2);
    cellQuotas[difficulty].safe = half;
    cellQuotas[difficulty].suspicious = half;
    assignedSafe += half;
    if (difficultyQuotas[difficulty] % 2 === 1) {
      oddDifficulties.push(difficulty);
    }
  }

  if (!deterministic && oddDifficulties.length > 1) {
    shuffleInPlace(oddDifficulties);
  }

  let remainingSafe = targetSafe - assignedSafe;
  for (const difficulty of oddDifficulties) {
    if (remainingSafe > 0) {
      cellQuotas[difficulty].safe += 1;
      remainingSafe -= 1;
    } else {
      cellQuotas[difficulty].suspicious += 1;
    }
  }

  return cellQuotas;
}

function interleaveDeterministic(selected: SimulationScenario[]): SimulationScenario[] {
  const queues: Record<ScenarioVerdict, SimulationScenario[]> = {
    safe: [],
    suspicious: [],
  };

  const byDifficultyAndVerdict: Record<
    ScenarioDifficulty,
    Record<ScenarioVerdict, SimulationScenario[]>
  > = {
    beginner: { safe: [], suspicious: [] },
    intermediate: { safe: [], suspicious: [] },
    advanced: { safe: [], suspicious: [] },
  };

  for (const row of selected) {
    const difficulty = row.difficulty as ScenarioDifficulty;
    const verdict = row.verdict as ScenarioVerdict;
    byDifficultyAndVerdict[difficulty][verdict].push(row);
  }

  for (const verdict of ["safe", "suspicious"] as const) {
    let added = true;
    while (added) {
      added = false;
      for (const difficulty of DIFFICULTIES) {
        const next = byDifficultyAndVerdict[difficulty][verdict].shift();
        if (next) {
          queues[verdict].push(next);
          added = true;
        }
      }
    }
  }

  const ordered: SimulationScenario[] = [];
  let turn: ScenarioVerdict = "suspicious";
  while (queues.safe.length > 0 || queues.suspicious.length > 0) {
    const next = queues[turn].shift() ?? queues[turn === "safe" ? "suspicious" : "safe"].shift();
    if (next) {
      ordered.push(next);
    }
    turn = turn === "safe" ? "suspicious" : "safe";
  }

  return ordered;
}

export function selectBalancedScenarios(
  activeRows: readonly SimulationScenario[],
  requestedCount: number,
  options: { deterministic: boolean },
): SimulationScenario[] {
  const targetTotal = Math.min(requestedCount, activeRows.length);
  if (targetTotal <= 0) return [];

  const buckets: Record<ScenarioDifficulty, Record<ScenarioVerdict, SimulationScenario[]>> = {
    beginner: { safe: [], suspicious: [] },
    intermediate: { safe: [], suspicious: [] },
    advanced: { safe: [], suspicious: [] },
  };

  for (const row of activeRows) {
    const difficulty = row.difficulty as ScenarioDifficulty;
    const verdict = row.verdict as ScenarioVerdict;
    if (buckets[difficulty]?.[verdict]) {
      buckets[difficulty][verdict].push(row);
    }
  }

  for (const difficulty of DIFFICULTIES) {
    for (const verdict of ["safe", "suspicious"] as const) {
      if (options.deterministic) {
        buckets[difficulty][verdict].sort(compareDeterministic);
      } else {
        shuffleInPlace(buckets[difficulty][verdict]);
      }
    }
  }

  const cellQuotas = computeCellQuotas(targetTotal, options.deterministic);
  const selected: SimulationScenario[] = [];
  const usedIds = new Set<string>();

  for (const difficulty of DIFFICULTIES) {
    for (const verdict of ["safe", "suspicious"] as const) {
      const want = cellQuotas[difficulty][verdict];
      const available = buckets[difficulty][verdict];
      const take = Math.min(want, available.length);
      for (let i = 0; i < take; i += 1) {
        selected.push(available[i]);
        usedIds.add(available[i].id);
      }
    }
  }

  if (selected.length < targetTotal) {
    const targetSafe = Math.floor(targetTotal / 2);
    const targetSuspicious = targetTotal - targetSafe;

    const remainingByVerdict: Record<ScenarioVerdict, SimulationScenario[]> = {
      safe: activeRows.filter((row) => row.verdict === "safe" && !usedIds.has(row.id)),
      suspicious: activeRows.filter((row) => row.verdict === "suspicious" && !usedIds.has(row.id)),
    };

    if (options.deterministic) {
      remainingByVerdict.safe.sort(compareDeterministic);
      remainingByVerdict.suspicious.sort(compareDeterministic);
    } else {
      shuffleInPlace(remainingByVerdict.safe);
      shuffleInPlace(remainingByVerdict.suspicious);
    }

    let safeCount = selected.filter((row) => row.verdict === "safe").length;
    let suspiciousCount = selected.length - safeCount;

    while (selected.length < targetTotal && safeCount < targetSafe && remainingByVerdict.safe.length > 0) {
      const next = remainingByVerdict.safe.shift()!;
      selected.push(next);
      usedIds.add(next.id);
      safeCount += 1;
    }

    while (
      selected.length < targetTotal &&
      suspiciousCount < targetSuspicious &&
      remainingByVerdict.suspicious.length > 0
    ) {
      const next = remainingByVerdict.suspicious.shift()!;
      selected.push(next);
      usedIds.add(next.id);
      suspiciousCount += 1;
    }

    const anyRemaining = [...remainingByVerdict.safe, ...remainingByVerdict.suspicious];
    if (!options.deterministic) {
      shuffleInPlace(anyRemaining);
    }
    while (selected.length < targetTotal && anyRemaining.length > 0) {
      const next = anyRemaining.shift()!;
      selected.push(next);
      usedIds.add(next.id);
    }
  }

  return options.deterministic
    ? interleaveDeterministic(selected)
    : shuffleInPlace(selected);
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
    difficulty: record.difficulty as ScenarioDifficulty,
  };
}

router.get("/simulation/session", async (req, res): Promise<void> => {
  disableCaching(res);
  res.vary("Accept-Language");
  const locale = req.acceptsLanguages("en", "pl") === "pl" ? "pl" : "en";
  const requestedCount = parseSessionCount(req.query.count);
  if (requestedCount === null) {
    res.status(400).json({ error: "invalid_count" });
    return;
  }

  const activeRows = await db
    .select()
    .from(simulationScenariosTable)
    .where(eq(simulationScenariosTable.active, true));

  const availableSafe = activeRows.filter((row) => row.verdict === "safe").length;
  const availableSuspicious = activeRows.filter((row) => row.verdict === "suspicious").length;

  if (availableSafe === 0 || availableSuspicious === 0) {
    res.json(
      GetSimulationSessionResponse.parse({
        status: "insufficient_scenarios",
        scenarios: [],
        availableSafe,
        availableSuspicious,
      }),
    );
    return;
  }

  const selected = selectBalancedScenarios(activeRows, requestedCount, {
    deterministic: isDevelopmentMode(),
  });

  res.json(
    GetSimulationSessionResponse.parse({
      status: "ready",
      scenarios: selected.map((record) =>
        toPlayableScenario(localizeSimulationScenario(record, locale)),
      ),
      availableSafe,
      availableSuspicious,
    }),
  );
});

router.post("/simulation/evaluate", async (req, res): Promise<void> => {
  disableCaching(res);
  res.vary("Accept-Language");
  const locale = req.acceptsLanguages("en", "pl") === "pl" ? "pl" : "en";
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
    const record = localizeSimulationScenario(byId.get(answer.scenarioId)!, locale);
    const verdict = record.verdict as ScenarioVerdict;
    const isCorrect = verdict === answer.decision;

    return {
      scenarioId: record.id,
      senderName: record.senderName,
      senderEmail: record.senderEmail,
      senderExplanation: record.senderExplanation,
      subject: record.subject,
      category: record.category,
      difficulty: record.difficulty as ScenarioDifficulty,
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
