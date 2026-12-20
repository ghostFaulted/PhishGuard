import type { SimulationScenario } from "./schema/simulation-scenarios";
import { englishSimulationText, localizedSimulationHashes } from "./simulation-locales-en";

export type SimulationLocale = "en" | "pl";

const knownHashes = new Set(localizedSimulationHashes);

function translate(text: string): string {
  return Object.hasOwn(englishSimulationText, text) ? englishSimulationText[text]! : text;
}

/**
 * The Polish rows remain the canonical data and the content hash continues to
 * identify the original scenario. The English overlay matches exact source
 * strings, so an administrator's later edits are never replaced with stale text.
 * Untranslated/custom rows fall back to their original text.
 */
export function localizeSimulationScenario<T extends SimulationScenario>(
  record: T,
  locale: SimulationLocale,
): T {
  if (locale === "pl" || !knownHashes.has(record.contentHash)) return record;

  return {
    ...record,
    senderName: translate(record.senderName),
    senderExplanation: translate(record.senderExplanation),
    subject: translate(record.subject),
    body: translate(record.body),
    receivedAt: translate(record.receivedAt),
    category: translate(record.category),
    links: record.links.map((link) => ({
      ...link,
      label: translate(link.label),
      httpsNote: translate(link.httpsNote),
    })),
    attachments: record.attachments.map((attachment) => ({
      ...attachment,
      explanation: translate(attachment.explanation),
    })),
    clues: record.clues.map((clue) => ({
      title: translate(clue.title),
      explanation: translate(clue.explanation),
    })),
    tips: record.tips.map(translate),
  };
}
