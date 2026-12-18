import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  analyzeMail,
  type MailAnalysis,
  type MailField,
  type MailSignal,
  type TextHighlight,
} from "@workspace/mail-safety";
import {
  AlertTriangle,
  CheckCircle2,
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

const MODEL_CLASSES = {
  legitimate: "Prawidłowa",
  spam: "Spam",
  fraud: "Oszustwo",
} as const;

type Scores = Record<keyof typeof MODEL_CLASSES, number>;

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

const RISK_LEVEL_LABELS = {
  low: "niskie",
  medium: "średnie",
  high: "wysokie",
} as const;

const API_ERROR_MESSAGES: Record<string, string> = {
  invalid_request:
    "Serwer nie mógł przyjąć treści wiadomości do oceny modelem. Pokazujemy analizę wyłącznie regułami lokalnymi.",
  input_too_large:
    "Wiadomość przekracza limit rozmiaru modelu (48 KB). Pokazujemy analizę wyłącznie regułami lokalnymi.",
  model_unavailable:
    "Model Horizon Labs jest chwilowo niedostępny. Pokazujemy analizę wyłącznie regułami lokalnymi.",
  overloaded:
    "Model przetwarza teraz inne zapytanie. Pokazujemy analizę wyłącznie regułami lokalnymi — możesz ponowić próbę za chwilę.",
  analysis_timeout:
    "Model nie odpowiedział w wymaganym czasie. Pokazujemy analizę wyłącznie regułami lokalnymi.",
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

function formatPercent(value: number): string {
  return value.toLocaleString("pl-PL", {
    style: "percent",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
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
        <strong>Podgląd wiadomości (wyłącznie nieaktywny tekst)</strong>
        <span>Linki i HTML są unieszkodliwione — nic się nie uruchomi.</span>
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
  analyzedMail,
  onRetryModel,
}: {
  report: MailAnalysis;
  model: ModelState;
  analyzedMail: MailFormState;
  onRetryModel?: () => void;
}) {
  const [activeSignalId, setActiveSignalId] = useState<string | null>(null);
  const riskPercent =
    report.risk.level === "high"
      ? Math.max(report.risk.score, 78)
      : report.risk.level === "medium"
        ? Math.max(report.risk.score, 48)
        : Math.max(report.risk.score, 16);

  const modelExplanation = useMemo(() => {
    if (model.kind !== "ready") {
      return "Model nie uczestniczył w tej ocenie — poziom ryzyka wynika wyłącznie z lokalnych reguł.";
    }
    const { fraud, spam, legitimate } = model.data.scores;
    if (report.risk.modelFraudLevel === "high") {
      return `Ocena modelu: wysokie prawdopodobieństwo oszustwa (fraud: ${formatPercent(fraud)}, spam: ${formatPercent(spam)}, legitimate: ${formatPercent(legitimate)}). Model może podnieść poziom ryzyka, ale nigdy nie obniża ostrzeżeń wykrytych przez reguły.`;
    }
    if (report.risk.modelFraudLevel === "medium") {
      return `Ocena modelu: podwyższone prawdopodobieństwo oszustwa (fraud: ${formatPercent(fraud)}, spam: ${formatPercent(spam)}, legitimate: ${formatPercent(legitimate)}). Ocena tekstu uzupełnia obserwacje reguł.`;
    }
    return `Ocena modelu: niski wynik fraud (${formatPercent(fraud)}; spam: ${formatPercent(spam)}, legitimate: ${formatPercent(legitimate)}). Model bada tylko treść — nie weryfikuje nadawcy, domen ani prawdziwego celu linków i nie unieważnia ostrzeżeń reguł.`;
  }, [model, report.risk.modelFraudLevel]);

  const rulesExplanation = useMemo(() => {
    if (report.signals.length === 0) {
      return "Obserwacje reguł lokalnych: nie wykryto znanych wzorców ostrzegawczych w podanym tekście i domenach. Brak sygnałów nie oznacza potwierdzenia autentyczności ani bezpieczeństwa wiadomości.";
    }
    return `Obserwacje reguł lokalnych: wykryto ${report.signals.length} ${report.signals.length === 1 ? "sygnał ostrzegawczy" : report.signals.length < 5 ? "sygnały ostrzegawcze" : "sygnałów ostrzegawczych"} w analizowanych polach (ocena reguł: ${report.risk.ruleScore}/100).`;
  }, [report.signals.length, report.risk.ruleScore]);

  return (
    <div className="mail-report" data-testid="mail-report">
      {/* 1. Otwarty blok „Surowy wynik modelu” */}
      <section
        className="mail-model-section"
        aria-labelledby="raw-model-heading"
        data-testid="raw-model-section"
      >
        <h3 id="raw-model-heading">
          <ScanSearch size={21} aria-hidden="true" /> Surowy wynik modelu
        </h3>

        <div role="status" aria-live="polite">
          {model.kind === "pending" && (
            <div className="mail-status-banner is-info" data-testid="model-status-pending">
              <LoaderCircle size={18} className="mail-spin" aria-hidden="true" />
              <p>
                Model Horizon Labs analizuje temat i treść… Poniżej widzisz już
                wynik lokalnych reguł.
              </p>
            </div>
          )}

          {model.kind === "local" && (
            <div className="mail-status-banner is-neutral" data-testid="model-status-local">
              <Lock size={18} aria-hidden="true" />
              <p>
                {model.reason === "empty_body"
                  ? "Analiza wyłącznie regułami lokalnymi — model wymaga uzupełnionej treści wiadomości."
                  : "Analiza wyłącznie regułami lokalnymi — model Horizon Labs został pominięty zgodnie z Twoim wyborem."}
              </p>
            </div>
          )}

          {model.kind === "error" && (
            <div className="mail-status-banner is-warning" data-testid="model-status-error">
              <AlertTriangle size={18} aria-hidden="true" />
              <div className="mail-status-body">
                <p>{model.message}</p>
                {onRetryModel && (
                  <Button
                    type="button"
                    size="small"
                    variant="secondary"
                    onClick={onRetryModel}
                    data-testid="button-retry-model"
                  >
                    <RefreshCw size={15} aria-hidden="true" /> Ponów analizę modelem
                  </Button>
                )}
              </div>
            </div>
          )}

          {model.kind === "ready" && (
            <div data-testid="model-scores-ready">
              <div className="mail-scores" aria-label="Trzy surowe oceny modelu">
                {(Object.keys(MODEL_CLASSES) as (keyof Scores)[]).map((k) => (
                  <div
                    key={k}
                    className={`mail-score-card${k === "fraud" ? " is-fraud" : ""}`}
                    data-testid={`mail-score-${k}`}
                  >
                    <span className="mail-score-pl">{MODEL_CLASSES[k]}</span>
                    <strong>{formatPercent(model.data.scores[k])}</strong>
                    <small className="mail-score-key">{k}</small>
                    <code className="mail-raw-score">
                      {model.data.scores[k].toFixed(6)}
                    </code>
                  </div>
                ))}
              </div>
              <p className="mail-model-meta">
                Model: {model.data.modelId ?? "Horizon-Labs/phishing-scam-detector-base"}
                {model.data.evaluatedTokens !== undefined &&
                model.data.inputTokens !== undefined
                  ? ` · Ocenione tokeny: ${model.data.evaluatedTokens} z ${model.data.inputTokens}`
                  : ""}
              </p>
              {model.data.truncated && (
                <div
                  className="mail-status-banner is-info"
                  data-testid="model-truncated-notice"
                >
                  <Info size={17} aria-hidden="true" />
                  <p>
                    Wiadomość przekroczyła okno modelu (384 tokeny) — model
                    ocenił tylko jej początek. Reguły lokalne przeanalizowały
                    cały tekst.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 2. Kolorowy pasek, słowny poziom ryzyka i uzasadnienie */}
      <section
        className="mail-risk-section"
        aria-labelledby="risk-level-heading"
        data-testid="risk-summary-section"
      >
        <div className={`mail-risk-card is-${report.risk.level}`}>
          <div className="mail-risk-head">
            <h4 id="risk-level-heading" data-testid="risk-level-label">
              Poziom ryzyka: <span>{RISK_LEVEL_LABELS[report.risk.level]}</span>
            </h4>
            <span className={`mail-risk-pill is-${report.risk.level}`}>
              {RISK_LEVEL_LABELS[report.risk.level]}
            </span>
          </div>
          <div
            className="mail-risk-bar"
            role="progressbar"
            aria-label={`Wskaźnik ryzyka: ${RISK_LEVEL_LABELS[report.risk.level]}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={riskPercent}
          >
            <span
              className={`mail-risk-fill is-${report.risk.level}`}
              style={{ width: `${riskPercent}%` }}
            />
          </div>
          <div className="mail-rationale">
            <p>
              <strong>Ocena modelu:</strong> {modelExplanation.replace(/^Ocena modelu:\s*/i, "")}
            </p>
            <p>
              <strong>Obserwacje lokalnych reguł:</strong>{" "}
              {rulesExplanation.replace(/^Obserwacje reguł lokalnych:\s*/i, "")}
            </p>
          </div>
        </div>
      </section>

      {/* 3. Lista sygnałów powiązana z podświetlonymi fragmentami wiadomości */}
      <section
        className="mail-signals-section"
        aria-labelledby="signals-heading"
        data-testid="signals-section"
      >
        <h3 id="signals-heading">
          <ShieldAlert size={20} aria-hidden="true" /> Wykryte sygnały (
          {report.signals.length})
        </h3>
        {!report.signals.length ? (
          <p className="mail-empty-signals" data-testid="no-signals-note">
            Reguły nie wykryły znanych sygnałów ostrzegawczych. Pamiętaj, że brak
            sygnałów nie potwierdza autentyczności wiadomości — nadal warto
            sprawdzić nadawcę i cel prośby.
          </p>
        ) : (
          <>
            <p className="mail-signals-hint">
              Kliknij wybrany sygnał, aby wyróżnić pasujące fragmenty w podglądzie
              poniżej.
            </p>
            <ul className="mail-signal-list">
              {report.signals.map((signal) => {
                const isSelected = activeSignalId === signal.id;
                return (
                  <li key={signal.id}>
                    <button
                      type="button"
                      className={`mail-signal-item is-${signal.severity}${isSelected ? " is-selected" : ""}`}
                      aria-pressed={isSelected}
                      onClick={() =>
                        setActiveSignalId(isSelected ? null : signal.id)
                      }
                      data-testid={`signal-item-${signal.id}`}
                    >
                      <div className="mail-signal-top">
                        <strong>{signal.title}</strong>
                        <span className={`mail-severity-tag is-${signal.severity}`}>
                          {signal.evidence === "strong-indicator"
                            ? "Mocna przesłanka"
                            : "Sygnał ostrożności"}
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
          </>
        )}

        <PlainTextPreview
          mail={analyzedMail}
          signals={report.signals}
          activeSignalId={activeSignalId}
        />

        {report.domains.length > 0 && (
          <div className="mail-domains-block">
            <h4>
              <Globe size={18} aria-hidden="true" /> Wykryte domeny (
              {report.domains.length})
            </h4>
            {report.domains.map(({ details: d, field, brandMatch: b }) => (
              <div key={`${field}-${d.host}`} className="mail-row">
                <strong>{d.host}</strong> · {FIELD_LABELS[field]}
                <p>
                  Domena rejestrowalna: {d.registrableDomain ?? "nieustalona"}
                  {b &&
                    ` · ${b.brand}: ${
                      b.kind === "official"
                        ? "oficjalna domena wzorcowa"
                        : b.kind === "lookalike"
                          ? "podobna pisownia (ryzyko podszywania się)"
                          : "nazwa marki w innej domenie"
                    }`}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Co zrobić teraz */}
      <section
        className="mail-actions-guide"
        aria-labelledby="what-to-do-heading"
        data-testid="what-to-do-section"
      >
        <h3 id="what-to-do-heading">
          <CheckCircle2 size={20} aria-hidden="true" /> Co zrobić teraz
        </h3>
        <ul className="mail-checklist">
          <li>
            <strong>Nie klikaj i nie pobieraj:</strong> nie otwieraj linków,
            przycisków ani załączników z wiadomości, dopóki nie potwierdzisz jej
            autentyczności.
          </li>
          <li>
            <strong>Zweryfikuj niezależnym kanałem:</strong> wejdź na oficjalną
            stronę banku, firmy lub instytucji, wpisując adres ręcznie w
            przeglądarce, albo zadzwoń na sprawdzony numer telefonu.
          </li>
          <li>
            <strong>Zgłoś i usuń podejrzanego maila:</strong> oznacz wiadomość
            jako phishing lub spam w programie pocztowym (możesz ją także zgłosić
            do zespołu bezpieczeństwa lub CERT Polska), a następnie ją usuń.
          </li>
          <li>
            <strong>Jeśli już kliknąłeś lub podałeś dane:</strong> natychmiast
            zmień hasło, logując się wyłącznie przez oficjalną stronę usługi
            (zmień je też wszędzie tam, gdzie było używane), włącz weryfikację
            dwuetapową, a w przypadku podania danych płatniczych lub
            bankowości od razu skontaktuj się z bankiem.
          </li>
        </ul>
      </section>

      {/* 5. Wyraźne ostrzeżenie */}
      <p className="mail-note" role="note" data-testid="safety-disclaimer">
        <ShieldCheck size={17} aria-hidden="true" />
        <strong>Wynik jest wskazówką, nie gwarancją bezpieczeństwa.</strong>
      </p>
    </div>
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
  const modeGroupId = useId();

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
      statusLabel: "Sprawdzanie obrazu…",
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

      // Put recognized text directly into the corresponding editable text fields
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
          "Rozpoznany tekst uzupełnił pola formularza. Sprawdź i popraw dane (w tym widoczne linki), a następnie kliknij „Analizuj maila”.",
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Nie udało się odczytać tekstu z tego obrazu. Spróbuj wgrać wyraźniejszy zrzut PNG/JPG lub wklej tekst ręcznie.";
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
            "Nie udało się połączyć z modelem Horizon Labs. Pokazujemy analizę wyłącznie regułami lokalnymi.",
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
          "Model Horizon Labs jest niedostępny lub przekroczył czas odpowiedzi. Pokazujemy analizę wyłącznie regułami lokalnymi.",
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
      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!hasAnyInput || !privacyAccepted || ocr.status === "running") return;
            runAnalysis();
          }}
          noValidate
        >
          {/* Wybór trybu działania (OCR + analiza) */}
          <fieldset className="mail-mode-fieldset" aria-labelledby={modeGroupId}>
            <legend id={modeGroupId}>Tryb działania</legend>
            <div className="mail-mode-options">
              <label
                className={`mail-mode-option${mode === "combined" ? " is-active" : ""}`}
              >
                <input
                  type="radio"
                  name="analysis-mode"
                  value="combined"
                  checked={mode === "combined"}
                  onChange={() => {
                    invalidateAnalysis();
                    setMode("combined");
                  }}
                  data-testid="radio-mode-combined"
                />
                <span>
                  <span className="mail-mode-heading">
                    <strong>Serwer + model Horizon Labs</strong>
                    <em className="mail-mode-badge">Dokładniejsze wyniki</em>
                  </span>
                  <small>
                    Szybszy, dokładniejszy OCR na serwerze (bez pobierania
                    słowników) i pełna analiza treści modelem.
                  </small>
                </span>
              </label>
              <label
                className={`mail-mode-option${mode === "local" ? " is-active" : ""}`}
              >
                <input
                  type="radio"
                  name="analysis-mode"
                  value="local"
                  checked={mode === "local"}
                  onChange={() => {
                    invalidateAnalysis();
                    setMode("local");
                  }}
                  data-testid="radio-mode-local"
                />
                <span>
                  <span className="mail-mode-heading">
                    <strong>Tylko lokalnie w przeglądarce</strong>
                  </span>
                  <small>
                    Lokalny OCR (pobiera słowniki przy 1. użyciu) i wyłącznie
                    lokalne reguły — bez modelu i bez wysyłania danych.
                  </small>
                </span>
              </label>
            </div>
          </fieldset>

          {/* Odczyt ze zrzutu ekranu (OCR) */}
          <div className="mail-ocr-box" data-testid="ocr-upload-box">
            <div className="mail-ocr-head">
              <div>
                <label htmlFor={fileInputId} className="mail-ocr-title">
                  <ImageUp size={18} aria-hidden="true" /> Odczytaj tekst ze
                  zrzutu ekranu (PNG / JPG)
                </label>
                <p className="mail-ocr-sub">
                  {mode === "local"
                    ? "Lokalny OCR w przeglądarce (polski i angielski) wpisze tekst wprost do pól poniżej. Obraz nie opuszcza urządzenia."
                    : "Dokładniejszy OCR na serwerze (poprawa kontrastu i obsługa ciemnego motywu, bez pobierania słowników) wpisze tekst wprost do pól poniżej. Obraz nie jest zapisywany."}
                </p>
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
                    className="mail-link-button"
                    onClick={cancelOcr}
                    data-testid="button-cancel-ocr"
                  >
                    <X size={14} aria-hidden="true" /> Anuluj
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
                  <AlertTriangle size={17} aria-hidden="true" />
                ) : (
                  <CheckCircle2 size={17} aria-hidden="true" />
                )}
                <p>
                  <strong>{ocr.fileName}:</strong> {ocr.message}
                  {typeof ocr.detectedLinksCount === "number" &&
                  ocr.detectedLinksCount > 0
                    ? ` Rozpoznano widoczne linki (${ocr.detectedLinksCount}) — możesz je poprawić w polu treści przed analizą.`
                    : ""}
                </p>
              </div>
            )}

            {ocr.status === "error" && (
              <div
                className="mail-status-banner is-error"
                role="alert"
                data-testid="ocr-error-notice"
              >
                <AlertTriangle size={17} aria-hidden="true" />
                <p>{ocr.message}</p>
              </div>
            )}

            <p className="mail-ocr-limit">
              Ograniczenia zrzutu: OCR widzi wyłącznie tekst widoczny na
              obrazku — nie sprawdza ukrytych adresów docelowych pod przyciskami
              (np. „Zaloguj się”) ani zawartości załączników.
            </p>
          </div>

          <label>
            Przykładowa wiadomość (opcjonalnie)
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
            <label>
              {FIELD_LABELS.displayName}{" "}
              <span className="mail-field-opt">(opcjonalnie)</span>
              <input
                type="text"
                value={mail.displayName}
                onChange={(e) => updateField("displayName", e.target.value)}
                placeholder="np. PayPal, InPost"
                data-testid="input-display-name"
              />
            </label>
            <label>
              {FIELD_LABELS.emailAddress}
              <input
                type="text"
                value={mail.emailAddress}
                onChange={(e) => updateField("emailAddress", e.target.value)}
                placeholder="np. adres@firma.pl lub Nazwa <adres>"
                data-testid="input-email-address"
              />
            </label>
          </div>

          <label>
            {FIELD_LABELS.subject}
            <input
              type="text"
              value={mail.subject}
              onChange={(e) => updateField("subject", e.target.value)}
              placeholder="Temat wiadomości"
              data-testid="input-subject"
            />
          </label>

          <label>
            {FIELD_LABELS.body}
            <textarea
              rows={6}
              value={mail.body}
              onChange={(e) => updateField("body", e.target.value)}
              placeholder="Wklej treść wiadomości oraz widoczne adresy linków…"
              data-testid="input-body"
            />
          </label>

          {/* Informacja i akceptacja polityki prywatności przed analizą */}
          <div
            className={`mail-privacy-box${privacyAccepted ? " is-accepted" : ""}`}
            data-testid="privacy-notice"
          >
            <div className="mail-privacy-summary">
              <Lock size={17} aria-hidden="true" />
              <p>
                <strong>Polityka prywatności:</strong> Nie pobieramy żadnych
                danych osobowych i nigdzie ich nie zapisujemy.{" "}
                {mode === "local"
                  ? "W trybie lokalnym wszystko zostaje wyłącznie w Twojej przeglądarce."
                  : "Treść wiadomości i zrzut ekranu są przetwarzane wyłącznie jednorazowo na potrzeby analizy i nigdy nie są nigdzie zapisywane."}
              </p>
            </div>

            <div className="mail-privacy-consent-row">
              <button
                type="button"
                role="checkbox"
                aria-checked={privacyAccepted}
                className={`mail-privacy-accept-btn${privacyAccepted ? " is-accepted" : ""}`}
                onClick={() => setPrivacyAccepted((prev) => !prev)}
                data-testid="button-accept-privacy"
              >
                <span className="mail-privacy-check" aria-hidden="true">
                  {privacyAccepted && <CheckCircle2 size={15} />}
                </span>
                <span>
                  {privacyAccepted
                    ? "Zaakceptowano politykę prywatności"
                    : "Akceptuję politykę prywatności"}
                </span>
              </button>

              <button
                type="button"
                className="mail-link-button"
                onClick={() => setPrivacyModalOpen(true)}
                data-testid="button-open-privacy-policy"
              >
                Zobacz zasady
              </button>
            </div>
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
                  <LoaderCircle size={18} className="mail-spin" aria-hidden="true" />{" "}
                  Analizuję…
                </>
              ) : (
                <>
                  <ScanSearch size={18} aria-hidden="true" /> Analizuj maila
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="quiet"
              onClick={clearAll}
              data-testid="button-clear-mail"
            >
              <Trash2 size={16} aria-hidden="true" /> Wyczyść
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="small"
              disabled
              aria-disabled="true"
              title="Integracja ze skrzynką pocztową będzie dostępna w kolejnym etapie"
              data-testid="button-connect-inbox-soon"
            >
              Wkrótce: połącz skrzynkę
            </Button>
          </div>
        </form>
      </Card>

      <div ref={outputRef}>
        <Card>
          {report && model && analyzedMail ? (
            <Report
              report={report}
              model={model}
              analyzedMail={analyzedMail}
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
              <Mail size={42} aria-hidden="true" />
              <h3>Tu zobaczysz wynik analizy</h3>
              <p>
                Wklej treść wiadomości lub odczytaj ją ze zrzutu ekranu, popraw
                pola w razie potrzeby i kliknij „Analizuj maila”. Zobaczysz
                surowy wynik modelu, poziom ryzyka, podświetlone przesłanki oraz
                wskazówki, co zrobić dalej.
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
              Treść wklejonej wiadomości oraz zrzuty ekranu nie są nigdzie
              zapisywane, archiwizowane ani przekazywane podmiotom trzecim.
            </li>
            <li>
              Analiza działa wyłącznie doraźnie na Twoje żądanie — po zamknięciu
              lub wyczyszczeniu formularza dane znikają.
            </li>
          </ul>
        </div>
      </Modal>
    </div>
  );
}
