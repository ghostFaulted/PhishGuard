"use strict";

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
    item.textContent = reason;
    reasonsList.append(item);
  });
}

function render(state) {
  statusPanel.className = "status";
  score.textContent = "";
  if (!state || state.status !== "recognized" || !state.risk) {
    statusPanel.classList.add("status-neutral");
    providerLabel.textContent = "Nie rozpoznano otwartej wiadomości";
    title.textContent = "Brak wyniku";
    recommendation.textContent = "Otwórz wiadomość w Gmailu lub Outlooku. Brak wyniku nie oznacza, że wiadomość jest bezpieczna.";
    setReasons(["Obsługiwane są tylko widoczne wiadomości w Gmailu i Outlooku.", "Selektory mogą wymagać aktualizacji po zmianie interfejsu poczty."]);
    return;
  }

  const level = state.risk.level;
  const labels = { low: "niskie", medium: "średnie", high: "wysokie" };
  statusPanel.classList.add(`status-${level}`);
  providerLabel.textContent = `${state.provider} · otwarta wiadomość`;
  title.textContent = `Ryzyko ${labels[level] || "nieznane"}`;
  score.textContent = `Wynik reguł lokalnych: ${state.risk.score}/100`;
  setReasons(state.risk.rationale || []);

  if (level === "high") {
    recommendation.textContent = "Nie klikaj linków ani nie otwieraj załączników. Skontaktuj się z nadawcą innym, znanym kanałem.";
  } else if (level === "medium") {
    recommendation.textContent = "Zatrzymaj się i sprawdź nadawcę oraz rzeczywiste adresy linków. Nie podawaj danych logowania.";
  } else {
    recommendation.textContent = "Nie wykryto znanych sygnałów ostrzegawczych. Nadal sprawdź nadawcę i cel linków przed działaniem.";
  }
}

function showNoResult() {
  render(null);
}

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
