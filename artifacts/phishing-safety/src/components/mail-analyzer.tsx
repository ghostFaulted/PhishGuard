import { useEffect, useRef, useState } from "react";
import { analyzeMail, type MailAnalysis } from "@workspace/mail-safety";
import { Globe, ScanSearch, Mail, ShieldCheck } from "lucide-react";
import { Card, Button } from "./phishguard-ui";
import "./mail-analyzer.css";

const labels = {
  displayName: "Nazwa nadawcy",
  emailAddress: "Adres nadawcy",
  subject: "Temat",
  body: "Treść wiadomości",
};
const blank = { displayName: "", emailAddress: "", subject: "", body: "" };
// Horizon-Labs/phishing-scam-detector-base @ a2fb6db407da057a977e2c669e31c11184120f0f
// ONNX q8, softmax(logits) for subject + "\n\n" + body, max 384 tokens.
export const samples = [
  {
    name: "PayPal — podobna domena",
    displayName: "PayPal",
    emailAddress: "info@paypa1.example",
    subject: "Powiadomienie o koncie",
    body: "Drogi Kliencie,\n\nPrzykładowa wiadomość o zmianach na koncie. Adres widoczny w wiadomości: http://paypa1.example/konto",
    scores: {
      legitimate: 0.5442218137969549,
      spam: 0.043948178143455065,
      fraud: 0.4118300080595901,
    },
  },
  {
    name: "Amazon — myląca subdomena",
    displayName: "Amazon",
    emailAddress: "kontakt@sklep.example",
    subject: "Status przesyłki",
    body: "Aktualny status zamówienia: https://arnazon.sklep.example/paczka",
    scores: {
      legitimate: 0.7615691795338765,
      spam: 0.13217070795369082,
      fraud: 0.10626011251243284,
    },
  },
  {
    name: "Faktura — dokument z makrami",
    displayName: "Rozliczenia",
    emailAddress: "biuro@firma.example",
    subject: "Faktura za listopad",
    body: "Szanowny Kliencie,\n\nW załączniku przesyłamy plik faktura.xlsm. Włącz makra, aby wyświetlić zestawienie.",
    scores: {
      legitimate: 0.9072101523573195,
      spam: 0.03427771573300934,
      fraud: 0.05851213190967104,
    },
  },
  {
    name: "Reklama — skrócony link",
    displayName: "Klub zakupowy",
    emailAddress: "oferty@klub.example",
    subject: "Wyprzedaż! 70% rabatu",
    body: "Tylko dziś! Sprawdź promocje w naszym katalogu: https://bit.ly/przyklad-testowy",
    scores: {
      legitimate: 0.010486101335042125,
      spam: 0.9545327174918532,
      fraud: 0.03498118117310471,
    },
  },
  {
    name: "InPost — oficjalna domena",
    displayName: "InPost",
    emailAddress: "kontakt@inpost.pl",
    subject: "Przesyłka odebrana",
    body: "Dzień dobry,\n\nPotwierdzamy odbiór paczki. Dziękujemy za skorzystanie z naszych usług.\nhttps://inpost.pl",
    scores: {
      legitimate: 0.8441079821590541,
      spam: 0.025137019568166576,
      fraud: 0.1307549982727794,
    },
  },
];
const classes = { legitimate: "Prawidłowa", spam: "Spam", fraud: "Oszustwo" };
type Scores = Record<keyof typeof classes, number>;
interface ModelData {
  scores: Scores;
  truncated: boolean;
  modelId?: string;
  modelRevision?: string;
  inputTokens?: number;
  evaluatedTokens?: number;
  example?: boolean;
}
type Model = ModelData | "pending" | "local" | "error";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function parseModel(data: unknown): ModelData {
  if (!isRecord(data)) throw Error("Nieprawidłowe wyniki");
  const rawScores = isRecord(data.scores) ? data.scores : data;
  const legitimate = rawScores.legitimate;
  const spam = rawScores.spam;
  const fraud = rawScores.fraud;
  if (
    typeof legitimate !== "number" ||
    typeof spam !== "number" ||
    typeof fraud !== "number" ||
    ![legitimate, spam, fraud].every((v) => Number.isFinite(v) && v >= 0 && v <= 1)
  ) {
    throw Error("Nieprawidłowe wyniki");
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
const levels = { low: "niskie", medium: "średnie", high: "wysokie" };
export function Report({
  report,
  model,
}: {
  report: MailAnalysis;
  model: Model;
}) {
  return (
    <div className="mail-report">
      <h3>
        <ScanSearch size={22} /> Surowy wynik modelu
      </h3>
      <div role="status">
        {typeof model === "string" ? (
          <p>
            {
              {
                pending:
                  "Model analizuje treść… Poniżej widzisz już wyniki lokalne.",
                local: "Analiza wyłącznie lokalna. Model nie oceniał treści.",
                error:
                  "Model jest niedostępny. Pokazujemy tylko wyniki lokalne. Możesz ponowić analizę.",
              }[model]
            }
          </p>
        ) : (
          <>
            <div className="mail-scores">
              {(Object.keys(classes) as (keyof Scores)[]).map((k) => (
                <div key={k}>
                  {classes[k]}
                  <strong>
                    {model.scores[k].toLocaleString("pl-PL", {
                      style: "percent",
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </strong>
                  <small>{k}</small>
                  <code className="mail-raw-score">
                    {model.scores[k].toFixed(6)}
                  </code>
                </div>
              ))}
            </div>
            <details className="mail-row mail-raw-block">
              <summary>Dane surowe z modelu (JSON)</summary>
              <pre>
                {JSON.stringify(
                  {
                    modelId:
                      model.modelId ??
                      "Horizon-Labs/phishing-scam-detector-base",
                    ...(model.modelRevision
                      ? { modelRevision: model.modelRevision }
                      : {}),
                    scores: model.scores,
                    ...(model.inputTokens !== undefined
                      ? { inputTokens: model.inputTokens }
                      : {}),
                    ...(model.evaluatedTokens !== undefined
                      ? { evaluatedTokens: model.evaluatedTokens }
                      : {}),
                    truncated: model.truncated,
                  },
                  null,
                  2,
                )}
              </pre>
            </details>
            {model.example && (
              <p>
                Horizon Labs · Wynik obliczony wcześniej dla tego przykładu.
                Analiza na żywo jest niedostępna.
              </p>
            )}
            {model.truncated && <p>Model ocenił tylko początek wiadomości.</p>}
          </>
        )}
      </div>
      <h4 className={report.risk.level}>Ryzyko: {levels[report.risk.level]}</h4>
      <h3>
        <Globe size={21} /> Wykryte domeny
      </h3>
      {!report.domains.length && <p>Nie rozpoznano domen.</p>}
      {report.domains.map(({ details: d, field, brandMatch: b }) => (
        <div key={field + d.host} className="mail-row">
          <strong>{d.host}</strong> · {labels[field]}
          <p>
            Domena rejestrowalna: {d.registrableDomain ?? "nieustalona"}
            {b &&
              ` · ${b.brand}: ${b.kind === "official" ? "znana domena" : b.kind === "lookalike" ? "podobna pisownia" : "inna domena"}`}
          </p>
        </div>
      ))}
      <h3>
        <ShieldCheck size={21} /> Dodatkowe sygnały ({report.signals.length})
      </h3>
      {!report.signals.length && (
        <p>Reguły nie wykryły sygnałów ostrzegawczych.</p>
      )}
      {report.signals.map((s) => (
        <details className="mail-row" key={s.id}>
          <summary>{s.title}</summary>
          <p>{s.explanation}</p>
          {s.highlights.map((h) => (
            <div key={h.field + h.start}>
              {labels[h.field]}: <mark>{h.text}</mark>
            </div>
          ))}
        </details>
      ))}
      <p className="mail-note">
        Wynik jest wskazówką, nie gwarancją bezpieczeństwa.
      </p>
    </div>
  );
}
export function MailAnalyzer() {
  const [mail, setMail] = useState(blank);
  const [sample, setSample] = useState("");
  const [local, setLocal] = useState(false);
  const [model, setModel] = useState<Model | null>(null);
  const pending = useRef<AbortController | null>(null);
  const output = useRef<HTMLDivElement>(null);
  useEffect(() => () => pending.current?.abort(), []);
  function reset() {
    pending.current?.abort();
    setModel(null);
  }
  function select(value: string) {
    reset();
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
        : blank,
    );
  }
  const hasBody = !!mail.body.trim();
  const hasText = !!(hasBody || mail.subject.trim());
  async function run() {
    reset();
    requestAnimationFrame(() =>
      output.current?.scrollIntoView({ block: "start" }),
    );
    if (local || !hasBody) {
      setModel("local");
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setModel("pending");
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: mail.subject, body: mail.body }),
        cache: "no-store",
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(45000),
        ]),
      });
      if (!response.ok) throw Error();
      const result = parseModel(await response.json());
      if (!controller.signal.aborted) setModel(result);
    } catch {
      if (controller.signal.aborted) return;
      const example = samples.find(
        (s) => s.subject === mail.subject && s.body === mail.body,
      );
      setModel(
        example
          ? { scores: example.scores, truncated: false, example: true }
          : "error",
      );
    }
  }
  return (
    <div className="mail-grid">
      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run();
          }}
        >
          <label>
            Przykładowa wiadomość
            <select value={sample} onChange={(e) => select(e.target.value)}>
              <option value="">Własna wiadomość</option>
              {samples.map((s, i) => (
                <option key={s.name} value={i}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => {
            const props = {
              value: mail[k],
              onChange: (
                e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
              ) => {
                reset();
                setSample("");
                setMail({ ...mail, [k]: e.target.value });
              },
            };
            return (
              <label key={k}>
                {labels[k]}
                {k === "body" ? (
                  <textarea
                    rows={5}
                    placeholder="Wklej treść maila…"
                    {...props}
                  />
                ) : (
                  <input
                    placeholder={
                      {
                        displayName: "Opcjonalnie",
                        emailAddress: "kontakt@firma.pl",
                        subject: "Temat wiadomości",
                      }[k]
                    }
                    {...props}
                  />
                )}
              </label>
            );
          })}
          <label>
            <input
              type="checkbox"
              checked={local}
              onChange={(e) => {
                reset();
                setLocal(e.target.checked);
              }}
            />{" "}
            Tylko lokalne reguły
          </label>
          <p>
            {local
              ? "Wiadomość zostaje w przeglądarce."
              : "Do modelu na serwerze wysyłamy tylko temat i treść. Nadawcę i domeny sprawdzamy lokalnie."}
          </p>
          <div>
            <Button
              type="submit"
              disabled={
                model === "pending" || (!hasText && !mail.emailAddress.trim())
              }
            >
              <ScanSearch size={19} />{" "}
              {model === "pending" ? "Analizuję…" : "Analizuj maila"}
            </Button>
            <Button variant="quiet" onClick={() => select("")}>
              Wyczyść
            </Button>
          </div>
        </form>
      </Card>
      <div ref={output}>
        <Card>
          {model ? (
            <Report
              report={analyzeMail({
                ...mail,
                modelScores:
                  typeof model === "object" ? model.scores : undefined,
              })}
              model={model}
            />
          ) : (
            <div className="mail-empty">
              <Mail size={42} />
              <h3>Tu zobaczysz wyniki</h3>
              <p>
                Po analizie zobaczysz procentowe oceny modelu, domeny nadawcy i
                linków oraz dodatkowe ostrzeżenia.
              </p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
