"use strict";

if (typeof importScripts === "function" && !globalThis.PGI18n) importScripts("i18n.js");
const i18n = globalThis.PGI18n;
let language = "en";
const t = key => i18n.t(language, key);

const tabStates = new Map();
const DEFAULT_SETTINGS = {
  enabled: true,
  sensitivity: "standard",
  trustedDomains: [],
  notifications: true,
  language: "en",
};

function setBadge(tabId, state) {
  const level = state?.risk?.level;
  const badge = level === "high" ? t("WYS") : level === "medium" ? t("ŚR") : level === "low" ? t("N") : "";
  const color = level === "high" ? "#a51f2d" : level === "medium" ? "#a65b00" : "#17734f";
  chrome.action.setBadgeText({ tabId, text: badge });
  if (badge) chrome.action.setBadgeBackgroundColor({ tabId, color });
  chrome.action.setTitle({
    tabId,
    title: level
      ? t(level === "high" ? "PhishGuard: wysokie ryzyko" : level === "medium" ? "PhishGuard: średnie ryzyko" : "PhishGuard: niskie ryzyko")
      : t("PhishGuard — brak rozpoznanej wiadomości"),
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "PHISHGUARD_ANALYSIS_UPDATE" || typeof sender.tab?.id !== "number") return;
  const tabId = sender.tab.id;
  const previous = tabStates.get(tabId);
  const state = {
    status: message.state?.status === "recognized" ? "recognized" : "unrecognized",
    provider: typeof message.state?.provider === "string" ? message.state.provider : "",
    risk: message.state?.risk && ["low", "medium", "high"].includes(message.state.risk.level)
      ? {
        level: message.state.risk.level,
        score: Number.isFinite(message.state.risk.score) ? message.state.risk.score : 0,
        rationale: Array.isArray(message.state.risk.rationale)
          ? message.state.risk.rationale.filter((item) => typeof item === "string").slice(0, 8)
          : [],
        signalTitles: Array.isArray(message.state.risk.signalTitles)
          ? message.state.risk.signalTitles.filter((item) => typeof item === "string").slice(0, 8)
          : [],
      }
      : null,
  };
  tabStates.set(tabId, state);
  const highRiskStarted = state.risk?.level === "high" && previous?.risk?.level !== "high";
  chrome.storage.local.get(DEFAULT_SETTINGS, (settings) => {
      const storageError = chrome.runtime.lastError;
      if (!storageError) language = i18n.language(settings.language);
      if (!tabStates.has(tabId)) return;
      setBadge(tabId, tabStates.get(tabId));
      if (storageError || !highRiskStarted || tabStates.get(tabId)?.risk?.level !== "high" || settings.notifications === false || settings.enabled === false) return;
      chrome.notifications.create(`phishguard-high-${tabId}`, {
        type: "basic",
        iconUrl: chrome.runtime.getURL("icons/icon128.png"),
        title: t("PhishGuard: wysokie ryzyko"),
        message: t("Wiadomość zawiera mocne sygnały ostrzegawcze. Nie otwieraj linków ani załączników."),
        priority: 1,
      }, () => {
        void chrome.runtime.lastError;
      });
  });
  sendResponse?.({ ok: true });
  return false;
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.language) return;
  language = i18n.language(changes.language.newValue);
  for (const [tabId, state] of tabStates) setBadge(tabId, state);
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tabStates.delete(tabId);
});

function clearTabState(tabId) {
  tabStates.delete(tabId);
  chrome.action.setBadgeText({ tabId, text: "" });
  chrome.action.setTitle({ tabId, title: t("PhishGuard — otwórz wiadomość, aby ją sprawdzić") });
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "loading") {
    clearTabState(tabId);
    return;
  }
  if (typeof changeInfo.url === "string") {
    chrome.tabs.sendMessage(tabId, { type: "PHISHGUARD_REANALYZE" }, () => {
      if (chrome.runtime.lastError) {
        clearTabState(tabId);
      }
    });
  }
});
