import test from "node:test";
import assert from "node:assert/strict";
import {
  isFallbackEligibleOcrError,
  parseOcrEmailText,
  parseSenderValue,
  resolveSenderFields,
  runServerOcrWithFallback,
  ServerOcrError,
  validateScreenshotBasics,
  MAX_SCREENSHOT_BYTES,
  type OcrParseResult,
} from "./mail-ocr";

test("parses Polish headers and preserves visible links in body", () => {
  const raw = [
    "Od: PayPal <info@paypa1.example>",
    "Do: jan@example.pl",
    "Temat: Pilne powiadomienie o koncie",
    "Data: 18 grudnia 2026",
    "",
    "Drogi Kliencie,",
    "Potwierdź konto pod adresem: http://paypa1.example/konto",
  ].join("\n");

  const result = parseOcrEmailText(raw, 88);
  assert.equal(result.quality, "good");
  assert.equal(result.fields.displayName, "PayPal");
  assert.equal(result.fields.emailAddress, "info@paypa1.example");
  assert.equal(result.fields.subject, "Pilne powiadomienie o koncie");
  assert.match(result.fields.body, /http:\/\/paypa1\.example\/konto/);
  assert.equal(result.detectedLinksCount, 1);
});

test("parses English headers cleanly", () => {
  const raw = [
    "From: Amazon Support (support@arnazon-help.example)",
    "Subject: Delivery update",
    "",
    "Track your package at https://arnazon.sklep.example/paczka",
  ].join("\n");

  const result = parseOcrEmailText(raw, 82);
  assert.equal(result.quality, "good");
  assert.equal(result.fields.displayName, "Amazon Support");
  assert.equal(result.fields.emailAddress, "support@arnazon-help.example");
  assert.equal(result.fields.subject, "Delivery update");
  assert.equal(result.detectedLinksCount, 1);
});

test("rejects unreadable or garbled OCR output without producing fields", () => {
  const result = parseOcrEmailText("... ;;; ___ !!", 18);
  assert.equal(result.quality, "unreadable");
  assert.equal(result.fields.body, "");
  assert.equal(result.fields.emailAddress, "");
  assert.ok(result.warning);
});

test("marks moderate confidence OCR as low quality with warning while keeping editable fields", () => {
  const raw = "Od: kontakt@inpost.pl\nTemat: Paczka czeka\n\nOdbierz paczkę w punkcie.";
  const result = parseOcrEmailText(raw, 52);
  assert.equal(result.quality, "low");
  assert.equal(result.fields.emailAddress, "kontakt@inpost.pl");
  assert.equal(result.fields.subject, "Paczka czeka");
  assert.ok(result.warning);
});

test("resolveSenderFields extracts display name from combined email input when displayName is blank", () => {
  const resolved = resolveSenderFields("", "PayPal <info@paypa1.example>");
  assert.equal(resolved.displayName, "PayPal");
  assert.equal(resolved.emailAddress, "info@paypa1.example");
  assert.equal(resolved.derivedDisplayName, true);

  const explicit = resolveSenderFields("Moja Nazwa", "PayPal <info@paypa1.example>");
  assert.equal(explicit.displayName, "Moja Nazwa");
  assert.equal(explicit.derivedDisplayName, false);
});

test("parseSenderValue handles plain email and quoted names", () => {
  assert.deepEqual(parseSenderValue('"InPost" <kontakt@inpost.pl>'), {
    displayName: "InPost",
    emailAddress: "kontakt@inpost.pl",
  });
  assert.deepEqual(parseSenderValue("kontakt@inpost.pl"), {
    displayName: "",
    emailAddress: "kontakt@inpost.pl",
  });
});

test("validateScreenshotBasics enforces file type and size limits", () => {
  const okPng = new File([new Uint8Array([1, 2, 3])], "mail.png", {
    type: "image/png",
  });
  assert.equal(validateScreenshotBasics(okPng).ok, true);

  const badPdf = new File([new Uint8Array([1, 2, 3])], "mail.pdf", {
    type: "application/pdf",
  });
  assert.equal(validateScreenshotBasics(badPdf).ok, false);

  const emptyPng = new File([], "empty.png", { type: "image/png" });
  assert.equal(validateScreenshotBasics(emptyPng).ok, false);

  const hugeFake = {
    name: "big.jpg",
    type: "image/jpeg",
    size: MAX_SCREENSHOT_BYTES + 1,
  } as File;
  assert.equal(validateScreenshotBasics(hugeFake).ok, false);
});

function makeValidPngFile(): File {
  const pngHeader = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  return new File([pngHeader], "screenshot.png", { type: "image/png" });
}

function makeSampleResult(subject: string): OcrParseResult {
  return {
    fields: {
      displayName: "InPost",
      emailAddress: "kontakt@inpost.pl",
      subject,
      body: "Potwierdzamy odbiór przesyłki.",
    },
    confidence: 90,
    quality: "good",
    detectedLinksCount: 0,
    rawText: `Od: InPost <kontakt@inpost.pl>\nTemat: ${subject}\n\nPotwierdzamy odbiór przesyłki.`,
  };
}

test("runServerOcrWithFallback uses server OCR result without calling browser OCR on success", async () => {
  const file = makeValidPngFile();
  let browserCalled = false;
  const serverResult = makeSampleResult("Z serwera");

  const result = await runServerOcrWithFallback(
    file,
    () => {},
    undefined,
    {
      serverOcr: async () => serverResult,
      browserOcr: async () => {
        browserCalled = true;
        return makeSampleResult("Z przeglądarki");
      },
    },
  );

  assert.equal(result, serverResult);
  assert.equal(browserCalled, false);
});

test("runServerOcrWithFallback automatically falls back to browser OCR on 503 and network errors", async () => {
  const file = makeValidPngFile();
  const browserResult = makeSampleResult("Z przeglądarki");

  for (const serverError of [
    new ServerOcrError("Serwer OCR jest chwilowo niedostępny.", {
      status: 503,
      code: "ocr_unavailable",
      fallbackEligible: true,
    }),
    new TypeError("Failed to fetch"),
  ]) {
    const progressUpdates: Array<{ pct: number; label: string }> = [];
    let browserCalled = false;

    const result = await runServerOcrWithFallback(
      file,
      (pct, label) => progressUpdates.push({ pct, label }),
      undefined,
      {
        serverOcr: async () => {
          throw serverError;
        },
        browserOcr: async (_f, onProgress) => {
          browserCalled = true;
          onProgress(100, "Zakończono odczyt tekstu.");
          return browserResult;
        },
      },
    );

    assert.equal(browserCalled, true);
    assert.equal(result, browserResult);
    assert.ok(
      progressUpdates.some((u) => u.label.includes("przeglądarce")),
      "should report browser OCR fallback status",
    );
  }
});

test("runServerOcrWithFallback does not fall back on invalid/oversized files or user cancellation", async () => {
  const file = makeValidPngFile();

  // 400 invalid_image and 413 input_too_large must fail immediately
  for (const status of [400, 413]) {
    let browserCalled = false;
    await assert.rejects(
      () =>
        runServerOcrWithFallback(file, () => {}, undefined, {
          serverOcr: async () => {
            throw new ServerOcrError("Nieprawidłowy obraz", {
              status,
              code: status === 400 ? "invalid_image" : "input_too_large",
              fallbackEligible: false,
            });
          },
          browserOcr: async () => {
            browserCalled = true;
            return makeSampleResult("Never");
          },
        }),
      ServerOcrError,
    );
    assert.equal(browserCalled, false);
  }

  // User cancellation must not trigger fallback even if server threw a fallback-eligible error
  const controller = new AbortController();
  controller.abort();
  let browserCalledOnAbort = false;
  await assert.rejects(
    () =>
      runServerOcrWithFallback(file, () => {}, controller.signal, {
        serverOcr: async () => {
          throw new DOMException("Anulowano odczyt zrzutu.", "AbortError");
        },
        browserOcr: async () => {
          browserCalledOnAbort = true;
          return makeSampleResult("Never");
        },
      }),
    (err: unknown) => err instanceof DOMException && err.name === "AbortError",
  );
  assert.equal(browserCalledOnAbort, false);
  assert.equal(
    isFallbackEligibleOcrError(new TypeError("Failed to fetch"), controller.signal),
    false,
  );
});
