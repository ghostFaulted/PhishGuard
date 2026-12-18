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
  const elements = Object.fromEntries(ids.map((id) => [id, makeElement(id)]));
  return {
    elements,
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
  vm.runInNewContext(readScript("options.js"), { chrome, document });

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
  assert.match(document.elements["save-status"].textContent, /zapisano/);

  document.elements["trusted-domains"].value = "https://mail.google.com";
  document.elements["settings-form"].listeners.get("submit")?.({ preventDefault() {} });
  assert.equal(saved.length, 1);
  assert.match(document.elements["save-status"].textContent, /Nieprawidłowa domena/);
});

test("popup shows the current high-risk result, actions, and safe next steps", () => {
  const ids = ["status", "provider", "risk-title", "risk-score", "reason-list", "recommendation", "open-options"];
  const document = makeDocument(ids);
  const sentMessages: unknown[] = [];
  let optionsOpened = false;
  const chrome = {
    runtime: { lastError: undefined, openOptionsPage: () => { optionsOpened = true; } },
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
  vm.runInNewContext(readScript("popup.js"), { chrome, document });

  assert.deepEqual(JSON.parse(JSON.stringify(sentMessages)), [{ type: "PHISHGUARD_GET_STATE" }]);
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
      local: {
        get(defaults: Record<string, unknown>, callback: (value: Record<string, unknown>) => void) {
          callback(defaults);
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
  vm.runInNewContext(readScript("background.js"), { chrome, Map });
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
  assert.deepEqual(JSON.parse(JSON.stringify(badges[0])), { tabId: 12, text: "WYS" });
  update(null);
  update("medium");
  assert.deepEqual(JSON.parse(JSON.stringify(badges.at(-1))), { tabId: 12, text: "ŚR" });
  update("high");
  assert.equal(notifications.length, 2);
});

test("popup and options use Polish labels, keyboard-visible focus, and narrow layouts", () => {
  const popup = readScript("popup.html");
  const popupCss = readScript("popup.css");
  const options = readScript("options.html");
  const optionsCss = readScript("options.css");
  assert.match(popup, /<html lang="pl">/);
  assert.match(options, /<html lang="pl">/);
  assert.match(popupCss, /:focus-visible/);
  assert.match(optionsCss, /:focus-visible/);
  assert.match(popupCss, /max-width: 320px/);
  assert.match(optionsCss, /max-width: 480px/);
  assert.match(options, /for="trusted-domains"/);
});
