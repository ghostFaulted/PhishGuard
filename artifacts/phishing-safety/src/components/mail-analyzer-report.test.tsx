import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { analyzeMail } from "@workspace/mail-safety";
import {
  describeAiAssessment,
  formatScorePercent,
  Report,
  type ModelState,
} from "./mail-analyzer-report";

const noop = () => {};

test("shows AI analysis summary and score breakdown even when local rules also detected signals", () => {
  const scores = { fraud: 0.87, spam: 0.08, legitimate: 0.05 };
  const report = analyzeMail({
    displayName: "PayPal",
    emailAddress: "info@paypa1.example",
    subject: "Powiadomienie o koncie",
    body: "Wykryliśmy nietypową aktywność. Potwierdź dane: http://paypa1.example/konto",
    modelScores: scores,
  });

  assert.ok(report.signals.length > 0, "Expected local heuristic signals");

  const model: ModelState = {
    kind: "ready",
    data: { scores, truncated: false },
  };

  const html = renderToStaticMarkup(
    createElement(Report, {
      report,
      model,
      activeSignalId: null,
      onSelectSignal: noop,
    }),
  );

  assert.match(html, /data-testid="ai-analysis-summary"/);
  assert.match(html, /data-testid="model-status-ready"/);
  assert.match(html, /Completed/);
  assert.match(html, /High risk of fraud/);
  assert.match(html, /data-testid="ai-score-fraud"[^>]*>[\s\S]*?87%/);
  assert.match(html, /data-testid="ai-score-spam"[^>]*>[\s\S]*?8%/);
  assert.match(html, /data-testid="ai-score-legitimate"[^>]*>[\s\S]*?5%/);
  assert.doesNotMatch(html, /data-testid="model-truncated-notice"/);
});

test("shows AI analysis summary and truncation notice when message was truncated", () => {
  const scores = { fraud: 0.04, spam: 0.06, legitimate: 0.9 };
  const report = analyzeMail({
    displayName: "InPost",
    emailAddress: "kontakt@inpost.pl",
    subject: "Przesyłka odebrana",
    body: "Potwierdzamy odbiór paczki.",
    modelScores: scores,
  });

  const model: ModelState = {
    kind: "ready",
    data: { scores, truncated: true },
  };

  const html = renderToStaticMarkup(
    createElement(Report, {
      report,
      model,
      activeSignalId: null,
      onSelectSignal: noop,
    }),
  );

  assert.match(html, /data-testid="ai-analysis-summary"/);
  assert.match(html, /The content looks natural/);
  assert.match(html, /data-testid="ai-score-legitimate"[^>]*>[\s\S]*?90%/);
  assert.match(html, /data-testid="model-truncated-notice"/);
  assert.match(html, /AI assessed the beginning/);
});

test("shows AI-only warning alongside AI summary when local rules found no signals but AI flagged fraud", () => {
  const scores = { fraud: 0.85, spam: 0.1, legitimate: 0.05 };
  const report = analyzeMail({
    displayName: "Znajomy",
    emailAddress: "jan@example.pl",
    subject: "Pilna prośba",
    body: "Cześć, możesz pilnie wysłać mi kod do przelewu?",
    modelScores: scores,
  });

  assert.equal(report.signals.length, 0);

  const html = renderToStaticMarkup(
    createElement(Report, {
      report,
      model: { kind: "ready", data: { scores, truncated: false } },
      activeSignalId: null,
      onSelectSignal: noop,
    }),
  );

  assert.match(html, /data-testid="ai-analysis-summary"/);
  assert.match(html, /data-testid="signal-item-ai-wording"/);
});

test("preserves error state with retry button and hides AI summary when model fails", () => {
  const report = analyzeMail({
    displayName: "PayPal",
    emailAddress: "info@paypa1.example",
    subject: "Konto",
    body: "Kliknij tutaj: http://paypa1.example",
  });

  const html = renderToStaticMarkup(
    createElement(Report, {
      report,
      model: {
        kind: "error",
        message: "Analiza AI przekroczyła limit czasu — pokazujemy ocenę lokalną.",
      },
      activeSignalId: null,
      onSelectSignal: noop,
      onRetryModel: noop,
    }),
  );

  assert.match(html, /data-testid="model-status-error"/);
  assert.match(html, /AI analysis exceeded the time limit/);
  assert.match(html, /data-testid="button-retry-model"/);
  assert.doesNotMatch(html, /data-testid="ai-analysis-summary"/);
});

test("preserves local-only and empty-body notices and hides AI summary", () => {
  const report = analyzeMail({
    displayName: "InPost",
    emailAddress: "kontakt@inpost.pl",
    subject: "Przesyłka",
    body: "Dziękujemy.",
  });

  const localHtml = renderToStaticMarkup(
    createElement(Report, {
      report,
      model: { kind: "local", reason: "user_choice" },
      activeSignalId: null,
      onSelectSignal: noop,
    }),
  );

  assert.match(localHtml, /data-testid="model-status-local"/);
  assert.match(localHtml, /Only checked locally in the browser/);
  assert.doesNotMatch(localHtml, /data-testid="ai-analysis-summary"/);

  const emptyBodyHtml = renderToStaticMarkup(
    createElement(Report, {
      report,
      model: { kind: "local", reason: "empty_body" },
      activeSignalId: null,
      onSelectSignal: noop,
    }),
  );

  assert.match(emptyBodyHtml, /Assessment based on sender and subject/);
  assert.doesNotMatch(emptyBodyHtml, /data-testid="ai-analysis-summary"/);
});

test("shows pending indicator and hides AI summary while AI analysis is running", () => {
  const report = analyzeMail({
    displayName: "PayPal",
    emailAddress: "info@paypa1.example",
    subject: "Powiadomienie",
    body: "Potwierdź konto.",
  });

  const html = renderToStaticMarkup(
    createElement(Report, {
      report,
      model: { kind: "pending" },
      activeSignalId: null,
      onSelectSignal: noop,
    }),
  );

  assert.match(html, /data-testid="model-status-pending"/);
  assert.match(html, /Additional AI content analysis is underway/);
  assert.doesNotMatch(html, /data-testid="ai-analysis-summary"/);
});

test("helper functions clamp score percentages and classify spam accurately", () => {
  assert.equal(formatScorePercent(0.866), 87);
  assert.equal(formatScorePercent(-0.1), 0);
  assert.equal(formatScorePercent(1.5), 100);

  const spamAssessment = describeAiAssessment(
    { fraud: 0.1, spam: 0.78, legitimate: 0.12 },
    "low",
  );
  assert.equal(spamAssessment.tone, "medium");
  assert.match(spamAssessment.label, /spam/i);
});
