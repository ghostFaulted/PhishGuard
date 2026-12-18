import assert from "node:assert/strict";
import test from "node:test";
import { analyzeMail, getDomainDetails } from "../src/index.ts";

function signal(result: ReturnType<typeof analyzeMail>, id: string) {
  return result.signals.find((item) => item.id.startsWith(`${id}:`));
}

function assertValidHighlights(
  result: ReturnType<typeof analyzeMail>,
  input: Parameters<typeof analyzeMail>[0],
) {
  for (const item of result.signals) {
    for (const highlight of item.highlights) {
      const source = input[highlight.field] ?? "";
      assert.equal(source.slice(highlight.start, highlight.end), highlight.text);
      assert.ok(highlight.start >= 0);
      assert.ok(highlight.end <= source.length);
    }
  }
}

test("detects paypa1 in the sender address and names the real brand domain", () => {
  const input = { emailAddress: "alerts@paypa1.com" };
  const result = analyzeMail(input);
  const warning = signal(result, "brand-domain-lookalike");

  assert.ok(warning);
  assert.equal(result.risk.level, "high");
  assert.match(warning.explanation, /paypa1/);
  assert.match(warning.explanation, /paypal\.com/);
  assert.deepEqual(warning.highlights.map((item) => item.text), ["paypa1.com"]);
  assertValidHighlights(result, input);
});

test("detects arnazon in a visible URL and retains its source range", () => {
  const body = "Otwórz https://arnazon.com/login i sprawdź konto.";
  const result = analyzeMail({ body });
  const warning = signal(result, "brand-domain-lookalike");

  assert.ok(warning);
  assert.match(warning.explanation, /arnazon/);
  assert.match(warning.explanation, /amazon\.com/);
  assert.deepEqual(warning.highlights.map((item) => item.text), ["arnazon.com"]);
  assertValidHighlights(result, { body });
});

test("analyzes a naked visible domain but ignores domains inside email addresses", () => {
  const body = "Adres kontaktowy: help@paypal.com. Uważaj na arnazon.com/login.";
  const result = analyzeMail({ body });
  const warning = signal(result, "brand-domain-lookalike");

  assert.ok(warning);
  assert.deepEqual(warning.highlights.map((item) => item.text), ["arnazon.com"]);
  assert.equal(result.domains.some((item) => item.details.host === "paypal.com"), false);
  assertValidHighlights(result, { body });
});

test("does not mistake a legitimate brand subdomain for a lookalike", () => {
  const result = analyzeMail({
    emailAddress: "notice@login.paypal.com",
    body: "https://signin.amazon.com/account",
  });
  assert.equal(signal(result, "brand-domain-lookalike"), undefined);
  assert.equal(signal(result, "brand-in-untrusted-host"), undefined);
  assert.equal(result.domains.length, 2);
});

test("flags a brand name placed before an unrelated registrable domain", () => {
  const result = analyzeMail({ body: "https://paypal.evil.example/path" });
  assert.ok(signal(result, "brand-in-untrusted-host"));
});

test("detects a brand lookalike placed in an untrusted subdomain", () => {
  const result = analyzeMail({ body: "https://paypa1.evil.example/path" });
  const warning = signal(result, "brand-domain-lookalike");
  assert.ok(warning);
  assert.match(warning.explanation, /paypa1/);
  assert.match(warning.explanation, /paypal/);
});

test("does not flag official registrable domains", () => {
  const result = analyzeMail({
    emailAddress: "delivery@amazon.pl",
    body: "https://www.allegro.pl/oferta",
  });
  assert.equal(signal(result, "brand-domain-lookalike"), undefined);
  assert.equal(signal(result, "brand-in-untrusted-host"), undefined);
});

test("counts one domain warning when the same host appears in sender and links", () => {
  const result = analyzeMail({
    emailAddress: "alerts@paypa1.com",
    body: "Sprawdź https://paypa1.com/account.",
  });
  const warning = signal(result, "brand-domain-lookalike");
  assert.ok(warning);
  assert.equal(warning.weight, 50);
  assert.equal(warning.highlights.length, 2);
});

test("compares display-name brands with the sender domain only when a name exists", () => {
  const mismatchInput = {
    displayName: "  Amazon Support ",
    emailAddress: "help@random-mail.example",
  };
  const mismatch = analyzeMail(mismatchInput);
  const warning = signal(mismatch, "sender-brand-domain-mismatch");
  assert.ok(warning);
  assert.deepEqual(warning.highlights.map((item) => item.text), ["Amazon", "random-mail.example"]);
  assertValidHighlights(mismatch, mismatchInput);

  assert.equal(
    signal(analyzeMail({ emailAddress: "help@random-mail.example" }), "sender-brand-domain-mismatch"),
    undefined,
  );
  assert.equal(
    signal(analyzeMail({
      displayName: "Amazon",
      emailAddress: "help@amazon.com",
    }), "sender-brand-domain-mismatch"),
    undefined,
  );
});

test("reports HTTP, known shorteners, and .xyz/.top without duplicate scoring", () => {
  const body = "http://bit.ly/a http://bit.ly/a https://store.xyz https://secure.top";
  const result = analyzeMail({ body });

  assert.ok(signal(result, "link-http"));
  const shortener = signal(result, "link-shortener");
  assert.ok(shortener);
  assert.equal(shortener.highlights.length, 2);
  assert.equal(result.signals.filter((item) => item.id.startsWith("unusual-public-suffix:")).length, 2);
  assert.equal(result.risk.ruleScore, 58);
  assertValidHighlights(result, { body });
});

test("reports visible executable, archive, script, and macro-document filenames", () => {
  const body = "setup.exe archiwum.zip skaner.scr formularz.docm";
  const result = analyzeMail({ body });

  for (const id of [
    "attachment-exe",
    "attachment-zip",
    "attachment-scr",
    "attachment-macro-document",
  ]) assert.ok(signal(result, id), `${id} should be reported`);
  assertValidHighlights(result, { body });
});

test("reports requests to enable macros as a separate indicator", () => {
  const body = "Otwórz plik i włącz makra, aby zobaczyć dokument.";
  const result = analyzeMail({ body });
  const warning = signal(result, "instruction-enable-macros");
  assert.ok(warning);
  assert.equal(warning.highlights[0]?.text, "włącz makra");
});

test("marks generic greetings and selected Polish spelling errors", () => {
  const body = "ąć Drogi Kliencie, napewno otrzymałeś dokument, wogóle się nie martw.";
  const result = analyzeMail({ body });

  assert.ok(signal(result, "generic-greeting"));
  const errors = result.signals.filter((item) => item.id.startsWith("polish-language-error:"));
  assert.deepEqual(errors.flatMap((item) => item.highlights.map((range) => range.text)), ["napewno", "wogóle"]);
  assertValidHighlights(result, { body });
});

test("keeps weak signals below high risk and explains an empty analysis cautiously", () => {
  const weak = analyzeMail({ body: "Drogi Kliencie" });
  assert.equal(weak.risk.level, "low");
  assert.ok(signal(weak, "generic-greeting"));

  const empty = analyzeMail({});
  assert.equal(empty.risk.level, "low");
  assert.match(empty.risk.rationale[0] ?? "", /nie potwierdza bezpieczeństwa/);
  assert.equal(empty.signals.length, 0);
});

test("does not report normal official links, files, greetings, or Polish wording", () => {
  const result = analyzeMail({
    emailAddress: "anna@paypal.com",
    displayName: "PayPal",
    subject: "Potwierdzenie przelewu",
    body: "Cześć Anna, sprawdź https://www.paypal.com/account. Załączono dokument.pdf.",
  });
  assert.equal(result.signals.length, 0);
  assert.equal(result.risk.level, "low");
  assert.deepEqual(
    result.domains.map((item) => item.details.host),
    ["paypal.com", "www.paypal.com"],
  );
});

test("excludes bare filenames and non-PSL tokens from detected domains and brand warnings", () => {
  const body =
    "Załączniki: faktura.xlsm, dokument.pdf, paypal.pdf, archiwum.zip, setup.exe, np.wczoraj.";
  const result = analyzeMail({ body });

  assert.equal(result.domains.length, 0);
  assert.equal(signal(result, "brand-in-untrusted-host"), undefined);
  assert.equal(signal(result, "brand-domain-lookalike"), undefined);
  assert.ok(signal(result, "attachment-macro-document"));
  assert.ok(signal(result, "attachment-zip"));
  assert.ok(signal(result, "attachment-exe"));
});

test("does not flag ordinary short domains as PKO lookalikes while keeping exact and lookalike-char checks", () => {
  const clean = analyzeMail({
    body: "Zobacz https://pkp.pl https://pkw.gov.pl https://pro.example https://eko.pl https://pro.company.pl",
  });
  assert.equal(signal(clean, "brand-domain-lookalike"), undefined);
  assert.equal(signal(clean, "brand-in-untrusted-host"), undefined);
  assert.equal(clean.risk.level, "low");

  const digitSpoof = analyzeMail({ body: "https://pk0.pl/logowanie" });
  assert.ok(signal(digitSpoof, "brand-domain-lookalike"));

  const hyphenSpoof = analyzeMail({ body: "https://paypal-login.example/konto https://inpost-paczka.pl" });
  assert.ok(signal(hyphenSpoof, "brand-in-untrusted-host"));
});

test("does not treat spam or legitimate scores as fraud evidence", () => {
  const spamOnly = analyzeMail({}, { brands: [] });
  const withSpam = analyzeMail({ modelScores: { spam: 1 } });
  const withLegitimate = analyzeMail({ modelScores: { legitimate: 1 } });
  assert.equal(spamOnly.risk.level, "low");
  assert.equal(withSpam.risk.level, "low");
  assert.equal(withLegitimate.risk.level, "low");
  assert.match(withSpam.risk.rationale.join(" "), /spam nie jest traktowana jako dowód oszustwa/);
});

test("fraud model can raise but never lower deterministic risk", () => {
  const modelRaises = analyzeMail({ modelScores: { fraud: 0.91, legitimate: 1, spam: 1 } });
  assert.equal(modelRaises.risk.level, "high");
  assert.equal(modelRaises.risk.score, 50);
  assert.equal(modelRaises.risk.ruleScore, 0);

  const rulesRemain = analyzeMail({
    emailAddress: "alerts@paypa1.com",
    modelScores: { fraud: 0.01, legitimate: 1 },
  });
  assert.equal(rulesRemain.risk.level, "high");
  assert.equal(rulesRemain.risk.ruleScore, 50);
  assert.equal(rulesRemain.risk.score, 50);
});

test("ignores missing or out-of-range model scores", () => {
  const missing = analyzeMail({ modelScores: {} });
  const invalid = analyzeMail({ modelScores: { fraud: 1.5, spam: -0.1 } });
  assert.equal(missing.risk.modelFraudLevel, undefined);
  assert.equal(invalid.risk.modelFraudLevel, undefined);
  assert.equal(invalid.risk.level, "low");
});

test("uses the Public Suffix List and exposes IDN host details", () => {
  const domain = getDomainDetails("sklep.example.co.uk");
  assert.deepEqual(domain, {
    host: "sklep.example.co.uk",
    publicSuffix: "co.uk",
    registrableDomain: "example.co.uk",
    subdomain: "sklep",
  });

  const idn = getDomainDetails("пример.com");
  assert.ok(idn);
  assert.equal(idn.host, "пример.com");
  assert.equal(idn.publicSuffix, "com");
  assert.equal(idn.registrableDomain, "пример.com");
  assert.equal(getDomainDetails("xn--e1afmkfd.com")?.registrableDomain, "xn--e1afmkfd.com");

  assert.deepEqual(getDomainDetails("user.blogspot.com"), {
    host: "user.blogspot.com",
    publicSuffix: "blogspot.com",
    registrableDomain: "user.blogspot.com",
    subdomain: null,
  });
});

test("detects a brand imitation written as an IDN punycode label", () => {
  const result = analyzeMail({ emailAddress: "alerts@xn--ypal-43d9g.com" });
  const warning = signal(result, "brand-domain-lookalike");
  assert.ok(warning);
  assert.match(warning.explanation, /paypal\.com/);
  assert.equal(warning.highlights[0]?.text, "xn--ypal-43d9g.com");
});

test("preserves text offsets after Polish characters and repeated links", () => {
  const body = "Zażółć https://arnazon.com i jeszcze https://arnazon.com.";
  const result = analyzeMail({ body });
  const lookalike = signal(result, "brand-domain-lookalike");
  assert.ok(lookalike);
  assert.equal(lookalike.highlights.length, 2);
  assert.deepEqual(lookalike.highlights.map((range) => range.text), ["arnazon.com", "arnazon.com"]);
  assertValidHighlights(result, { body });
});

test("flags urgent account-deletion phishing with credential lure, suspicious auth host, and double-extension file", () => {
  const input = {
    body: [
      "Szanowny Kliencie,",
      "Nasz automatyczny system wykrył podejrzaną próbę logowania na Twoje konto w serwisie FikcyjnySerwis.pl z nieznanego urządzenia.",
      "Ze względów bezpieczeństwa Twój dostęp został tymczasowo ograniczony. Jeśli nie potwierdzisz swojej tożsamości w ciągu 24 GODZIN, Twoje konto oraz wszystkie zgromadzone dane zostaną TRWALE USUNIĘTE.",
      "Kliknij poniższy link, aby natychmiast odblokować konto i zaktualizować hasło:",
      "https://fikcyjnyserwis-pl.logowanie-bezpieczenstwo.example/verify?id=847291",
      "Jeśli nie zrobisz tego natychmiast, nie będziemy mogli pomóc w odzyskaniu dostępu.",
      'W przypadku problemów skontaktuj się przez załączony formularz "aktualizacja_danych.pdf.txt".',
    ].join("\n\n"),
  };
  const result = analyzeMail(input);
  assert.equal(result.risk.level, "high");
  assert.ok(result.risk.score >= 80, `Expected high score, got ${result.risk.score}`);
  assert.ok(signal(result, "account-threat"));
  assert.ok(signal(result, "urgency-pressure"));
  assert.ok(signal(result, "credential-lure"));
  assert.ok(signal(result, "suspicious-auth-host"));
  assert.ok(signal(result, "attachment-double-extension"));
  assertValidHighlights(result, input);
});
