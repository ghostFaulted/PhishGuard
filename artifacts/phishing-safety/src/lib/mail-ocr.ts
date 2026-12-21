import { tr } from "./i18n";
export const MAX_SCREENSHOT_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg"]);
const ALLOWED_EXTENSIONS = /\.(?:png|jpe?g)$/i;

export type OcrQuality = "good" | "low" | "unreadable";

export interface OcrParsedFields {
  displayName: string;
  emailAddress: string;
  subject: string;
  body: string;
}

export interface OcrParseResult {
  fields: OcrParsedFields;
  confidence: number;
  quality: OcrQuality;
  warning?: string;
  detectedLinksCount: number;
  rawText: string;
}

export interface FileValidationResult {
  ok: boolean;
  message?: string;
}

export function validateScreenshotBasics(file: File): FileValidationResult {
  if (!file) {
    return { ok: false, message: tr("Nie wybrano pliku ze zrzutem ekranu.") };
  }
  const hasAllowedMime = file.type ? ALLOWED_MIME_TYPES.has(file.type) : false;
  const hasAllowedExt = ALLOWED_EXTENSIONS.test(file.name);
  if (!hasAllowedMime && !hasAllowedExt) {
    return {
      ok: false,
      message: tr("Obsługujemy wyłącznie obrazy PNG oraz JPG (JPEG)."),
    };
  }
  if (file.size === 0) {
    return {
      ok: false,
      message: tr("Wybrany plik jest pusty. Wybierz poprawny zrzut ekranu."),
    };
  }
  if (file.size > MAX_SCREENSHOT_BYTES) {
    return {
      ok: false,
      message:
        tr("Plik jest za duży (maksymalnie 10 MB). Zmniejsz lub przytnij zrzut ekranu i spróbuj ponownie."),
    };
  }
  return { ok: true };
}

export async function validateScreenshotSignature(
  file: File,
): Promise<FileValidationResult> {
  const basic = validateScreenshotBasics(file);
  if (!basic.ok) return basic;

  try {
    const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const isPng =
      header.length >= 8 &&
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47 &&
      header[4] === 0x0d &&
      header[5] === 0x0a &&
      header[6] === 0x1a &&
      header[7] === 0x0a;
    const isJpeg =
      header.length >= 3 &&
      header[0] === 0xff &&
      header[1] === 0xd8 &&
      header[2] === 0xff;

    if (!isPng && !isJpeg) {
      return {
        ok: false,
        message:
          tr("Zawartość pliku nie odpowiada formatowi PNG ani JPG. Wybierz poprawny zrzut ekranu."),
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: tr("Nie udało się odczytać wybranego pliku w przeglądarce."),
    };
  }
}

const EMAIL_IN_TEXT =
  /([A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+)/i;
const ANGLE_SENDER =
  /^["']?([^<>\n"'@]{1,120})["']?\s*<\s*([A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+)\s*>$/i;
const PAREN_SENDER =
  /^["']?([^()\n"'@]{1,120})["']?\s*\(\s*([A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+)\s*\)$/i;

export function parseSenderValue(raw: string): {
  displayName: string;
  emailAddress: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { displayName: "", emailAddress: "" };

  const angleMatch = ANGLE_SENDER.exec(trimmed);
  if (angleMatch) {
    return {
      displayName: angleMatch[1].trim(),
      emailAddress: angleMatch[2].trim(),
    };
  }

  const parenMatch = PAREN_SENDER.exec(trimmed);
  if (parenMatch) {
    return {
      displayName: parenMatch[1].trim(),
      emailAddress: parenMatch[2].trim(),
    };
  }

  const emailMatch = EMAIL_IN_TEXT.exec(trimmed);
  if (emailMatch) {
    const emailAddress = emailMatch[1].trim();
    const before = trimmed
      .slice(0, emailMatch.index)
      .replace(/[<("'[\s]+$/g, "")
      .replace(/^["'\s]+/g, "")
      .trim();
    return {
      displayName: before && !before.includes("@") ? before : "",
      emailAddress,
    };
  }

  return { displayName: "", emailAddress: trimmed };
}

/**
 * Resolves displayName and emailAddress when the user enters "Nazwa <adres@domena>"
 * in the emailAddress input while leaving displayName empty.
 */
export function resolveSenderFields(
  displayName: string,
  emailAddress: string,
): { displayName: string; emailAddress: string; derivedDisplayName: boolean } {
  const cleanDisplay = displayName.trim();
  const cleanEmail = emailAddress.trim();
  if (cleanDisplay || !cleanEmail) {
    return {
      displayName,
      emailAddress,
      derivedDisplayName: false,
    };
  }
  const parsed = parseSenderValue(cleanEmail);
  if (parsed.displayName && parsed.emailAddress) {
    return {
      displayName: parsed.displayName,
      emailAddress: parsed.emailAddress,
      derivedDisplayName: true,
    };
  }
  return {
    displayName,
    emailAddress,
    derivedDisplayName: false,
  };
}

const FROM_HEADER = /^(?:od|from|nadawca)\s*[:;]\s*(.+)$/i;
const SUBJECT_HEADER = /^(?:temat|subject|tytuł|tytul)\s*[:;]\s*(.+)$/i;
const SKIP_HEADER =
  /^(?:do|to|data|date|wysłano|wyslano|sent|dw|cc|udw|bcc|odpowiedz\s+do|reply-to)\s*[:;]/i;
const URL_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;

export function parseOcrEmailText(
  rawText: string,
  confidence: number,
): OcrParseResult {
  const normalized = rawText
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();

  const alphaNumMatches = normalized.match(/[\p{L}\p{N}]/gu) ?? [];
  const wordMatches = normalized.match(/[\p{L}\p{N}]{2,}/gu) ?? [];
  const nonSpaceChars = normalized.replace(/\s+/g, "").length;
  const readableRatio =
    nonSpaceChars > 0 ? alphaNumMatches.length / nonSpaceChars : 0;

  const isUnreadable =
    alphaNumMatches.length < 12 ||
    wordMatches.length < 2 ||
    (confidence < 35 && wordMatches.length < 10) ||
    readableRatio < 0.42;

  if (isUnreadable) {
    return {
      fields: { displayName: "", emailAddress: "", subject: "", body: "" },
      confidence,
      quality: "unreadable",
      warning:
        tr("Obraz jest zbyt nieczytelny lub nie zawiera wyraźnego tekstu wiadomości. Nie uzupełniliśmy pól, aby uniknąć mylącego wyniku. Wgraj ostrzejszy zrzut ekranu albo wklej treść ręcznie."),
      detectedLinksCount: 0,
      rawText: normalized,
    };
  }

  const lines = normalized.split("\n");
  let displayName = "";
  let emailAddress = "";
  let subject = "";
  const bodyLines: string[] = [];
  let inHeaderArea = true;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (inHeaderArea && i < 12) {
      if (!trimmed) {
        if (displayName || emailAddress || subject) {
          inHeaderArea = false;
        }
        continue;
      }

      const fromMatch = FROM_HEADER.exec(trimmed);
      if (fromMatch && !emailAddress) {
        const parsed = parseSenderValue(fromMatch[1]);
        displayName = parsed.displayName;
        emailAddress = parsed.emailAddress;
        continue;
      }

      const subjectMatch = SUBJECT_HEADER.exec(trimmed);
      if (subjectMatch && !subject) {
        subject = subjectMatch[1].trim();
        continue;
      }

      if (SKIP_HEADER.test(trimmed)) {
        // Keep any visible URL if it somehow appeared on a metadata line
        if (URL_PATTERN.test(trimmed)) {
          bodyLines.push(trimmed);
          URL_PATTERN.lastIndex = 0;
        }
        continue;
      }

      // Heuristic for headerless mail clients: a line near the top containing an email address
      if (!emailAddress && i < 5 && EMAIL_IN_TEXT.test(trimmed) && !URL_PATTERN.test(trimmed)) {
        URL_PATTERN.lastIndex = 0;
        const parsed = parseSenderValue(trimmed);
        if (parsed.emailAddress) {
          displayName = parsed.displayName;
          emailAddress = parsed.emailAddress;
          continue;
        }
      }
      URL_PATTERN.lastIndex = 0;
    }

    inHeaderArea = false;
    bodyLines.push(line);
  }

  const body = bodyLines.join("\n").replace(/^\n+|\n+$/g, "").trim();
  const detectedLinksCount = (body.match(URL_PATTERN) ?? []).length;

  const isLowQuality = confidence < 62 || readableRatio < 0.65;

  return {
    fields: {
      displayName,
      emailAddress,
      subject,
      body,
    },
    confidence,
    quality: isLowQuality ? "low" : "good",
    ...(isLowQuality
      ? {
          warning:
            tr("Jakość odczytu ze zrzutu jest umiarkowana. Sprawdź i popraw pola formularza (zwłaszcza adres nadawcy i widoczne linki) przed uruchomieniem analizy."),
        }
      : {}),
    detectedLinksCount,
    rawText: normalized,
  };
}

function mapTesseractStatus(status: string): string {
  if (status.includes("loading tesseract core")) {
    return tr("Ładowanie silnika OCR w przeglądarce…");
  }
  if (status.includes("initializing tesseract")) {
    return tr("Inicjalizacja OCR…");
  }
  if (status.includes("loading language")) {
    return tr("Pobieranie słowników (polski i angielski)…");
  }
  if (status.includes("initializing api")) {
    return tr("Przygotowywanie odczytu…");
  }
  if (status.includes("recognizing text")) {
    return tr("Odczytywanie tekstu ze zrzutu…");
  }
  return tr("Przetwarzanie zrzutu ekranu…");
}

export async function runBrowserOcr(
  file: File,
  onProgress: (percent: number, statusLabel: string) => void,
  signal?: AbortSignal,
): Promise<OcrParseResult> {
  const signatureCheck = await validateScreenshotSignature(file);
  if (!signatureCheck.ok) {
    throw new Error(signatureCheck.message);
  }

  if (signal?.aborted) {
    throw new DOMException(tr("Anulowano odczyt zrzutu."), "AbortError");
  }

  onProgress(5, tr("Ładowanie modułu OCR w przeglądarce…"));
  const { createWorker } = await import("tesseract.js");

  if (signal?.aborted) {
    throw new DOMException(tr("Anulowano odczyt zrzutu."), "AbortError");
  }

  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  const abortHandler = () => {
    if (worker) {
      void worker.terminate();
      worker = null;
    }
  };
  signal?.addEventListener("abort", abortHandler, { once: true });

  try {
    worker = await createWorker(["pol", "eng"], 1, {
      logger: (message) => {
        if (signal?.aborted) return;
        const pct = Math.max(
          5,
          Math.min(99, Math.round((message.progress ?? 0) * 100)),
        );
        onProgress(pct, mapTesseractStatus(message.status ?? ""));
      },
    });

    if (signal?.aborted) {
      throw new DOMException(tr("Anulowano odczyt zrzutu."), "AbortError");
    }

    const result = await worker.recognize(file);
    if (signal?.aborted) {
      throw new DOMException(tr("Anulowano odczyt zrzutu."), "AbortError");
    }

    onProgress(100, tr("Zakończono odczyt tekstu."));
    return parseOcrEmailText(
      result.data.text ?? "",
      typeof result.data.confidence === "number" ? result.data.confidence : 0,
    );
  } finally {
    signal?.removeEventListener("abort", abortHandler);
    if (worker) {
      await worker.terminate();
    }
  }
}

export class ServerOcrError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fallbackEligible: boolean;

  constructor(
    message: string,
    options: { status: number; code: string; fallbackEligible: boolean },
  ) {
    super(message);
    this.name = "ServerOcrError";
    this.status = options.status;
    this.code = options.code;
    this.fallbackEligible = options.fallbackEligible;
  }
}

export function isFallbackEligibleOcrError(
  error: unknown,
  signal?: AbortSignal,
): boolean {
  if (signal?.aborted) {
    return false;
  }
  if (error instanceof ServerOcrError) {
    return error.fallbackEligible;
  }
  if (error instanceof DOMException) {
    if (error.name === "AbortError") return false;
    if (error.name === "TimeoutError") return true;
  }
  if (error instanceof TypeError) {
    return true;
  }
  return false;
}

export async function runServerOcr(
  file: File,
  onProgress: (percent: number, statusLabel: string) => void,
  signal?: AbortSignal,
): Promise<OcrParseResult> {
  const signatureCheck = await validateScreenshotSignature(file);
  if (!signatureCheck.ok) {
    throw new Error(signatureCheck.message);
  }

  if (signal?.aborted) {
    throw new DOMException(tr("Anulowano odczyt zrzutu."), "AbortError");
  }

  onProgress(20, tr("Przesyłanie zrzutu do szybkiego OCR na serwerze…"));

  const contentType =
    file.type === "image/png" || file.type === "image/jpeg"
      ? file.type
      : /\.png$/i.test(file.name)
        ? "image/png"
        : "image/jpeg";

  const timeoutSignal = AbortSignal.timeout(30_000);
  const combinedSignal = signal
    ? AbortSignal.any([signal, timeoutSignal])
    : timeoutSignal;

  onProgress(55, tr("Poprawa kontrastu i odczyt tekstu na serwerze…"));

  const baseUrl = import.meta.env?.BASE_URL ?? "/";
  const response = await fetch(`${baseUrl}api/ocr`, {
    method: "POST",
    headers: { "Content-Type": contentType },
    body: file,
    cache: "no-store",
    signal: combinedSignal,
  });

  if (signal?.aborted) {
    throw new DOMException(tr("Anulowano odczyt zrzutu."), "AbortError");
  }

  if (!response.ok) {
    let code = "";
    try {
      const payload = (await response.json()) as { error?: unknown };
      if (typeof payload.error === "string") code = payload.error;
    } catch {
      // ignore non-JSON error body
    }
    const messages: Record<string, string> = {
      invalid_image:
        tr("Serwer nie mógł odczytać tego pliku jako PNG lub JPG. Wybierz inny zrzut ekranu."),
      input_too_large:
        tr("Plik przekracza limit 10 MB. Zmniejsz lub przytnij zrzut ekranu."),
      overloaded:
        tr("Serwer OCR przetwarza teraz inne zrzuty. Spróbuj ponownie za chwilę lub przełącz na tryb lokalny."),
      ocr_timeout:
        tr("Odczyt zrzutu trwał zbyt długo. Spróbuj przyciąć obraz lub przełącz na tryb lokalny."),
    };
    const fallbackEligible =
      response.status >= 500 ||
      code === "ocr_unavailable" ||
      code === "overloaded" ||
      code === "ocr_timeout";
    throw new ServerOcrError(
      messages[code] ??
        tr("Serwer OCR jest chwilowo niedostępny. Możesz przełączyć na tryb lokalny w przeglądarce lub wkleić tekst ręcznie."),
      {
        status: response.status,
        code: code || `http_${response.status}`,
        fallbackEligible,
      },
    );
  }

  const data = (await response.json()) as {
    text?: unknown;
    confidence?: unknown;
  };
  onProgress(100, tr("Zakończono odczyt tekstu."));
  return parseOcrEmailText(
    typeof data.text === "string" ? data.text : "",
    typeof data.confidence === "number" ? data.confidence : 0,
  );
}

export interface OcrFallbackDeps {
  serverOcr?: typeof runServerOcr;
  browserOcr?: typeof runBrowserOcr;
}

export async function runServerOcrWithFallback(
  file: File,
  onProgress: (percent: number, statusLabel: string) => void,
  signal?: AbortSignal,
  deps?: OcrFallbackDeps,
): Promise<OcrParseResult> {
  const serverOcr = deps?.serverOcr ?? runServerOcr;
  const browserOcr = deps?.browserOcr ?? runBrowserOcr;

  try {
    return await serverOcr(file, onProgress, signal);
  } catch (error) {
    if (!isFallbackEligibleOcrError(error, signal)) {
      throw error;
    }
    onProgress(
      10,
      tr("Serwer OCR jest chwilowo niedostępny — przełączam na odczyt w przeglądarce…"),
    );
    return await browserOcr(file, onProgress, signal);
  }
}
