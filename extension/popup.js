"use strict";

const i18n = globalThis.PGI18n;
let language = "en";
let currentState = null;
const t = (key, ...values) => i18n.t(language, key, ...values);

const statusPanel = document.getElementById("status");
const providerLabel = document.getElementById("provider");
const title = document.getElementById("risk-title");
const score = document.getElementById("risk-score");
const reasonsList = document.getElementById("reason-list");
const recommendation = document.getElementById("recommendation");

function setReasons(reasons) {
  reasonsList.replaceChildren();
  const entries = reasons.length
    ? reasons.slice(0, 5)
    : ["Brak sygnałów objętych regułami nie potwierdza bezpieczeństwa wiadomości."];
  entries.forEach((reason) => {
    const item = document.createElement("li");
    item.textContent = i18n.display(language, reason);
    reasonsList.append(item);
  });
}

function render(state) {
  currentState = state;
  statusPanel.className = "status";
  score.textContent = "";
  if (!state || state.status !== "recognized" || !state.risk) {
    statusPanel.classList.add("status-neutral");
    providerLabel.textContent = t("Nie rozpoznano otwartej wiadomości");
    title.textContent = t("Brak wyniku");
    recommendation.textContent = t("Otwórz wiadomość w Gmailu lub Outlooku. Brak wyniku nie oznacza, że wiadomość jest bezpieczna.");
    setReasons(["Obsługiwane są tylko widoczne wiadomości w Gmailu i Outlooku.", "Selektory mogą wymagać aktualizacji po zmianie interfejsu poczty."]);
    return;
  }

  const level = state.risk.level;
  const labels = { low: "Ryzyko niskie", medium: "Ryzyko średnie", high: "Ryzyko wysokie" };
  statusPanel.classList.add(`status-${level}`);
  providerLabel.textContent = t("{0} · otwarta wiadomość", state.provider);
  title.textContent = t(labels[level] || "Ryzyko nieznane");
  score.textContent = t("Wynik reguł lokalnych: {0}/100", state.risk.score);
  setReasons(state.risk.rationale || []);

  if (level === "high") {
    recommendation.textContent = t("Nie klikaj linków ani nie otwieraj załączników. Skontaktuj się z nadawcą innym, znanym kanałem.");
  } else if (level === "medium") {
    recommendation.textContent = t("Zatrzymaj się i sprawdź nadawcę oraz rzeczywiste adresy linków. Nie podawaj danych logowania.");
  } else {
    recommendation.textContent = t("Nie wykryto znanych sygnałów ostrzegawczych. Nadal sprawdź nadawcę i cel linków przed działaniem.");
  }
}

function showNoResult() {
  render(null);
}

i18n.bindLanguageToggle(document, chrome, next => {
  language = next;
  render(currentState);
}, lang => {
  document.getElementById("language-toggle").title = i18n.t(lang, "Nie udało się zapisać języka.");
});

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  if (chrome.runtime.lastError || !tabs[0]?.id) {
    showNoResult();
    return;
  }
  chrome.tabs.sendMessage(tabs[0].id, { type: "PHISHGUARD_GET_STATE" }, (state) => {
    if (chrome.runtime.lastError) {
      showNoResult();
      return;
    }
    render(state);
  });
});

document.getElementById("open-options").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});
