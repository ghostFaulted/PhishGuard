"use strict";

const tabStates = new Map();
const DEFAULT_SETTINGS = {
  enabled: true,
  sensitivity: "standard",
  trustedDomains: [],
  notifications: true,
};

function setBadge(tabId, state) {
  const level = state?.risk?.level;
  const badge = level === "high" ? "WYS" : level === "medium" ? "ŚR" : level === "low" ? "N" : "";
  const color = level === "high" ? "#a51f2d" : level === "medium" ? "#a65b00" : "#17734f";
  chrome.action.setBadgeText({ tabId, text: badge });
  if (badge) chrome.action.setBadgeBackgroundColor({ tabId, color });
  chrome.action.setTitle({
    tabId,
    title: level
      ? `PhishGuard: ryzyko ${level === "high" ? "wysokie" : level === "medium" ? "średnie" : "niskie"}`
      : "PhishGuard — brak rozpoznanej wiadomości",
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
  setBadge(tabId, state);

  const highRiskStarted = state.risk?.level === "high" && previous?.risk?.level !== "high";
  if (highRiskStarted) {
    chrome.storage.local.get(DEFAULT_SETTINGS, (settings) => {
      if (chrome.runtime.lastError || settings.notifications === false || settings.enabled === false) return;
      chrome.notifications.create(`phishguard-high-${tabId}`, {
        type: "basic",
        iconUrl: chrome.runtime.getURL("icons/icon128.png"),
        title: "PhishGuard: wysokie ryzyko",
        message: "Wiadomość zawiera mocne sygnały ostrzegawcze. Nie otwieraj linków ani załączników.",
        priority: 1,
      }, () => {
        void chrome.runtime.lastError;
      });
    });
  }
  sendResponse?.({ ok: true });
  return false;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tabStates.delete(tabId);
});

function clearTabState(tabId) {
  tabStates.delete(tabId);
  chrome.action.setBadgeText({ tabId, text: "" });
  chrome.action.setTitle({ tabId, title: "PhishGuard — otwórz wiadomość, aby ją sprawdzić" });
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
