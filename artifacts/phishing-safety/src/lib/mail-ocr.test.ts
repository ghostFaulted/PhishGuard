import test from "node:test";
import assert from "node:assert/strict";
import {
  parseOcrEmailText,
  parseSenderValue,
  resolveSenderFields,
  validateScreenshotBasics,
  MAX_SCREENSHOT_BYTES,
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
