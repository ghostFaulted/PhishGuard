import assert from "node:assert/strict";
import { test } from "node:test";
import { getScenarioContentHash } from "./scenario-hash";
import { localizeSimulationScenario } from "./simulation-locales";
import { scenarioContentSchema, type SimulationScenario } from "./schema/simulation-scenarios";

// The seed module imports a lazy connection pool. This test never connects;
// use a dummy URL so it can also run without an installed PostgreSQL instance.
process.env.DATABASE_URL ??= "postgres://localhost:1/locale_test";
const { simulationSeedScenarios } = await import("./simulation-scenarios-seed");

const records: SimulationScenario[] = simulationSeedScenarios.map((scenario, i) => ({
  ...scenario,
  id: String(i),
  contentHash: getScenarioContentHash(scenario),
  createdAt: new Date(0),
  updatedAt: new Date(0),
}));

test("all seed scenarios have English subject and body overlays", () => {
  for (const row of records) {
    const english = localizeSimulationScenario(row, "en");
    assert.notEqual(english.subject, row.subject, row.contentHash);
    assert.notEqual(english.body, row.body, row.contentHash);
    assert.equal(scenarioContentSchema.safeParse(english).success, true, row.contentHash);
    assert.deepEqual(localizeSimulationScenario(row, "pl"), row);
    assert.equal(english.body.split("\n").length, row.body.split("\n").length);
  }
});

test("translation preserves scenario identity, grading and raw evidence", () => {
  for (const row of records) {
    const english = localizeSimulationScenario(row, "en");
    for (const key of ["id", "contentHash", "senderEmail", "recipient", "verdict", "difficulty", "active", "createdAt", "updatedAt"] as const) {
      assert.equal(english[key], row[key]);
    }
    assert.equal(english.links.length, row.links.length);
    assert.equal(english.attachments.length, row.attachments.length);
    assert.equal(english.clues.length, row.clues.length);
    assert.equal(english.tips.length, row.tips.length);
    for (const [i, link] of english.links.entries()) {
      const original = row.links[i]!;
      assert.equal(link.url, original.url);
      assert.equal(link.isSuspicious, original.isSuspicious);
      assert.equal(link.suspiciousDomainPart, original.suspiciousDomainPart);
    }
    for (const [i, attachment] of english.attachments.entries()) {
      const original = row.attachments[i]!;
      assert.equal(attachment.displayName, original.displayName);
      assert.equal(attachment.realName, original.realName);
      assert.equal(attachment.size, original.size);
      assert.equal(attachment.isSuspicious, original.isSuspicious);
    }
  }
});

test("domains, URLs and filenames quoted in training explanations stay verbatim", () => {
  const evidence = /(?:https?:\/\/|www\.)[^\s<>„”",;!?]+|[\w.%+\-]+@[\w.\-]+\.[A-Za-z]{2,}|(?<![\w.])\.?[A-Za-z0-9_\-]+(?:\.[A-Za-z0-9_\-]+)+(?<!\.)/gu;
  const textFields = (row: SimulationScenario): string[] => [
    row.senderExplanation,
    row.subject,
    row.body,
    ...row.links.map((link) => link.httpsNote),
    ...row.attachments.map((attachment) => attachment.explanation),
    ...row.clues.flatMap((clue) => [clue.title, clue.explanation]),
    ...row.tips,
  ];
  for (const row of records) {
    const source = textFields(row);
    const english = textFields(localizeSimulationScenario(row, "en"));
    for (const [i, text] of source.entries()) {
      for (const token of text.match(evidence) ?? []) {
        assert.ok(english[i]!.includes(token), row.contentHash + " lost " + token);
      }
    }
  }
});

test("custom records and updated annotations are not given stale translations", () => {
  const row = records[0]!;
  const custom = { ...row, contentHash: "unknown", body: "Custom message" };
  assert.deepEqual(localizeSimulationScenario(custom, "en"), custom);
  const updated = { ...row, senderExplanation: "Custom annotation" };
  assert.equal(localizeSimulationScenario(updated, "en").senderExplanation, "Custom annotation");
});
