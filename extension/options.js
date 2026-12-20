"use strict";

const i18n = globalThis.PGI18n;
let language = "en";
const t = (key, ...values) => i18n.t(language, key, ...values);
const defaults = {
  enabled: true,
  sensitivity: "standard",
  trustedDomains: [],
  notifications: true,
};
const form = document.getElementById("settings-form");
const status = document.getElementById("save-status");

function showStatus(message, isError = false) {
  status.textContent = i18n.display(language, message);
  status.classList.toggle("is-error", isError);
}

function normalizeDomain(value) {
  const candidate = value.trim().toLowerCase().replace(/^\*\./, "");
  if (!candidate) return "";
  if (candidate.length > 253 || /[/:@?#\s]/.test(candidate)) {
    throw new Error(`Nieprawidłowa domena: ${value}`);
  }
  const labels = candidate.replace(/\.$/, "").split(".");
  if (labels.length < 2 || labels.some((label) =>
    !/^(?!-)[a-z0-9-]{1,63}(?<!-)$/.test(label),
  )) {
    throw new Error(`Nieprawidłowa domena: ${value}`);
  }
  return candidate.replace(/\.$/, "");
}

i18n.bindLanguageToggle(document, chrome, next => {
  language = next;
  status.textContent = "";
}, lang => showStatus(i18n.t(lang, "Nie udało się zapisać języka."), true));

chrome.storage.local.get(defaults, (settings) => {
  if (chrome.runtime.lastError) {
    showStatus("Nie udało się odczytać ustawień.", true);
    return;
  }
  document.getElementById("enabled").checked = settings.enabled !== false;
  document.getElementById("notifications").checked = settings.notifications !== false;
  document.getElementById("sensitivity").value = ["low", "standard", "high"].includes(settings.sensitivity)
    ? settings.sensitivity
    : "standard";
  document.getElementById("trusted-domains").value = Array.isArray(settings.trustedDomains)
    ? settings.trustedDomains.join("\n")
    : "";
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    const domains = [...new Set(
      document.getElementById("trusted-domains").value
        .split(/[\n,;]/)
        .map(normalizeDomain)
        .filter(Boolean),
    )];
    const sensitivity = document.getElementById("sensitivity").value;
    if (!["low", "standard", "high"].includes(sensitivity)) {
      throw new Error("Wybierz jedną z dostępnych czułości.");
    }
    chrome.storage.local.set({
      enabled: document.getElementById("enabled").checked,
      notifications: document.getElementById("notifications").checked,
      sensitivity,
      trustedDomains: domains,
    }, () => {
      if (chrome.runtime.lastError) {
        showStatus("Nie udało się zapisać ustawień. Spróbuj ponownie.", true);
        return;
      }
      showStatus("Ustawienia zapisano. Nie zawierają treści wiadomości.");
    });
  } catch (error) {
    showStatus(error instanceof Error ? error.message : "Sprawdź wpisane domeny.", true);
  }
});
