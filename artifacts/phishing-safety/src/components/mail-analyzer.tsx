import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  analyzeMail,
  type MailAnalysis,
  type MailField,
  type MailSignal,
  type SignalSeverity,
  type TextHighlight,
} from "@workspace/mail-safety";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Globe,
  ImageUp,
  Info,
  LoaderCircle,
  Lock,
  Mail,
  RefreshCw,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { Button, Card, Modal, ProgressBar } from "./phishguard-ui";
import {
  resolveSenderFields,
  runBrowserOcr,
  runServerOcr,
  validateScreenshotBasics,
  type OcrQuality,
} from "@/lib/mail-ocr";
import "./mail-analyzer.css";

interface MailFormState {
  displayName: string;
  emailAddress: string;
  subject: string;
  body: string;
}

const FIELD_LABELS: Record<MailField, string> = {
  displayName: "Nazwa nadawcy",
  emailAddress: "Adres nadawcy",
  subject: "Temat",
  body: "Treść wiadomości",
};

const BLANK_MAIL: MailFormState = {
  displayName: "",
  emailAddress: "",
  subject: "",
  body: "",
};

export const samples = [
  {
    name: "PayPal — podobna domena",
    displayName: "PayPal",
    emailAddress: "info@paypa1.example",
    subject: "Powiadomienie o koncie",
    body: "Drogi Kliencie,\n\nWykryliśmy nietypową aktywność na Twoim koncie. Potwierdź dane w ciągu 24 godzin pod adresem: http://paypa1.example/konto",
  },
  {
    name: "Amazon — myląca subdomena",
    displayName: "Amazon",
    emailAddress: "kontakt@sklep.example",
    subject: "Status przesyłki",
    body: "Aktualny status zamówienia: https://arnazon.sklep.example/paczka",
  },
  {
    name: "Faktura — dokument z makrami",
    displayName: "Rozliczenia",
    emailAddress: "biuro@firma.example",
    subject: "Faktura za listopad",
    body: "Szanowny Kliencie,\n\nW załączniku przesyłamy plik faktura.xlsm. Włącz makra, aby wyświetlić zestawienie.",
  },
  {
    name: "Reklama — skrócony link",
    displayName: "Klub zakupowy",
    emailAddress: "oferty@klub.example",
    subject: "Wyprzedaż! 70% rabatu",
    body: "Tylko dziś! Sprawdź promocje w naszym katalogu: https://bit.ly/przyklad-testowy",
  },
  {
    name: "InPost — oficjalna domena",
    displayName: "InPost",
    emailAddress: "kontakt@inpost.pl",
    subject: "Przesyłka odebrana",
    body: "Dzień dobry,\n\nPotwierdzamy odbiór paczki. Dziękujemy za skorzystanie z naszych usług.\nhttps://inpost.pl",
  },
];

type Scores = {
  legitimate: number;
  spam: number;
  fraud: number;
};

interface ModelData {
  scores: Scores;
  truncated: boolean;
  modelId?: string;
  modelRevision?: string;
  inputTokens?: number;
  evaluatedTokens?: number;
}

type ModelState =
  | { kind: "ready"; data: ModelData }
  | { kind: "pending" }
  | { kind: "local"; reason: "user_choice" | "empty_body" }
  | { kind: "error"; message: string };

interface OcrUiState {
  status: "idle" | "running" | "done" | "error";
  progress: number;
  statusLabel: string;
  fileName?: string;
  quality?: OcrQuality;
  confidence?: number;
  detectedLinksCount?: number;
  message?: string;
}

const VERDICT_COPY: Record<
  SignalSeverity,
  { label: string; headline: string; summary: string }
> = {
  low: {
    label: "Niskie ryzyko",
    headline: "Wiadomość wygląda bezpiecznie",
    summary:
      "Nie wykryliśmy wyraźnych oznak phishingu, jednak zawsze sprawdź, czy spodziewałeś się tej wiadomości.",
  },
  medium: {
    label: "Średnie ryzyko",
    headline: "Wiadomość budzi wątpliwości",
    summary:
      "Zauważyliśmy elementy wymagające ostrożności — zanim klikniesz lub odpowiesz, zweryfikuj nadawcę.",
  },
  high: {
    label: "Wysokie ryzyko",
    headline: "Prawdopodobna próba oszustwa",
    summary:
      "Ta wiadomość ma wyraźne cechy phishingu. Nie klikaj linków, nie pobieraj załączników i nie podawaj danych.",
  },
};

const NEXT_STEPS_BY_RISK: Record<
  SignalSeverity,
  Array<{ title: string; detail: string }>
> = {
  high: [
    {
      title: "Nie klikaj linków ani załączników",
      detail: "nie odpowiadaj na wiadomość i nie podawaj żadnych haseł ani danych płatniczych.",
    },
    {
      title: "Sprawdź sprawę samodzielnie",
      detail: "wejdź na oficjalną stronę firmy wpisując adres ręcznie lub zadzwoń na jej sprawdzony numer.",
    },
    {
      title: "Zgłoś i usuń wiadomość",
      detail: "oznacz ją jako phishing w poczcie; jeśli już podałeś dane, pilnie zmień hasło i skontaktuj się z bankiem.",
    },
  ],
  medium: [
    {
      title: "Wstrzymaj się z klikaniem",
      detail: "nie loguj się przez link z tej wiadomości, dopóki nie potwierdzisz jej autentyczności.",
    },
    {
      title: "Zweryfikuj nadawcę innym kanałem",
      detail: "skontaktuj się z firmą przez oficjalną stronę, aplikację lub znany Ci numer telefonu.",
    },
    {
      title: "W razie wątpliwości usuń maila",
      detail: "wiarygodne instytucje nie wymuszają natychmiastowych działań pod presją czasu.",
    },
  ],
  low: [
    {
      title: "Zwróć uwagę na kontekst",
      detail: "upewnij się, że znasz nadawcę i spodziewałeś się tej wiadomości.",
    },
    {
      title: "Wrażliwe sprawy załatwiaj bezpośrednio",
      detail: "do logowania lub płatności zawsze wchodź na oficjalną stronę samodzielnie.",
    },
  ],
};

const API_ERROR_MESSAGES: Record<string, string> = {
  invalid_request:
    "Nie udało się przesłać treści do analizy AI — pokazujemy ocenę lokalną.",
  input_too_large:
    "Wiadomość jest za długa dla analizy AI — pokazujemy ocenę lokalną.",
  model_unavailable:
    "Analiza AI jest chwilowo niedostępna — pokazujemy ocenę lokalną.",
  overloaded:
    "Analiza AI jest chwilowo zajęta — pokazujemy ocenę lokalną.",
  analysis_timeout:
    "Analiza AI przekroczyła limit czasu — pokazujemy ocenę lokalną.",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function parseModel(data: unknown): ModelData {
  if (!isRecord(data)) throw new Error("Nieprawidłowa odpowiedź modelu.");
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
    throw new Error("Nieprawidłowe wyniki modelu.");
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

interface HighlightSegment {
  text: string;
  highlighted: boolean;
  active: boolean;
}

function buildHighlightSegments(
  text: string,
  allHighlights: TextHighlight[],
  activeHighlights: TextHighlight[],
): HighlightSegment[] {
  if (!text) return [];
  const points = new Set<number>([0, text.length]);
  for (const h of allHighlights) {
    const start = Math.max(0, Math.min(text.length, h.start));
    const end = Math.max(0, Math.min(text.length, h.end));
    if (end > start) {
      points.add(start);
      points.add(end);
    }
  }
  const sorted = [...points].sort((a, b) => a - b);
  const segments: HighlightSegment[] = [];

  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (end <= start) continue;
    const highlighted = allHighlights.some(
      (h) => h.start <= start && h.end >= end,
    );
    const active = activeHighlights.some(
      (h) => h.start <= start && h.end >= end,
    );
    const prev = segments[segments.length - 1];
    if (prev && prev.highlighted === highlighted && prev.active === active) {
      prev.text += text.slice(start, end);
    } else {
      segments.push({
        text: text.slice(start, end),
        highlighted,
        active,
      });
    }
  }
  return segments;
}

function PlainTextPreview({
  mail,
  signals,
  activeSignalId,
}: {
  mail: MailFormState;
  signals: MailSignal[];
  activeSignalId: string | null;
}) {
  const fields: MailField[] = [
    "displayName",
    "emailAddress",
    "subject",
    "body",
  ];
  const activeSignal = activeSignalId
    ? signals.find((s) => s.id === activeSignalId)
    : undefined;

  const visibleFields = fields.filter((f) => mail[f].trim().length > 0);
  if (!visibleFields.length) return null;

  return (
    <div
      className="mail-preview-box"
      aria-label="Nieaktywny podgląd wiadomości z podświetlonymi fragmentami"
      data-testid="mail-safe-preview"
    >
      <div className="mail-preview-header">
        <strong>Podgląd wiadomości (tylko tekst)</strong>
        <span>Linki są nieaktywne — nic się nie uruchomi.</span>
      </div>
      {visibleFields.map((field) => {
        const allForField = signals.flatMap((s) =>
          s.highlights.filter((h) => h.field === field),
        );
        const activeForField = activeSignal
          ? activeSignal.highlights.filter((h) => h.field === field)
          : [];
        const segments = buildHighlightSegments(
          mail[field],
          allForField,
          activeForField,
        );
        return (
          <div className="mail-preview-field" key={field}>
            <span className="mail-preview-label">{FIELD_LABELS[field]}</span>
            <div
              className={`mail-preview-text${field === "body" ? " is-body" : ""}`}
            >
              {segments.map((seg, idx) =>
                seg.highlighted ? (
                  <mark
                    key={idx}
                    className={
                      seg.active
                        ? "mail-mark mail-mark-active"
                        : "mail-mark"
                    }
                  >
                    {seg.text}
                  </mark>
                ) : (
                  <span key={idx}>{seg.text}</span>
                ),
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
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
            <span className={`mail-verdict-icon is-${report.risk.level}`} aria-hidden="true">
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
          aria-label={`Wskaźnik ryzyka: ${verdict.label}`}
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
            <div className="mail-inline-status is-info" data-testid="model-status-pending">
              <LoaderCircle size={15} className="mail-spin" aria-hidden="true" />
              <span>Trwa dodatkowa analiza treści AI…</span>
            </div>
          )}

          {model.kind === "error" && (
            <div className="mail-inline-status is-warning" data-testid="model-status-error">
              <AlertTriangle size={15} aria-hidden="true" />
              <span>{model.message}</span>
              {onRetryModel && (
                <button
                  type="button"
                  className="mail-inline-retry"
                  onClick={onRetryModel}
                  data-testid="button-retry-model"
                >
                  <RefreshCw size={13} aria-hidden="true" /> Ponów
                </button>
              )}
            </div>
          )}

          {model.kind === "local" && (
            <div className="mail-inline-status is-muted" data-testid="model-status-local">
              <Lock size={14} aria-hidden="true" />
              <span>
                {model.reason === "empty_body"
                  ? "Ocena na podstawie nadawcy i tematu (brak treści)."
                  : "Sprawdzono wyłącznie lokalnie w przeglądarce."}
              </span>
            </div>
          )}

          {model.kind === "ready" && model.data.truncated && (
            <div className="mail-inline-status is-muted" data-testid="model-truncated-notice">
              <Info size={14} aria-hidden="true" />
              <span>Wiadomość była bardzo długa — AI oceniło jej początek, a reguły cały tekst.</span>
            </div>
          )}
        </div>
      </section>

      {/* 2. Wykryte sygnały */}
      <section
        className="mail-signals-section"
        aria-labelledby="signals-heading"
        data-testid="signals-section"
      >
        <div className="mail-section-head">
          <h3 id="signals-heading">
            <ShieldAlert size={18} aria-hidden="true" /> Wykryte sygnały ({warningCount})
          </h3>
          {report.signals.length > 0 && (
            <span className="mail-section-hint">Kliknij, aby podświetlić</span>
          )}
        </div>

        {warningCount === 0 ? (
          <p className="mail-empty-signals" data-testid="no-signals-note">
            Nie wykryliśmy podejrzanych wzorców w adresie nadawcy, linkach ani treści wiadomości.
          </p>
        ) : (
          <ul className="mail-signal-list">
            {showAiOnlyWarning && (
              <li>
                <div
                  className={`mail-signal-item is-static is-${report.risk.modelFraudLevel}`}
                  data-testid="signal-item-ai-wording"
                >
                  <div className="mail-signal-top">
                    <strong>Podejrzany charakter treści</strong>
                    <span className={`mail-severity-tag is-${report.risk.modelFraudLevel}`}>
                      {report.risk.modelFraudLevel === "high"
                        ? "Mocny sygnał"
                        : "Ostrożność"}
                    </span>
                  </div>
                  <p>
                    Analiza językowa wykryła sformułowania typowe dla wiadomości oszukańczych, mimo braku oczywistych błędów w linkach czy adresie nadawcy.
                  </p>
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
                      <strong>{signal.title}</strong>
                      <span className={`mail-severity-tag is-${signal.severity}`}>
                        {signal.evidence === "strong-indicator"
                          ? "Mocny sygnał"
                          : "Ostrożność"}
                      </span>
                    </div>
                    <p>{signal.explanation}</p>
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

      {/* 3. Krótkie zastrzeżenie */}
      <p className="mail-note" role="note" data-testid="safety-disclaimer">
        <ShieldCheck size={15} aria-hidden="true" />
        <span>Wynik jest wskazówką, nie gwarancją bezpieczeństwa.</span>
      </p>
    </div>
  );
}

function AnalysisSupplement({
  report,
  analyzedMail,
  activeSignalId,
  detailsOpen,
  onToggleDetails,
}: {
  report: MailAnalysis;
  analyzedMail: MailFormState;
  activeSignalId: string | null;
  detailsOpen: boolean;
  onToggleDetails: () => void;
}) {
  const nextSteps = NEXT_STEPS_BY_RISK[report.risk.level];
  const hasPreviewContent = Boolean(
    analyzedMail.displayName.trim() ||
      analyzedMail.emailAddress.trim() ||
      analyzedMail.subject.trim() ||
      analyzedMail.body.trim(),
  );
  const hasDetails = hasPreviewContent || report.domains.length > 0;

  return (
    <Card className="mail-left-results">
      <div className="mail-left-results-stack">
        {/* Podgląd wiadomości i wykryte domeny */}
        {hasDetails && (
          <section className="mail-details-section" data-testid="mail-details-section">
            <button
              type="button"
              className="mail-details-toggle"
              aria-expanded={detailsOpen}
              onClick={onToggleDetails}
              data-testid="button-toggle-details"
            >
              <span>
                Podgląd wiadomości{report.domains.length > 0 ? ` i wykryte domeny (${report.domains.length})` : ""}
              </span>
              <ChevronDown
                size={16}
                className={`mail-details-chevron${detailsOpen ? " is-open" : ""}`}
                aria-hidden="true"
              />
            </button>

            {detailsOpen && (
              <div className="mail-details-body" data-testid="mail-details-body">
                <PlainTextPreview
                  mail={analyzedMail}
                  signals={report.signals}
                  activeSignalId={activeSignalId}
                />

                {report.domains.length > 0 && (
                  <div className="mail-domains-block">
                    <h4>
                      <Globe size={15} aria-hidden="true" /> Wykryte domeny ({report.domains.length})
                    </h4>
                    {report.domains.map(({ details: d, field, brandMatch: b }) => (
                      <div key={`${field}-${d.host}`} className="mail-row">
                        <div className="mail-row-head">
                          <strong>{d.host}</strong>
                          <span className="mail-row-field">{FIELD_LABELS[field]}</span>
                        </div>
                        <p>
                          Domena główna: {d.registrableDomain ?? "nieustalona"}
                          {b &&
                            ` · ${b.brand}: ${
                              b.kind === "official"
                                ? "oficjalna domena"
                                : b.kind === "lookalike"
                                  ? "podobna pisownia (ryzyko podszywania się)"
                                  : "nazwa marki w innej domenie"
                            }`}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Co zrobić teraz (dopasowane do poziomu ryzyka) */}
        <section
          className="mail-actions-guide"
          aria-labelledby="what-to-do-heading"
          data-testid="what-to-do-section"
        >
          <h3 id="what-to-do-heading">
            <CheckCircle2 size={18} aria-hidden="true" /> Co zrobić teraz
          </h3>
          <ul className="mail-checklist">
            {nextSteps.map((step) => (
              <li key={step.title}>
                <strong>{step.title}:</strong> {step.detail}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Card>
  );
}

export function MailAnalyzer() {
  const [mail, setMail] = useState<MailFormState>(BLANK_MAIL);
  const [sample, setSample] = useState("");
  const [mode, setMode] = useState<"combined" | "local">("combined");
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [analyzedMail, setAnalyzedMail] = useState<MailFormState | null>(null);
  const [model, setModel] = useState<ModelState | null>(null);
  const [activeSignalId, setActiveSignalId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [ocr, setOcr] = useState<OcrUiState>({
    status: "idle",
    progress: 0,
    statusLabel: "",
  });

  const apiAbortRef = useRef<AbortController | null>(null);
  const ocrAbortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const outputRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileInputId = useId();
  const localModeLabelId = useId();

  useEffect(() => {
    return () => {
      apiAbortRef.current?.abort();
      ocrAbortRef.current?.abort();
    };
  }, []);

  function invalidateAnalysis() {
    requestIdRef.current += 1;
    apiAbortRef.current?.abort();
    apiAbortRef.current = null;
    setModel(null);
    setAnalyzedMail(null);
    setActiveSignalId(null);
    setDetailsOpen(true);
  }

  function handleSelectSignal(signal: MailSignal) {
    const nextSelected = activeSignalId === signal.id ? null : signal.id;
    setActiveSignalId(nextSelected);
    if (nextSelected && signal.highlights.length > 0 && !detailsOpen) {
      setDetailsOpen(true);
    }
  }

  function cancelOcr() {
    ocrAbortRef.current?.abort();
    ocrAbortRef.current = null;
    setOcr({ status: "idle", progress: 0, statusLabel: "" });
  }

  function clearAll() {
    invalidateAnalysis();
    cancelOcr();
    setSample("");
    setMail(BLANK_MAIL);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function selectSample(value: string) {
    invalidateAnalysis();
    cancelOcr();
    setSample(value);
    const chosen = value ? samples[Number(value)] : undefined;
    setMail(
      chosen
        ? {
            displayName: chosen.displayName,
            emailAddress: chosen.emailAddress,
            subject: chosen.subject,
            body: chosen.body,
          }
        : BLANK_MAIL,
    );
  }

  function updateField(field: MailField, value: string) {
    invalidateAnalysis();
    setSample("");
    setMail((prev) => ({ ...prev, [field]: value }));
  }

  function toggleLocalMode() {
    invalidateAnalysis();
    setMode((prev) => (prev === "local" ? "combined" : "local"));
  }

  async function handleFileChange(file: File | undefined) {
    if (!file) return;
    invalidateAnalysis();
    ocrAbortRef.current?.abort();

    const basic = validateScreenshotBasics(file);
    if (!basic.ok) {
      setOcr({
        status: "error",
        progress: 0,
        statusLabel: "",
        fileName: file.name,
        message: basic.message,
      });
      return;
    }

    const controller = new AbortController();
    ocrAbortRef.current = controller;
    setSample("");
    setOcr({
      status: "running",
      progress: 5,
      statusLabel: "Odczytywanie obrazu…",
      fileName: file.name,
    });

    try {
      const ocrRunner = mode === "local" ? runBrowserOcr : runServerOcr;
      const parsed = await ocrRunner(
        file,
        (progress, statusLabel) => {
          if (controller.signal.aborted) return;
          setOcr((prev) => ({
            ...prev,
            status: "running",
            progress,
            statusLabel,
          }));
        },
        controller.signal,
      );

      if (controller.signal.aborted) return;

      if (parsed.quality === "unreadable") {
        setOcr({
          status: "error",
          progress: 100,
          statusLabel: "",
          fileName: file.name,
          quality: "unreadable",
          confidence: parsed.confidence,
          message: parsed.warning,
        });
        return;
      }

      setMail({
        displayName: parsed.fields.displayName,
        emailAddress: parsed.fields.emailAddress,
        subject: parsed.fields.subject,
        body: parsed.fields.body,
      });

      setOcr({
        status: "done",
        progress: 100,
        statusLabel: "Tekst został wpisany do pól poniżej.",
        fileName: file.name,
        quality: parsed.quality,
        confidence: parsed.confidence,
        detectedLinksCount: parsed.detectedLinksCount,
        message:
          parsed.warning ??
          "Tekst został wpisany do pól poniżej. Sprawdź go i kliknij „Analizuj maila”.",
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Nie udało się odczytać tekstu z obrazu. Spróbuj wyraźniejszy zrzut PNG/JPG lub wklej tekst ręcznie.";
      setOcr({
        status: "error",
        progress: 0,
        statusLabel: "",
        fileName: file.name,
        message,
      });
    }
  }

  async function requestModelAnalysis(
    snapshot: MailFormState,
    requestId: number,
  ) {
    const controller = new AbortController();
    apiAbortRef.current = controller;
    setModel({ kind: "pending" });

    try {
      const apiUrl = `${import.meta.env.BASE_URL}api/analyze`;
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: snapshot.subject,
          body: snapshot.body,
        }),
        cache: "no-store",
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(45_000),
        ]),
      });

      if (controller.signal.aborted || requestIdRef.current !== requestId) {
        return;
      }

      if (!response.ok) {
        let code = "";
        try {
          const payload = (await response.json()) as { error?: unknown };
          if (typeof payload.error === "string") code = payload.error;
        } catch {
          // ignore JSON parse failure on error body
        }
        setModel({
          kind: "error",
          message:
            API_ERROR_MESSAGES[code] ??
            "Analiza AI jest chwilowo niedostępna — pokazujemy ocenę lokalną.",
        });
        return;
      }

      const result = parseModel(await response.json());
      if (controller.signal.aborted || requestIdRef.current !== requestId) {
        return;
      }
      setModel({ kind: "ready", data: result });
    } catch {
      if (controller.signal.aborted || requestIdRef.current !== requestId) {
        return;
      }
      setModel({
        kind: "error",
        message:
          "Analiza AI jest chwilowo niedostępna — pokazujemy ocenę lokalną.",
      });
    }
  }

  function runAnalysis() {
    invalidateAnalysis();

    const resolved = resolveSenderFields(mail.displayName, mail.emailAddress);
    const snapshot: MailFormState = {
      displayName: resolved.displayName,
      emailAddress: resolved.emailAddress,
      subject: mail.subject,
      body: mail.body,
    };

    const currentRequestId = requestIdRef.current;
    setAnalyzedMail(snapshot);

    requestAnimationFrame(() =>
      outputRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }),
    );

    if (mode === "local") {
      setModel({ kind: "local", reason: "user_choice" });
      return;
    }

    if (!snapshot.body.trim()) {
      setModel({ kind: "local", reason: "empty_body" });
      return;
    }

    void requestModelAnalysis(snapshot, currentRequestId);
  }

  const hasAnyInput = Boolean(
    mail.displayName.trim() ||
      mail.emailAddress.trim() ||
      mail.subject.trim() ||
      mail.body.trim(),
  );

  const report = useMemo(() => {
    if (!analyzedMail) return null;
    return analyzeMail({
      displayName: analyzedMail.displayName,
      emailAddress: analyzedMail.emailAddress,
      subject: analyzedMail.subject,
      body: analyzedMail.body,
      modelScores: model?.kind === "ready" ? model.data.scores : undefined,
    });
  }, [analyzedMail, model]);

  return (
    <div className="mail-grid">
      <div className="mail-left-column">
        <Card>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!hasAnyInput || !privacyAccepted || ocr.status === "running") return;
              runAnalysis();
            }}
            noValidate
          >
          {/* Odczyt ze zrzutu ekranu (OCR) */}
          <div className="mail-ocr-box" data-testid="ocr-upload-box">
            <div className="mail-ocr-head">
              <div className="mail-ocr-copy">
                <label htmlFor={fileInputId} className="mail-ocr-title">
                  <ImageUp size={16} aria-hidden="true" /> Odczytaj ze zrzutu ekranu
                </label>
                <span className="mail-ocr-sub">PNG lub JPG — tekst wpisze się do pól poniżej</span>
              </div>
              <label
                htmlFor={fileInputId}
                className={`button button-secondary button-small mail-upload-trigger${ocr.status === "running" ? " is-disabled" : ""}`}
              >
                Wybierz zrzut
              </label>
              <input
                ref={fileInputRef}
                id={fileInputId}
                type="file"
                accept="image/png,image/jpeg,.png,.jpg,.jpeg"
                className="sr-only"
                disabled={ocr.status === "running"}
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  void handleFileChange(chosen);
                }}
                data-testid="input-ocr-file"
              />
            </div>

            {ocr.status === "running" && (
              <div
                className="mail-ocr-progress"
                role="status"
                aria-live="polite"
                data-testid="ocr-progress"
              >
                <div className="mail-ocr-progress-row">
                  <span>
                    {ocr.statusLabel} ({ocr.progress}%)
                  </span>
                  <button
                    type="button"
                    className="mail-text-link"
                    onClick={cancelOcr}
                    data-testid="button-cancel-ocr"
                  >
                    <X size={13} aria-hidden="true" /> Anuluj
                  </button>
                </div>
                <ProgressBar
                  value={ocr.progress}
                  label={`Postęp rozpoznawania tekstu ze zrzutu: ${ocr.progress}%`}
                />
              </div>
            )}

            {ocr.status === "done" && (
              <div
                className={`mail-status-banner ${ocr.quality === "low" ? "is-warning" : "is-success"}`}
                role="status"
                data-testid="ocr-done-notice"
              >
                {ocr.quality === "low" ? (
                  <AlertTriangle size={15} aria-hidden="true" />
                ) : (
                  <CheckCircle2 size={15} aria-hidden="true" />
                )}
                <p>
                  <strong>{ocr.fileName}:</strong> {ocr.message}
                </p>
              </div>
            )}

            {ocr.status === "error" && (
              <div
                className="mail-status-banner is-error"
                role="alert"
                data-testid="ocr-error-notice"
              >
                <AlertTriangle size={15} aria-hidden="true" />
                <p>{ocr.message}</p>
              </div>
            )}
          </div>

          <label className="mail-field">
            <span>Przykładowa wiadomość <em className="mail-field-opt">(opcjonalnie)</em></span>
            <select
              value={sample}
              onChange={(e) => selectSample(e.target.value)}
              data-testid="select-sample"
            >
              <option value="">Własna wiadomość</option>
              {samples.map((s, i) => (
                <option key={s.name} value={i}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <div className="mail-sender-grid">
            <label className="mail-field">
              <span>
                {FIELD_LABELS.displayName}{" "}
                <em className="mail-field-opt">(opcjonalnie)</em>
              </span>
              <input
                type="text"
                value={mail.displayName}
                onChange={(e) => updateField("displayName", e.target.value)}
                placeholder="np. PayPal, InPost"
                data-testid="input-display-name"
              />
            </label>
            <label className="mail-field">
              <span>{FIELD_LABELS.emailAddress}</span>
              <input
                type="text"
                value={mail.emailAddress}
                onChange={(e) => updateField("emailAddress", e.target.value)}
                placeholder="np. adres@firma.pl"
                data-testid="input-email-address"
              />
            </label>
          </div>

          <label className="mail-field">
            <span>{FIELD_LABELS.subject}</span>
            <input
              type="text"
              value={mail.subject}
              onChange={(e) => updateField("subject", e.target.value)}
              placeholder="Temat wiadomości"
              data-testid="input-subject"
            />
          </label>

          <label className="mail-field">
            <span>{FIELD_LABELS.body}</span>
            <textarea
              rows={5}
              value={mail.body}
              onChange={(e) => updateField("body", e.target.value)}
              placeholder="Wklej treść wiadomości oraz widoczne linki…"
              data-testid="input-body"
            />
          </label>

          {/* Kompaktowy przełącznik trybu lokalnego */}
          <div className="mail-mode-row">
            <div className="mail-mode-copy" id={localModeLabelId}>
              <Lock size={14} aria-hidden="true" />
              <span>
                <strong>Tryb tylko lokalny</strong>
                <small> — bez wysyłania treści na serwer</small>
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={mode === "local"}
              aria-labelledby={localModeLabelId}
              className={`mail-switch${mode === "local" ? " is-on" : ""}`}
              onClick={toggleLocalMode}
              data-testid="switch-local-mode"
            >
              <span className="mail-switch-thumb" aria-hidden="true" />
            </button>
          </div>

          {/* Jednowierszowa zgoda na politykę prywatności */}
          <div
            className={`mail-privacy-row${privacyAccepted ? " is-accepted" : ""}`}
            data-testid="privacy-notice"
          >
            <button
              type="button"
              role="checkbox"
              aria-checked={privacyAccepted}
              className={`mail-privacy-check-btn${privacyAccepted ? " is-accepted" : ""}`}
              onClick={() => setPrivacyAccepted((prev) => !prev)}
              data-testid="button-accept-privacy"
            >
              <span className="mail-privacy-box-icon" aria-hidden="true">
                {privacyAccepted && <Check size={13} strokeWidth={3} />}
              </span>
              <span>
                Akceptuję politykę prywatności <small>(dane nie są zapisywane)</small>
              </span>
            </button>

            <button
              type="button"
              className="mail-text-link"
              onClick={() => setPrivacyModalOpen(true)}
              data-testid="button-open-privacy-policy"
            >
              Zasady
            </button>
          </div>

          <div className="mail-form-actions">
            <Button
              type="submit"
              disabled={
                model?.kind === "pending" ||
                ocr.status === "running" ||
                !hasAnyInput ||
                !privacyAccepted
              }
              title={
                !privacyAccepted
                  ? "Najpierw zaakceptuj politykę prywatności"
                  : undefined
              }
              data-testid="button-analyze-mail"
            >
              {model?.kind === "pending" ? (
                <>
                  <LoaderCircle size={16} className="mail-spin" aria-hidden="true" />{" "}
                  Analizuję…
                </>
              ) : (
                <>
                  <ScanSearch size={16} aria-hidden="true" /> Analizuj maila
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="quiet"
              onClick={clearAll}
              data-testid="button-clear-mail"
            >
              <Trash2 size={15} aria-hidden="true" /> Wyczyść
            </Button>
          </div>
        </form>
        </Card>

        {report && model && analyzedMail && (
          <AnalysisSupplement
            report={report}
            analyzedMail={analyzedMail}
            activeSignalId={activeSignalId}
            detailsOpen={detailsOpen}
            onToggleDetails={() => setDetailsOpen((prev) => !prev)}
          />
        )}
      </div>

      <div ref={outputRef}>
        <Card>
          {report && model && analyzedMail ? (
            <Report
              report={report}
              model={model}
              activeSignalId={activeSignalId}
              onSelectSignal={handleSelectSignal}
              onRetryModel={
                mode === "combined" && analyzedMail.body.trim()
                  ? () => {
                      const retryId = ++requestIdRef.current;
                      void requestModelAnalysis(analyzedMail, retryId);
                    }
                  : undefined
              }
            />
          ) : (
            <div className="mail-empty" data-testid="mail-report-empty">
              <Mail size={36} aria-hidden="true" />
              <h3>Wynik pojawi się tutaj</h3>
              <p>
                Wklej wiadomość, wybierz przykład lub wgraj zrzut ekranu, a potem
                kliknij „Analizuj maila”.
              </p>
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={privacyModalOpen}
        onClose={() => setPrivacyModalOpen(false)}
        title="Polityka prywatności PhishGuard"
      >
        <div className="mail-privacy-modal-body">
          <p>
            <strong>Nie pobieramy danych osobowych i nigdzie ich nie zapisujemy.</strong>
          </p>
          <ul>
            <li>
              Nie zbieramy imion, adresów e-mail użytkowników, haseł ani żadnych
              innych danych osobowych.
            </li>
            <li>
              Treść wklejonej wiadomości oraz zrzuty ekranu są przetwarzane
              wyłącznie jednorazowo na potrzeby analizy i nie są archiwizowane ani
              przekazywane podmiotom trzecim.
            </li>
            <li>
              W trybie tylko lokalnym wszystko odbywa się w Twojej przeglądarce —
              po wyczyszczeniu formularza lub zamknięciu karty dane znikają.
            </li>
          </ul>
        </div>
      </Modal>
    </div>
  );
}
