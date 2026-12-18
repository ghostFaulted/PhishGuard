import {
  analyzeMail,
  getDomainDetails,
  type MailAnalysis,
  type MailAnalysisInput,
  type MailSignal,
  type SignalSeverity,
} from "../../lib/mail-safety/src/index.js";

export type Sensitivity = "low" | "standard" | "high";

export interface ExtensionSettings {
  enabled: boolean;
  sensitivity: Sensitivity;
  trustedDomains: string[];
  notifications: boolean;
}

const DEFAULT_THRESHOLDS: Record<Sensitivity, { medium: number; high: number }> = {
  low: { medium: 35, high: 65 },
  standard: { medium: 25, high: 50 },
  high: { medium: 20, high: 45 },
};

function matchesTrustedDomain(host: string, trustedDomains: string[]): boolean {
  const normalizedHost = host.trim().toLowerCase().replace(/\.$/, "");
  const details = getDomainDetails(normalizedHost);
  return trustedDomains.some((domain) => {
    const normalizedDomain = domain.trim().toLowerCase().replace(/^\*\./, "").replace(/\.$/, "");
    return normalizedHost === normalizedDomain
      || normalizedHost.endsWith(`.${normalizedDomain}`)
      || details?.registrableDomain === normalizedDomain;
  });
}

function signalTouchesTrustedDomain(
  signal: MailSignal,
  report: MailAnalysis,
  input: MailAnalysisInput,
  trustedDomains: string[],
): boolean {
  const matchedObservations = report.domains.filter((observation) =>
    signal.highlights.some((highlight) =>
      highlight.field === observation.field
      && observation.highlights.some((domainHighlight) =>
        highlight.start < domainHighlight.end && highlight.end > domainHighlight.start,
      ),
    ),
  );
  return matchedObservations.length > 0
    && matchedObservations.every((observation) =>
      matchesTrustedDomain(observation.details.host, trustedDomains),
    );
}

function levelForScore(score: number, sensitivity: Sensitivity): SignalSeverity {
  const thresholds = DEFAULT_THRESHOLDS[sensitivity];
  if (score >= thresholds.high) return "high";
  if (score >= thresholds.medium) return "medium";
  return "low";
}

export function analyzeVisibleMessage(
  input: MailAnalysisInput,
  settings: Pick<ExtensionSettings, "sensitivity" | "trustedDomains">,
) {
  const base = analyzeMail(input);
  const trustedDomains = settings.trustedDomains.map((domain) =>
    domain.trim().toLowerCase().replace(/^\*\./, "").replace(/\.$/, ""),
  ).filter(Boolean);
  const signals = base.signals.filter((signal) =>
    !signalTouchesTrustedDomain(signal, base, input, trustedDomains),
  );
  const score = Math.min(100, signals.reduce((total, signal) => total + signal.weight, 0));
  const rationale = signals.length
    ? signals.map((signal) => signal.explanation)
    : ["Nie wykryto sygnałów objętych regułami. To nie potwierdza bezpieczeństwa wiadomości."];

  return {
    ...base,
    signals,
    risk: {
      ...base.risk,
      level: levelForScore(score, settings.sensitivity),
      score,
      ruleScore: score,
      modelFraudLevel: undefined,
      rationale,
    },
  };
}
