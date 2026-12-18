import { createHash } from "node:crypto";
import type { ScenarioContent } from "./schema/simulation-scenarios";

export function getScenarioContentHash(
  scenario: Pick<ScenarioContent, "senderEmail" | "subject" | "body">,
): string {
  const normalized = [
    scenario.senderEmail.trim().toLocaleLowerCase("pl-PL"),
    scenario.subject.trim().replace(/\s+/g, " ").toLocaleLowerCase("pl-PL"),
    scenario.body.trim().replace(/\s+/g, " ").toLocaleLowerCase("pl-PL"),
  ].join("\u001f");

  return createHash("sha256").update(normalized, "utf8").digest("hex");
}
