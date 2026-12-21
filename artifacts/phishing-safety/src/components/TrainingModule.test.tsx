import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks } from "node:module";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "wouter";

// Vite uses the automatic JSX runtime. tsx preserves the project setting and
// uses the classic runtime in Node; give it React and skip CSS during SSR.
Object.defineProperty(globalThis, "React", { configurable: true, value: React });
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith(".css")) return { format: "module", source: "export default {};", shortCircuit: true };
    return nextLoad(url, context);
  },
});
const locale = process.env.PHISHGUARD_TEST_LANGUAGE === "pl" ? "pl" : "en";
const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
let search = "";
let progress: unknown = null;
Object.defineProperty(globalThis, "window", {
  configurable: true,
  value: {
    location: { get search() { return search; } },
    localStorage: { getItem(key: string) {
      if (key === "phishguard-language") return locale;
      return progress == null ? null : JSON.stringify(progress);
    } },
  },
});
const { TrainingModule } = await import("./TrainingModule");
const { TRAINING_STEPS } = await import("../data/trainingData");
const { language } = await import("../lib/i18n");

function renderTraining() {
  return renderToStaticMarkup(createElement(
    Router, { hook: () => ["/szkolenie", () => {}] as [string, () => void], children: createElement(TrainingModule) },
  ));
}

test(`all nine training steps render ${locale} progress and feedback labels`, () => {
  try {
    assert.equal(language, locale);
    assert.equal(TRAINING_STEPS.length, 9);
    const inspectedZones = Object.fromEntries(TRAINING_STEPS.filter(s => s.requiredZone).map(s => [s.id, [s.requiredZone]]));
    const inspectedAttachments = Object.fromEntries(TRAINING_STEPS.filter(s => s.requiredAttachmentIndexes).map(s => [s.id, s.requiredAttachmentIndexes]));
    const decisions = Object.fromEntries(TRAINING_STEPS.filter(s => s.recommendedAction).map(s => [s.id, s.recommendedAction]));
    for (let index = 0; index < TRAINING_STEPS.length; index += 1) {
      const expected = locale === "pl" ? `Krok ${index + 1} z 9` : `Step ${index + 1} of 9`;
      search = `?krok=${index}`;
      progress = null;
      assert.match(renderTraining(), new RegExp(`data-testid="training-step-counter">${expected}<`));
      progress = { version: 2, stepIndex: index, view: "step", completed: false, inspectedZones, inspectedAttachments, decisions };
      const withFeedback = renderTraining();
      assert.match(withFeedback, new RegExp(locale === "pl" ? "Poprawna reakcja" : "Correct response"));
      if (locale === "en") assert.doesNotMatch(withFeedback, />\s*(?:Krok|Podsumowanie|Poprawna reakcja|Odebrane|Archiwum|Rozumiem)\b/);
    }
    search = "";
    progress = { version: 2, stepIndex: 8, view: "summary", completed: true, inspectedZones, inspectedAttachments, decisions };
    const summary = renderTraining();
    assert.match(summary, new RegExp(`data-testid="training-step-counter">${locale === "pl" ? "Podsumowanie" : "Summary"}<`));
  } finally {
    if (windowDescriptor) Object.defineProperty(globalThis, "window", windowDescriptor);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
