const EMAIL_REGEX = /[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const SAFE_LINK_HOST_REGEX = /(?:^|\.)safelinks\.protection\.(?:outlook\.com|outlook\.us|office365\.us)$/i;
const RECIPIENT_LABEL_REGEX = /^(?:do|to|dw|cc|udw|bcc)\s*:/i;
const ATTACHMENT_PREFIX_REGEX = /^(?:załączony\s+plik|attached\s+file|załączniki|załącznik|attachments|attachment)\s*[:\-–]?\s*/i;

const DEFAULT_MESSAGE_CONTAINERS = [
  "[role='region'][aria-label='Wiadomość e-mail']",
  "[role='region'][aria-label='Email message']",
  "[aria-label='Wiadomość e-mail']",
  "[aria-label='Email message']",
  "[data-testid*='message-container']",
  "article",
  "[data-testid*='message']",
  "[role='listitem']",
];

const DEFAULT_READING_PANE_CONTAINERS = [
  "[data-app-section='ConversationContainer']",
  "#ReadingPaneContainerId",
  "[aria-label='Okienko odczytu']",
  "[aria-label='Reading Pane']",
  "[aria-label='Reading pane']",
  "[role='main']",
];

function isVisible(element) {
  if (!element || element.hidden || element.getAttribute?.("aria-hidden") === "true") return false;
  return typeof element.getClientRects !== "function" || element.getClientRects().length > 0;
}

function matchesAnySelector(element, selectors) {
  if (!element || !Array.isArray(selectors) || typeof element.matches !== "function") return false;
  return selectors.some((selector) => {
    try {
      return element.matches(selector);
    } catch {
      return false;
    }
  });
}

function closestAll(element, selectors) {
  if (!element || !Array.isArray(selectors) || typeof element.closest !== "function") return [];
  const results = [];
  const seen = new Set();
  for (const selector of selectors) {
    try {
      const match = element.closest(selector);
      if (match && !seen.has(match)) {
        seen.add(match);
        results.push(match);
      }
    } catch {
      // Ignore unsupported selectors in older engines or test mocks.
    }
  }
  return results;
}

function queryFirstVisible(document, selectors, scope = document) {
  if (!scope || typeof scope.querySelectorAll !== "function") return null;
  for (const selector of selectors) {
    let matches;
    try {
      matches = scope.querySelectorAll(selector);
    } catch {
      continue;
    }
    for (const element of matches) {
      if (isVisible(element)) return element;
    }
  }
  return null;
}

function resolveScopes(root, selectors) {
  const rootIsBody = matchesAnySelector(root, selectors.body);
  const start = rootIsBody && root.parentElement ? root.parentElement : root;
  const messageContainers = selectors.messageContainers || DEFAULT_MESSAGE_CONTAINERS;
  const readingPaneContainers = selectors.readingPane || DEFAULT_READING_PANE_CONTAINERS;

  const messageContainer = closestAll(start, messageContainers)[0] || null;
  const readingPanes = closestAll(start, readingPaneContainers);
  const scope = messageContainer || readingPanes[0] || root;
  return { scope, readingPanes };
}

function isRecipientElement(element) {
  const ariaLabel = element?.getAttribute?.("aria-label") || "";
  return RECIPIENT_LABEL_REGEX.test(ariaLabel.trim());
}

function collectVisibleCandidates(scope, selectors) {
  if (!scope || typeof scope.querySelectorAll !== "function") return [];
  const results = [];
  const seen = new Set();
  for (const selector of selectors) {
    let matches;
    try {
      matches = scope.querySelectorAll(selector);
    } catch {
      continue;
    }
    for (const element of matches) {
      if (seen.has(element) || !isVisible(element) || isRecipientElement(element)) continue;
      seen.add(element);
      results.push(element);
    }
  }
  return results;
}

function querySender(document, selectors, scope, readingPanes, root) {
  const scopesToSearch = [scope];
  for (const pane of readingPanes) {
    if (!scopesToSearch.includes(pane)) scopesToSearch.push(pane);
  }
  if (readingPanes.length === 0 && scope === root) scopesToSearch.push(document);

  let fallback = null;
  for (const searchScope of scopesToSearch) {
    const candidates = collectVisibleCandidates(searchScope, selectors);
    const withAddress = candidates.find((candidate) => findAddress(candidate));
    if (withAddress) return withAddress;
    if (!fallback && candidates[0]) fallback = candidates[0];
  }
  return fallback;
}

function textOf(element) {
  return (element?.innerText || element?.textContent || "").replace(/\s+/g, " ").trim();
}

function findAddress(sender) {
  if (!sender) return "";
  const candidates = [
    sender.getAttribute("email"),
    sender.getAttribute("data-email"),
    sender.getAttribute("aria-label"),
    sender.getAttribute("title"),
    sender.getAttribute("data-hovercard-id"),
    textOf(sender),
  ];
  for (const value of candidates) {
    const match = (value || "").match(EMAIL_REGEX);
    if (match) return match[0];
  }
  return "";
}

function cleanDisplayName(raw, emailAddress) {
  let value = (raw || "").trim();
  if (emailAddress) {
    const escaped = emailAddress.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    value = value.replace(new RegExp(escaped, "ig"), "");
  }
  return value
    .replace(/^(?:od|from|nadawca|sender)\s*:\s*/i, "")
    .replace(/[<>()[\]"]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s,:;–-]+|[\s,:;–-]+$/g, "")
    .trim();
}

function findDisplayName(sender, emailAddress) {
  if (!sender) return "";
  const explicitName = sender.getAttribute("name") || sender.getAttribute("data-name");
  if (explicitName) {
    const cleaned = cleanDisplayName(explicitName, emailAddress);
    if (cleaned) return cleaned;
  }
  const textName = cleanDisplayName(textOf(sender), emailAddress);
  if (textName) return textName;

  const title = sender.getAttribute("title");
  if (title) {
    const cleanedTitle = cleanDisplayName(title, emailAddress);
    if (cleanedTitle) return cleanedTitle;
  }

  const ariaLabel = sender.getAttribute("aria-label");
  if (ariaLabel) {
    const cleanedAria = cleanDisplayName(ariaLabel, emailAddress);
    if (cleanedAria) return cleanedAria;
  }

  return "";
}

function unwrapSafeLink(rawHref, originalSrc = "") {
  if (!rawHref || !/^https?:\/\//i.test(rawHref)) return rawHref || "";
  try {
    const parsed = new URL(rawHref);
    if (!SAFE_LINK_HOST_REGEX.test(parsed.hostname.toLowerCase())) {
      return rawHref;
    }
    const target = parsed.searchParams.get("url") || originalSrc;
    if (!target) return rawHref;
    const targetUrl = new URL(target);
    if (!/^https?:$/i.test(targetUrl.protocol)) return rawHref;
    return targetUrl.href;
  } catch {
    return rawHref;
  }
}

function cleanAttachmentName(element) {
  const role = (element.getAttribute?.("role") || "").toLowerCase();
  if (role === "listbox" || role === "list") return "";
  const raw = (
    element.getAttribute("download_url")
    || element.getAttribute("title")
    || element.getAttribute("aria-label")
    || textOf(element)
    || ""
  ).trim();
  if (!raw) return "";
  const cleaned = raw.replace(ATTACHMENT_PREFIX_REGEX, "").trim();
  return cleaned;
}

function extractVisibleMessage(document, selectors) {
  const roots = selectors.messageRoots.flatMap((selector) => {
    try {
      return [...document.querySelectorAll(selector)];
    } catch {
      return [];
    }
  });
  const visibleRoots = [...new Set(roots.filter(isVisible))];
  const root = visibleRoots.at(-1);
  if (!root) return null;

  const { scope, readingPanes } = resolveScopes(root, selectors);
  const subjectScopes = [scope, ...readingPanes.filter((pane) => pane !== scope)];
  let subjectElement = null;
  for (const searchScope of subjectScopes) {
    subjectElement = queryFirstVisible(document, selectors.subject, searchScope);
    if (subjectElement) break;
  }
  if (!subjectElement && readingPanes.length === 0) {
    subjectElement = queryFirstVisible(document, selectors.subject);
  }

  const bodyElement = (matchesAnySelector(root, selectors.body) ? root : null)
    || queryFirstVisible(document, selectors.body, root)
    || (scope !== root ? queryFirstVisible(document, selectors.body, scope) : null);

  if (!subjectElement || !bodyElement) return null;

  const sender = querySender(document, selectors.sender, scope, readingPanes, root);
  const emailAddress = findAddress(sender);
  const displayName = findDisplayName(sender, emailAddress);
  const bodyText = textOf(bodyElement);

  const links = [...bodyElement.querySelectorAll("a[href]")].filter(isVisible).map((anchor) => {
    const rawHref = anchor.href || anchor.getAttribute("href") || "";
    const originalSrc = anchor.getAttribute("originalsrc") || anchor.getAttribute("data-originalsrc") || "";
    const href = unwrapSafeLink(rawHref, originalSrc);
    return {
      text: textOf(anchor) || anchor.getAttribute("aria-label") || "odnośnik",
      href,
      rawHref,
      element: anchor,
    };
  }).filter((link) => /^https?:\/\//i.test(link.href));

  const linkDetails = links.map((link) => `Odnośnik „${link.text}” prowadzi do: ${link.href}`).join("\n");
  const body = [bodyText, linkDetails].filter(Boolean).join("\n\n");

  const attachmentScope = scope === root && readingPanes[0] ? readingPanes[0] : scope;
  const attachmentNames = [...new Set(
    selectors.attachments.flatMap((selector) => {
      try {
        return [...attachmentScope.querySelectorAll(selector)];
      } catch {
        return [];
      }
    })
      .filter(isVisible)
      .map(cleanAttachmentName)
      .filter(Boolean),
  )];

  const subjectText = textOf(subjectElement);
  if (!emailAddress || !subjectText || !body.trim()) return null;
  return {
    input: {
      displayName,
      emailAddress,
      subject: subjectText,
      body: attachmentNames.length
        ? `${body}\n\nWidoczne nazwy załączników: ${attachmentNames.join(", ")}`
        : body,
    },
    links,
    attachmentNames,
    root,
  };
}

globalThis.PGMailExtractor = { extractVisibleMessage, isVisible, unwrapSafeLink };
