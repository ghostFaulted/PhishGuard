(() => {
  "use strict";

  const selectorsByProvider = globalThis.PHISHGUARD_MAIL_SELECTORS;
  const engine = globalThis.PhishGuardEngine;
  const i18n = globalThis.PGI18n;
  let language = "en";
  const t = key => i18n.t(language, key);
  const BANNER_ID = "phishguard-warning";
  const LINK_CLASS = "phishguard-suspicious-link";
  const DEFAULT_SETTINGS = {
    enabled: true,
    sensitivity: "standard",
    trustedDomains: [],
    notifications: true,
    language: "en",
  };

  let lastFingerprint = "";
  let latestState = { status: "unrecognized", provider: "", risk: null };
  let debounceTimer;
  let isClosedForMessage = false;
  let contextInvalidated = false;
  let observer = null;

  function isExtensionContextValid() {
    if (contextInvalidated) return false;
    try {
      return Boolean(
        typeof chrome !== "undefined"
        && chrome.runtime
        && chrome.runtime.id
        && chrome.storage
        && chrome.storage.local,
      );
    } catch {
      return false;
    }
  }

  function handleContextInvalidated() {
    if (contextInvalidated) return;
    contextInvalidated = true;
    window.clearTimeout(debounceTimer);
    observer?.disconnect();
    window.removeEventListener("hashchange", scheduleAnalysis);
    window.removeEventListener("popstate", scheduleAnalysis);
  }

  function fingerprint(extracted) {
    const input = extracted.input;
    return [input.displayName, input.emailAddress, input.subject, input.body].join("\u241f");
  }

  function clearDecorations() {
    document.getElementById(BANNER_ID)?.remove();
    document.querySelectorAll(`.${LINK_CLASS}`).forEach((link) => {
      link.classList.remove(LINK_CLASS);
      link.removeAttribute("data-phishguard-link");
    });
  }

  function sendState(state) {
    latestState = state;
    if (!isExtensionContextValid()) {
      handleContextInvalidated();
      return;
    }
    try {
      chrome.runtime.sendMessage({ type: "PHISHGUARD_ANALYSIS_UPDATE", state }, () => {
        // A closed service worker during navigation is not an analysis failure.
        try {
          void chrome.runtime?.lastError;
        } catch {
          handleContextInvalidated();
        }
      });
    } catch {
      handleContextInvalidated();
    }
  }

  function insertBanner(root, report) {
    if (isClosedForMessage || (report.risk.level !== "high" && report.risk.level !== "medium")) return;
    const banner = document.createElement("section");
    banner.id = BANNER_ID;
    banner.className = `pg-banner pg-${report.risk.level}`;
    banner.setAttribute("role", report.risk.level === "high" ? "alert" : "status");
    banner.setAttribute("aria-live", report.risk.level === "high" ? "assertive" : "polite");

    const content = document.createElement("div");
    content.className = "pg-banner-content";
    const heading = document.createElement("strong");
    heading.textContent = report.risk.level === "high"
      ? t("PhishGuard: wysokie ryzyko")
      : t("PhishGuard: średnie ryzyko");
    const reasons = document.createElement("ul");
    report.risk.rationale.slice(0, 3).forEach((reason) => {
      const item = document.createElement("li");
      item.textContent = i18n.display(language, reason);
      reasons.append(item);
    });
    content.append(heading, reasons);

    const dismiss = document.createElement("button");
    dismiss.type = "button";
    dismiss.className = "pg-dismiss";
    dismiss.setAttribute("aria-label", t("Zamknij ostrzeżenie PhishGuard dla tej wiadomości"));
    dismiss.textContent = t("Zamknij");
    dismiss.addEventListener("click", () => {
      isClosedForMessage = true;
      banner.remove();
    });
    banner.append(content, dismiss);
    root.prepend(banner);
  }

  function annotateSuspiciousLinks(extracted, report) {
    if (report.risk.level === "low") return;
    const suspicious = report.signals.filter((signal) =>
      signal.category === "link" || signal.category === "domain",
    );
    if (!suspicious.length) return;
    for (const link of extracted.links) {
      let parsed;
      try {
        parsed = new URL(link.href);
      } catch {
        continue;
      }
      const host = parsed.hostname.toLowerCase();
      const hrefLower = parsed.href.toLowerCase();
      const isFlagged = suspicious.some((signal) =>
        signal.highlights.some((highlight) => {
          const text = (highlight.text || "").trim().toLowerCase();
          if (!text) return false;
          if (text === "http://" && parsed.protocol === "http:") return true;
          if (text.includes(host)) return true;
          return text.includes(".") && (host.includes(text) || hrefLower.includes(text));
        }),
      );
      if (isFlagged) {
        link.element.classList.add(LINK_CLASS);
        link.element.setAttribute("data-phishguard-link", "true");
      }
    }
  }

  function analyze(provider, config, settings) {
    language = i18n.language(settings.language);
    if (!settings.enabled) {
      clearDecorations();
      lastFingerprint = "";
      isClosedForMessage = false;
      sendState({ status: "unrecognized", provider, risk: null });
      return;
    }

    const extracted = globalThis.PGMailExtractor?.extractVisibleMessage(document, config);
    if (!extracted) {
      clearDecorations();
      lastFingerprint = "";
      isClosedForMessage = false;
      sendState({ status: "unrecognized", provider, risk: null });
      return;
    }

    const currentFingerprint = fingerprint(extracted);
    if (currentFingerprint !== lastFingerprint) {
      lastFingerprint = currentFingerprint;
      isClosedForMessage = false;
    }
    clearDecorations();

    const report = engine.analyzeVisibleMessage(extracted.input, {
      sensitivity: settings.sensitivity,
      trustedDomains: settings.trustedDomains,
    });
    annotateSuspiciousLinks(extracted, report);
    insertBanner(extracted.root, report);
    const risk = {
      level: report.risk.level,
      score: report.risk.score,
      rationale: report.risk.rationale,
      signalTitles: report.signals.map((signal) => signal.title),
    };
    sendState({ status: "recognized", provider, risk });
  }

  function resolveProviderConfig() {
    const providers = Object.values(selectorsByProvider || {});
    const hostname = (window.location?.hostname || "").toLowerCase();
    if (hostname) {
      const byHost = providers.find((candidate) =>
        Array.isArray(candidate.hosts) && candidate.hosts.some((host) =>
          hostname === host || hostname.endsWith(`.${host}`),
        ),
      );
      if (byHost) return byHost;
    }
    return providers.find((candidate) =>
      candidate.messageRoots.some((selector) => {
        try {
          return Boolean(document.querySelector(selector));
        } catch {
          return false;
        }
      }),
    ) || null;
  }

  function scheduleAnalysis() {
    if (!isExtensionContextValid()) {
      handleContextInvalidated();
      return;
    }
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      if (!isExtensionContextValid()) {
        handleContextInvalidated();
        return;
      }
      try {
        chrome.storage.local.get(DEFAULT_SETTINGS, (settings) => {
          if (!isExtensionContextValid()) {
            handleContextInvalidated();
            return;
          }
          try {
            if (chrome.runtime?.lastError) return;
          } catch {
            handleContextInvalidated();
            return;
          }
          const config = resolveProviderConfig();
          if (!config) {
            clearDecorations();
            lastFingerprint = "";
            isClosedForMessage = false;
            sendState({ status: "unrecognized", provider: "", risk: null });
            return;
          }
          analyze(config.provider, config, settings);
        });
      } catch {
        handleContextInvalidated();
      }
    }, 220);
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "PHISHGUARD_GET_STATE") {
      sendResponse(latestState);
      return false;
    }
    if (message?.type === "PHISHGUARD_REANALYZE") {
      scheduleAnalysis();
      sendResponse({ ok: true });
      return false;
    }
  });

  window.addEventListener("hashchange", scheduleAnalysis);
  window.addEventListener("popstate", scheduleAnalysis);

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && Object.keys(changes).some((key) =>
      ["enabled", "sensitivity", "trustedDomains", "notifications", "language"].includes(key),
    )) scheduleAnalysis();
  });

  observer = new MutationObserver((records) => {
    const isOnlyBannerChange = records.every((record) => {
      if (record.type === "characterData") {
        return Boolean(record.target.parentElement?.closest(`#${BANNER_ID}`));
      }
      const changedNodes = [...record.addedNodes, ...record.removedNodes];
      return changedNodes.length > 0 && changedNodes.every((node) =>
        node.nodeType !== Node.ELEMENT_NODE
        || node.id === BANNER_ID
        || Boolean(node.closest?.(`#${BANNER_ID}`)),
      );
    });
    if (!isOnlyBannerChange) scheduleAnalysis();
  });
  observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true });
  scheduleAnalysis();
})();
