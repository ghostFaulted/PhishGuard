function isVisible(element) {
  if (!element || element.hidden || element.getAttribute?.("aria-hidden") === "true") return false;
  return typeof element.getClientRects !== "function" || element.getClientRects().length > 0;
}

function queryFirstVisible(document, selectors, scope = document) {
  for (const selector of selectors) {
    const matches = scope.querySelectorAll(selector);
    for (const element of matches) {
      if (isVisible(element)) return element;
    }
  }
  return null;
}

function messageScope(root) {
  return root.closest?.("article, [data-testid*='message'], [role='listitem']") || root;
}

function querySender(document, selectors, scope) {
  const candidates = [...new Set(selectors.flatMap((selector) => [
    ...scope.querySelectorAll(selector),
    ...document.querySelectorAll(selector),
  ]).filter(isVisible))];
  return candidates.find((candidate) => findAddress(candidate)) || candidates[0] || null;
}

function textOf(element) {
  return (element?.innerText || element?.textContent || "").replace(/\s+/g, " ").trim();
}

function findAddress(sender) {
  if (!sender) return "";
  const candidates = [
    sender.getAttribute("email"),
    sender.getAttribute("data-email"),
    sender.getAttribute("title"),
    sender.getAttribute("data-hovercard-id"),
    textOf(sender),
  ];
  return candidates.map((value) => value || "").find((value) =>
    /[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(value),
  )?.match(/[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || "";
}

function findDisplayName(sender, emailAddress) {
  if (!sender) return "";
  const explicitName = sender.getAttribute("name") || sender.getAttribute("data-name");
  if (explicitName) return explicitName.trim();
  const title = sender.getAttribute("title");
  if (title && !title.includes("@")) return title.trim();
  return textOf(sender).replace(emailAddress, "").replace(/[<>()[\]]/g, "").trim();
}

function extractVisibleMessage(document, selectors) {
  const roots = selectors.messageRoots.flatMap((selector) => [
    ...document.querySelectorAll(selector),
  ]);
  const root = roots.filter(isVisible).at(-1);
  if (!root) return null;

  const scope = messageScope(root);
  const subjectElement = queryFirstVisible(document, selectors.subject, scope)
    || queryFirstVisible(document, selectors.subject);
  const bodyElement = queryFirstVisible(document, selectors.body, root)
    || queryFirstVisible(document, selectors.body);
  if (!subjectElement || !bodyElement) return null;

  const sender = querySender(document, selectors.sender, scope);
  const emailAddress = findAddress(sender);
  const displayName = findDisplayName(sender, emailAddress);
  const bodyText = textOf(bodyElement);
  const links = [...bodyElement.querySelectorAll("a[href]")].filter(isVisible).map((anchor) => ({
    text: textOf(anchor) || anchor.getAttribute("aria-label") || "odnośnik",
    href: anchor.href || anchor.getAttribute("href") || "",
    element: anchor,
  })).filter((link) => /^https?:\/\//i.test(link.href));
  const linkDetails = links.map((link) => `Odnośnik „${link.text}” prowadzi do: ${link.href}`).join("\n");
  const body = [bodyText, linkDetails].filter(Boolean).join("\n\n");
  const attachmentNames = [...new Set(
    selectors.attachments.flatMap((selector) => [...scope.querySelectorAll(selector)])
      .filter(isVisible)
      .map((element) =>
        element.getAttribute("download_url")
        || element.getAttribute("title")
        || element.getAttribute("aria-label")
        || textOf(element),
      )
      .map((value) => value.trim())
      .filter(Boolean),
  )];

  if (!emailAddress || !textOf(subjectElement) || !body.trim()) return null;
  return {
    input: {
      displayName,
      emailAddress,
      subject: textOf(subjectElement),
      body: attachmentNames.length
        ? `${body}\n\nWidoczne nazwy załączników: ${attachmentNames.join(", ")}`
        : body,
    },
    links,
    attachmentNames,
    root,
  };
}

globalThis.PGMailExtractor = { extractVisibleMessage, isVisible };
