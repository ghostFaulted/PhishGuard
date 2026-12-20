import { tr, trDisplay } from "../lib/i18n";
import React from "react";
import type {
  MailAnalysis,
  MailField,
  MailSignal,
  SignalSeverity,
} from "@workspace/mail-safety";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  LoaderCircle,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export const FIELD_LABELS: Record<MailField, string> = {
  displayName: tr("Nazwa nadawcy"),
  emailAddress: tr("Adres nadawcy"),
  subject: tr("Temat"),
  body: tr("Treść wiadomości"),
};

export type Scores = {
  legitimate: number;
  spam: number;
  fraud: number;
};

export interface ModelData {
  scores: Scores;
  truncated: boolean;
  modelId?: string;
  modelRevision?: string;
  inputTokens?: number;
  evaluatedTokens?: number;
}

export type ModelState =
  | { kind: "ready"; data: ModelData }
  | { kind: "pending" }
  | { kind: "local"; reason: "user_choice" | "empty_body" }
  | { kind: "error"; message: string };

const VERDICT_COPY: Record<
  SignalSeverity,
  { label: string; headline: string; summary: string }
> = {
  low: {
    label: tr("Niskie ryzyko"),
    headline: tr("Wiadomość wygląda bezpiecznie"),
    summary:
      tr("Nie wykryliśmy wyraźnych oznak phishingu, jednak zawsze sprawdź, czy spodziewałeś się tej wiadomości."),
  },
  medium: {
    label: tr("Średnie ryzyko"),
    headline: tr("Wiadomość budzi wątpliwości"),
    summary:
      tr("Zauważyliśmy elementy wymagające ostrożności — zanim klikniesz lub odpowiesz, zweryfikuj nadawcę."),
  },
  high: {
    label: tr("Wysokie ryzyko"),
    headline: tr("Prawdopodobna próba oszustwa"),
    summary:
      tr("Ta wiadomość ma wyraźne cechy phishingu. Nie klikaj linków, nie pobieraj załączników i nie podawaj danych."),
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function parseModel(data: unknown): ModelData {
  if (!isRecord(data)) throw new Error(tr("Nieprawidłowa odpowiedź modelu."));
  const rawScores = isRecord(data.scores) ? data.scores : data;
  const legitimate = rawScores.legitimate;
  const spam = rawScores.spam;
  const fraud = rawScores.fraud;
  if (
    typeof legitimate !== "number" ||
    typeof spam !== "number" ||
    typeof fraud !== "number" ||
    ![legitimate, spam, fraud].every(
      (v) => Number.isFinite(v) && v >= 0 && v <= 1,
    )
  ) {
    throw new Error(tr("Nieprawidłowe wyniki modelu."));
  }
  return {
    scores: { legitimate, spam, fraud },
    truncated: data.truncated === true,
    ...(typeof data.modelId === "string" ? { modelId: data.modelId } : {}),
    ...(typeof data.modelRevision === "string"
      ? { modelRevision: data.modelRevision }
      : {}),
    ...(typeof data.inputTokens === "number"
      ? { inputTokens: data.inputTokens }
      : {}),
    ...(typeof data.evaluatedTokens === "number"
      ? { evaluatedTokens: data.evaluatedTokens }
      : {}),
  };
}

export function formatScorePercent(score: number): number {
  return Math.round(Math.min(1, Math.max(0, score)) * 100);
}

export function describeAiAssessment(
  scores: Scores,
  modelFraudLevel?: SignalSeverity,
): { tone: SignalSeverity; label: string; summary: string } {
  if (modelFraudLevel === "high" || scores.fraud >= 0.8) {
    return {
      tone: "high",
      label: tr("Wysokie ryzyko oszustwa"),
      summary:
        tr("Model AI ocenił język i treść tej wiadomości jako bardzo zbliżone do prób phishingu."),
    };
  }
  if (modelFraudLevel === "medium" || scores.fraud >= 0.55) {
    return {
      tone: "medium",
      label: tr("Podejrzany styl treści"),
      summary:
        tr("Model AI dostrzegł w treści cechy mogące wskazywać na próbę wyłudzenia."),
    };
  }
  if (scores.spam >= 0.55) {
    return {
      tone: "medium",
      label: tr("Treść przypomina spam"),
      summary:
        tr("Model AI sklasyfikował treść głównie jako niechcianą wiadomość reklamową (spam)."),
    };
  }
  return {
    tone: "low",
    label: tr("Treść wygląda naturalnie"),
    summary:
      tr("Model AI nie wykrył w samej treści wyraźnych cech phishingu ani spamu."),
  };
}

export function Report({
  report,
  model,
  activeSignalId,
  onSelectSignal,
  onRetryModel,
}: {
  report: MailAnalysis;
  model: ModelState;
  activeSignalId: string | null;
  onSelectSignal: (signal: MailSignal) => void;
  onRetryModel?: () => void;
}) {
  const verdict = VERDICT_COPY[report.risk.level];

  const riskPercent =
    report.risk.level === "high"
      ? Math.max(report.risk.score, 80)
      : report.risk.level === "medium"
        ? Math.max(report.risk.score, 50)
        : Math.max(report.risk.score, 14);

  const showAiOnlyWarning =
    report.signals.length === 0 &&
    model.kind === "ready" &&
    (report.risk.modelFraudLevel === "high" ||
      report.risk.modelFraudLevel === "medium");

  const warningCount = report.signals.length + (showAiOnlyWarning ? 1 : 0);

  const VerdictIcon =
    report.risk.level === "high"
      ? ShieldAlert
      : report.risk.level === "medium"
        ? AlertTriangle
        : ShieldCheck;

  const aiAssessment =
    model.kind === "ready"
      ? describeAiAssessment(model.data.scores, report.risk.modelFraudLevel)
      : null;

  const aiScoreRows =
    model.kind === "ready"
      ? [
          {
            key: "fraud",
            label: tr("Oszustwo (phishing)"),
            percent: formatScorePercent(model.data.scores.fraud),
            testId: "ai-score-fraud",
          },
          {
            key: "spam",
            label: "Spam",
            percent: formatScorePercent(model.data.scores.spam),
            testId: "ai-score-spam",
          },
          {
            key: "legitimate",
            label: tr("Wiarygodna treść"),
            percent: formatScorePercent(model.data.scores.legitimate),
            testId: "ai-score-legitimate",
          },
        ]
      : [];

  return (
    <div className="mail-report" data-testid="mail-report">
      {/* 1. Werdykt i poziom ryzyka */}
      <section
        className={`mail-verdict-card is-${report.risk.level}`}
        aria-labelledby="risk-level-heading"
        data-testid="risk-summary-section"
      >
        <div className="mail-verdict-top">
          <div className="mail-verdict-title">
            <span
              className={`mail-verdict-icon is-${report.risk.level}`}
              aria-hidden="true"
            >
              <VerdictIcon size={20} />
            </span>
            <h3 id="risk-level-heading" data-testid="risk-level-label">
              {verdict.headline}
            </h3>
          </div>
          <span className={`mail-risk-pill is-${report.risk.level}`}>
            {verdict.label}
          </span>
        </div>

        <div
          className="mail-risk-bar"
          role="progressbar"
          aria-label={tr("Wskaźnik ryzyka: {0}", (verdict.label))}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={riskPercent}
        >
          <span
            className={`mail-risk-fill is-${report.risk.level}`}
            style={{ width: `${riskPercent}%` }}
          />
        </div>

        <p className="mail-verdict-summary">{verdict.summary}</p>

        {/* Subtelny pasek statusu analizy w tle */}
        <div role="status" aria-live="polite">
          {model.kind === "pending" && (
            <div
              className="mail-inline-status is-info"
              data-testid="model-status-pending"
            >
              <LoaderCircle
                size={15}
                className="mail-spin"
                aria-hidden="true"
              />
              <span>{tr("Trwa dodatkowa analiza treści AI…")}</span>
            </div>
          )}

          {model.kind === "error" && (
            <div
              className="mail-inline-status is-warning"
              data-testid="model-status-error"
            >
              <AlertTriangle size={15} aria-hidden="true" />
              <span>{trDisplay(model.message)}</span>
              {onRetryModel && (
                <button
                  type="button"
                  className="mail-inline-retry"
                  onClick={onRetryModel}
                  data-testid="button-retry-model"
                >
                  <RefreshCw size={13} aria-hidden="true" />{tr(" Ponów")}</button>
              )}
            </div>
          )}

          {model.kind === "local" && (
            <div
              className="mail-inline-status is-muted"
              data-testid="model-status-local"
            >
              <Lock size={14} aria-hidden="true" />
              <span>
                {model.reason === "empty_body"
                  ? tr("Ocena na podstawie nadawcy i tematu (brak treści).")
                  : tr("Sprawdzono wyłącznie lokalnie w przeglądarce.")}
              </span>
            </div>
          )}

          {model.kind === "ready" && (
            <span className="sr-only">{tr("Analiza treści AI zakończona.")}</span>
          )}
        </div>
      </section>

      {/* 2. Wynik analizy treści AI */}
      {model.kind === "ready" && aiAssessment && (
        <section
          className="mail-ai-card"
          aria-labelledby="ai-analysis-heading"
          data-testid="ai-analysis-summary"
        >
          <div className="mail-ai-head">
            <div className="mail-ai-title-group">
              <h3 id="ai-analysis-heading">
                <Sparkles size={17} aria-hidden="true" />{tr(" Analiza treści AI")}</h3>
              <span
                className="mail-ai-done-badge"
                data-testid="model-status-ready"
              >
                <CheckCircle2 size={12} aria-hidden="true" />{tr(" Zakończono")}</span>
            </div>
            <span
              className={`mail-ai-verdict-pill is-${aiAssessment.tone}`}
              data-testid="ai-verdict-label"
            >
              {aiAssessment.label}
            </span>
          </div>

          <p className="mail-ai-summary">{aiAssessment.summary}</p>

          <div
            className="mail-ai-scores"
            data-testid="ai-scores-breakdown"
          >
            {aiScoreRows.map((row) => (
              <div
                key={row.key}
                className="mail-ai-score-item"
                data-testid={row.testId}
              >
                <div className="mail-ai-score-top">
                  <span className="mail-ai-score-label">{row.label}</span>
                  <strong className="mail-ai-score-value">
                    {row.percent}%
                  </strong>
                </div>
                <div
                  className="mail-ai-score-track"
                  role="progressbar"
                  aria-label={`${row.label}: ${row.percent}%`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={row.percent}
                >
                  <span
                    className={`mail-ai-score-fill is-${row.key}`}
                    style={{ width: `${row.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {model.data.truncated && (
            <div
              className="mail-inline-status is-muted mail-ai-truncated"
              data-testid="model-truncated-notice"
            >
              <Info size={14} aria-hidden="true" />
              <span>{tr("Wiadomość była bardzo długa — AI oceniło jej początek, a reguły cały tekst.")}</span>
            </div>
          )}
        </section>
      )}

      {/* 3. Wykryte sygnały */}
      <section
        className="mail-signals-section"
        aria-labelledby="signals-heading"
        data-testid="signals-section"
      >
        <div className="mail-section-head">
          <h3 id="signals-heading">
            <ShieldAlert size={18} aria-hidden="true" />{tr(" Wykryte sygnały (")}{warningCount})
          </h3>
          {report.signals.length > 0 && (
            <span className="mail-section-hint">{tr("Kliknij, aby podświetlić")}</span>
          )}
        </div>

        {warningCount === 0 ? (
          <p className="mail-empty-signals" data-testid="no-signals-note">{tr("Nie wykryliśmy podejrzanych wzorców w adresie nadawcy, linkach ani treści wiadomości.")}</p>
        ) : (
          <ul className="mail-signal-list">
            {showAiOnlyWarning && (
              <li>
                <div
                  className={`mail-signal-item is-static is-${report.risk.modelFraudLevel}`}
                  data-testid="signal-item-ai-wording"
                >
                  <div className="mail-signal-top">
                    <strong>{tr("Podejrzany charakter treści")}</strong>
                    <span
                      className={`mail-severity-tag is-${report.risk.modelFraudLevel}`}
                    >
                      {report.risk.modelFraudLevel === "high"
                        ? tr("Mocny sygnał")
                        : tr("Ostrożność")}
                    </span>
                  </div>
                  <p>{tr("Analiza językowa wykryła sformułowania typowe dla wiadomości oszukańczych, mimo braku oczywistych błędów w linkach czy adresie nadawcy.")}</p>
                </div>
              </li>
            )}

            {report.signals.map((signal) => {
              const isSelected = activeSignalId === signal.id;
              return (
                <li key={signal.id}>
                  <button
                    type="button"
                    className={`mail-signal-item is-${signal.severity}${isSelected ? " is-selected" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => onSelectSignal(signal)}
                    data-testid={`signal-item-${signal.id}`}
                  >
                    <div className="mail-signal-top">
                      <strong>{trDisplay(signal.title)}</strong>
                      <span
                        className={`mail-severity-tag is-${signal.severity}`}
                      >
                        {signal.evidence === "strong-indicator"
                          ? tr("Mocny sygnał")
                          : tr("Ostrożność")}
                      </span>
                    </div>
                    <p>{trDisplay(signal.explanation)}</p>
                    {signal.highlights.length > 0 && (
                      <div className="mail-signal-fragments">
                        {signal.highlights.map((h, index) => (
                          <span
                            key={`${h.field}-${h.start}-${index}`}
                            className="mail-fragment-chip"
                          >
                            {FIELD_LABELS[h.field]}: <mark>{h.text}</mark>
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 4. Krótkie zastrzeżenie */}
      <p className="mail-note" role="note" data-testid="safety-disclaimer">
        <ShieldCheck size={15} aria-hidden="true" />
        <span>{tr("Wynik jest wskazówką, nie gwarancją bezpieczeństwa.")}</span>
      </p>
    </div>
  );
}
