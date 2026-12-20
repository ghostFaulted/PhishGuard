import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";

const extensionDir = fileURLToPath(new URL("..", import.meta.url));
const readScript = (name: string) => readFileSync(`${extensionDir}/${name}`, "utf8");

function makeElement(id = "") {
  const listeners = new Map<string, (event?: { preventDefault(): void }) => void>();
  const classes = new Set<string>();
  return {
    id,
    attributes: {} as Record<string, string>,
    setAttribute(name: string, value: string) { this.attributes[name] = value; },
    checked: false,
    value: "",
    textContent: "",
    className: "",
    children: [] as Array<{ textContent?: string }>,
    listeners,
    classList: {
      add: (name: string) => classes.add(name),
      toggle: (name: string, force?: boolean) => {
        if (force) classes.add(name);
        else classes.delete(name);
      },
      contains: (name: string) => classes.has(name),
    },
    addEventListener(event: string, handler: (event?: { preventDefault(): void }) => void) {
      listeners.set(event, handler);
    },
    replaceChildren() {
      this.children = [];
    },
    append(child: { textContent?: string }) {
      this.children.push(child);
    },
  };
}

function makeDocument(ids: string[]) {
  const elements = Object.fromEntries([...ids, "language-toggle"].map((id) => [id, makeElement(id)]));
  return {
    elements,
    documentElement: { lang: "" },
    querySelectorAll: () => [],
    getElementById: (id: string) => elements[id],
    createElement: () => makeElement(),
  };
}

test("settings save preferences and trusted domains without any message fields", () => {
  const ids = ["settings-form", "save-status", "enabled", "notifications", "sensitivity", "trusted-domains"];
  const document = makeDocument(ids);
  const saved: Array<Record<string, unknown>> = [];
  const chrome = {
    runtime: { lastError: undefined },
    storage: {
      onChanged: { addListener() {} },
      local: {
        get(defaults: Record<string, unknown>, callback: (value: Record<string, unknown>) => void) {
          callback(defaults);
        },
        set(value: Record<string, unknown>, callback: () => void) {
          saved.push(value);
          callback();
        },
      },
    },
  };
  vm.runInNewContext(readScript("i18n.js") + readScript("options.js"), { chrome, document });

  document.elements.enabled.checked = false;
  document.elements.notifications.checked = false;
  document.elements.sensitivity.value = "high";
  document.elements["trusted-domains"].value = "firma.pl\n*.example.com";
  document.elements["settings-form"].listeners.get("submit")?.({ preventDefault() {} });

  assert.deepEqual(JSON.parse(JSON.stringify(saved[0])), {
    enabled: false,
    notifications: false,
    sensitivity: "high",
    trustedDomains: ["firma.pl", "example.com"],
  });
  assert.match(document.elements["save-status"].textContent, /Settings saved/);

  document.elements["trusted-domains"].value = "https://mail.google.com";
  document.elements["settings-form"].listeners.get("submit")?.({ preventDefault() {} });
  assert.equal(saved.length, 1);
  assert.match(document.elements["save-status"].textContent, /Invalid domain/);
});

test("popup shows the current high-risk result, actions, and safe next steps", () => {
  const ids = ["status", "provider", "risk-title", "risk-score", "reason-list", "recommendation", "open-options"];
  const document = makeDocument(ids);
  const sentMessages: unknown[] = [];
  let optionsOpened = false;
  const savedLanguage: Array<Record<string, unknown>> = [];
  const chrome = {
    runtime: { lastError: undefined, openOptionsPage: () => { optionsOpened = true; } },
    storage: { onChanged: { addListener() {} }, local: {
      get(defaults: Record<string, unknown>, callback: (value: Record<string, unknown>) => void) { callback(defaults); },
      set(value: Record<string, unknown>, callback: () => void) { savedLanguage.push(value); callback(); }
    } },
    tabs: {
      query(_query: unknown, callback: (tabs: Array<{ id: number }>) => void) {
        callback([{ id: 12 }]);
      },
      sendMessage(_tabId: number, message: unknown, callback: (state: unknown) => void) {
        sentMessages.push(message);
        callback({
          status: "recognized",
          provider: "Gmail",
          risk: {
            level: "high",
            score: 82,
            rationale: ["Adres nadawcy jest podobny do domeny znanej marki."],
          },
        });
      },
    },
  };
  vm.runInNewContext(readScript("i18n.js") + readScript("popup.js"), { chrome, document });

  assert.deepEqual(JSON.parse(JSON.stringify(sentMessages)), [{ type: "PHISHGUARD_GET_STATE" }]);
  assert.equal(document.documentElement.lang, "en");
  assert.equal(document.elements.provider.textContent, "Gmail · open email");
  assert.equal(document.elements["risk-title"].textContent, "High risk");
  assert.equal(document.elements["risk-score"].textContent, "Local rule score: 82/100");
  assert.match(document.elements.recommendation.textContent, /Do not click/);
  assert.match(document.elements["reason-list"].children[0].textContent!, /known brand/);
  document.elements["language-toggle"].listeners.get("click")?.();
  assert.deepEqual(JSON.parse(JSON.stringify(savedLanguage)), [{ language: "pl" }]);
  assert.equal(document.documentElement.lang, "pl");
  assert.equal(document.elements.provider.textContent, "Gmail · otwarta wiadomość");
  assert.equal(document.elements["risk-title"].textContent, "Ryzyko wysokie");
  assert.equal(document.elements["risk-score"].textContent, "Wynik reguł lokalnych: 82/100");
  assert.match(document.elements.recommendation.textContent, /Nie klikaj/);
  assert.equal(document.elements["reason-list"].children.length, 1);
  document.elements["open-options"].listeners.get("click")?.();
  assert.equal(optionsOpened, true);
});

test("service worker badges each tab and notifies only on a high-risk transition", () => {
  const messages: Array<(message: unknown, sender: unknown, respond: (value: unknown) => void) => void> = [];
  const badges: Array<{ tabId: number; text: string }> = [];
  const notifications: Array<{ id: string; options: Record<string, unknown> }> = [];
  let selectedLanguage = "en";
  let onLocaleChange: ((changes: unknown, area: string) => void) | undefined;
  const chrome = {
    runtime: {
      onMessage: { addListener: (listener: typeof messages[number]) => messages.push(listener) },
      getURL: (path: string) => `chrome-extension://test/${path}`,
      lastError: undefined,
    },
    action: {
      setBadgeText: (value: { tabId: number; text: string }) => badges.push(value),
      setBadgeBackgroundColor: () => {},
      setTitle: () => {},
    },
    tabs: {
      onRemoved: { addListener: () => {} },
      onUpdated: { addListener: () => {} },
    },
    storage: {
      onChanged: { addListener(listener: typeof onLocaleChange) { onLocaleChange = listener; } },
      local: {
        get(defaults: Record<string, unknown>, callback: (value: Record<string, unknown>) => void) {
          callback({ ...defaults, language: selectedLanguage });
        },
      },
    },
    notifications: {
      create(id: string, options: Record<string, unknown>, callback: () => void) {
        notifications.push({ id, options });
        callback();
      },
    },
  };
  vm.runInNewContext(readScript("i18n.js") + readScript("background.js"), { chrome, Map });
  const listener = messages[0];
  const respond = () => {};
  const sender = { tab: { id: 12 } };
  const update = (level: string | null) => listener({
    type: "PHISHGUARD_ANALYSIS_UPDATE",
    state: level ? {
      status: "recognized",
      provider: "Gmail",
      risk: { level, score: 80, rationale: ["Powód"], signalTitles: ["Sygnał"] },
    } : { status: "unrecognized", provider: "", risk: null },
  }, sender, respond);

  update("high");
  update("high");
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].options.title, "PhishGuard: high risk");
  assert.deepEqual(JSON.parse(JSON.stringify(badges[0])), { tabId: 12, text: "HIGH" });
  update(null);
  update("medium");
  assert.deepEqual(JSON.parse(JSON.stringify(badges.at(-1))), { tabId: 12, text: "MED" });
  update("high");
  assert.equal(notifications.length, 2);
  selectedLanguage = "pl";
  onLocaleChange?.({ language: { newValue: "pl" } }, "local");
  assert.equal(badges.at(-1)?.text, "WYS");
  assert.equal(notifications.length, 2, "a language change must not repeat a high-risk notification");
  update(null);
  update("high");
  assert.equal(notifications[2].options.title, "PhishGuard: wysokie ryzyko");
});

test("popup and options start in English with bilingual controls, keyboard-visible focus, and narrow layouts", () => {
  const popup = readScript("popup.html");
  const popupCss = readScript("popup.css");
  const options = readScript("options.html");
  const optionsCss = readScript("options.css");
  assert.match(popup, /<html lang="en">/);
  assert.match(options, /<html lang="en">/);
  assert.match(popup, /id="language-toggle"/);
  assert.match(options, /id="language-toggle"/);
  assert.match(popupCss, /:focus-visible/);
  assert.match(optionsCss, /:focus-visible/);
  assert.match(popupCss, /max-width: 320px/);
  assert.match(optionsCss, /max-width: 480px/);
  assert.match(options, /for="trusted-domains"/);
});


test("known analyzer messages keep evidence unchanged in both locales", () => {
  const context = vm.createContext({});
  vm.runInContext(readScript("i18n.js"), context);
  const api = context.PGI18n;
  assert.equal(api.language(undefined), "en");
  assert.equal(api.language("pl"), "pl");
  const source = "Domena podszywa się pod PayPal";
  assert.equal(api.display("en", source), "Domain impersonates PayPal");
  assert.equal(api.display("pl", source), source);
  assert.equal(api.display("en", "arbitrary private text"), "arbitrary private text");
});

test("visible warning follows the independent language preference without changing risk", () => {
  let language = "en";
  let scheduled: (() => void) | undefined;
  let changed: ((changes: unknown, area: string) => void) | undefined;
  let banner: any;
  const states: any[] = [];
  function element() {
    return {
      id: "", className: "", textContent: "", children: [] as any[],
      setAttribute() {}, addEventListener() {},
      append(...children: any[]) { this.children.push(...children); },
      remove() { if (banner === this) banner = undefined; },
    };
  }
  const doc = {
    documentElement: {},
    createElement: element,
    getElementById: () => banner,
    querySelectorAll: () => [],
  };
  const msg = { input: { displayName: "Example", emailAddress: "sender@example.invalid", subject: "Example", body: "Synthetic body" },
    root: { prepend(value: any) { banner = value; } }, links: [] };
  const chrome = {
    runtime: { id: "test", lastError: undefined, onMessage: { addListener() {} }, sendMessage(value: any, callback: () => void) { states.push(value.state); callback(); } },
    storage: {
      local: { get(defaults: any, callback: (settings: any) => void) { callback({ ...defaults, language }); } },
      onChanged: { addListener(listener: typeof changed) { changed = listener; } },
    },
  };
  const window = {
    location: { hostname: "mail.google.com" },
    setTimeout(callback: () => void) { scheduled = callback; return 1; },
    clearTimeout() {}, addEventListener() {}, removeEventListener() {},
  };
  vm.runInNewContext(readScript("i18n.js") + readScript("content.js"), {
    chrome, window, document: doc,
    PHISHGUARD_MAIL_SELECTORS: { gmail: { provider: "Gmail", hosts: ["mail.google.com"], messageRoots: [] } },
    PGMailExtractor: { extractVisibleMessage: () => msg },
    PhishGuardEngine: { analyzeVisibleMessage: () => ({ signals: [], risk: { level: "high", score: 80, rationale: ["Domena podszywa się pod PayPal"] } }) },
    MutationObserver: class { observe() {} disconnect() {} },
  });
  scheduled?.();
  assert.equal(banner.children[0].children[0].textContent, "PhishGuard: high risk");
  assert.equal(banner.children[0].children[1].children[0].textContent, "Domain impersonates PayPal");
  assert.equal(banner.children[1].textContent, "Dismiss");
  language = "pl";
  changed?.({ language: { newValue: "pl" } }, "local");
  scheduled?.();
  assert.equal(banner.children[0].children[0].textContent, "PhishGuard: wysokie ryzyko");
  assert.equal(banner.children[0].children[1].children[0].textContent, "Domena podszywa się pod PayPal");
  assert.equal(states[0].risk.score, states[1].risk.score);
  assert.equal(states[0].risk.level, states[1].risk.level);
});
