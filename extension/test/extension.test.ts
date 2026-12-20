import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { analyzeMail } from "../../lib/mail-safety/src/index.ts";
import { analyzeVisibleMessage } from "../src/analyze-message.ts";
import "../selectors.js";
import "../src/extract-message.js";

const extractor = (globalThis as typeof globalThis & {
  PGMailExtractor: {
    extractVisibleMessage: (document: unknown, selectors: unknown) => {
      input: { displayName: string; emailAddress: string; subject: string; body: string };
      links: Array<{ href: string; rawHref?: string; text?: string }>;
      attachmentNames: string[];
      root: unknown;
    } | null;
    unwrapSafeLink: (rawHref: string, originalSrc?: string) => string;
  };
}).PGMailExtractor;

const extractVisibleMessage = extractor.extractVisibleMessage;
const unwrapSafeLink = extractor.unwrapSafeLink;

const mailSelectors = (globalThis as typeof globalThis & {
  PHISHGUARD_MAIL_SELECTORS: {
    gmail: Record<string, unknown>;
    outlook: Record<string, unknown>;
  };
}).PHISHGUARD_MAIL_SELECTORS;

function element(
  text: string,
  attributes: Record<string, string> = {},
  children: Record<string, FakeElement[]> = {},
): FakeElement {
  return {
    innerText: text,
    textContent: text,
    hidden: false,
    href: attributes.href ?? "",
    getClientRects: () => [{}],
    getAttribute: (name) => attributes[name] ?? null,
    querySelectorAll: (selector) => children[selector]
      ?? Object.entries(children).find(([key]) => selector.includes(key))?.[1]
      ?? [],
  };
}

interface FakeElement {
  innerText: string;
  textContent: string;
  hidden: boolean;
  href: string;
  getClientRects(): object[];
  getAttribute(name: string): string | null;
  querySelectorAll(selector: string): FakeElement[];
}

function mailFixture(
  provider: "gmail" | "outlook",
  subject: string,
  body: string,
  senderEmail = "alerts@paypa1.example",
  senderName = "PayPal",
) {
  const link = element("Zobacz fakturę", { href: "https://paypa1.example/login" });
  const sender = element(senderName, { email: senderEmail, name: senderName });
  const bodyElement = element(body, {}, { "a[href]": [link] });
  const subjectElement = element(subject);
  const attachment = element("faktura.xlsm");
  const root = element("", {}, {
    ".a3s.aiL": provider === "gmail" ? [bodyElement] : [],
    "[data-testid='message-body']": provider === "outlook" ? [bodyElement] : [],
    "div[role='main'] span[email]": provider === "gmail" ? [sender] : [],
    "[role='main'] [email]": provider === "outlook" ? [sender] : [],
    ".aQH .aV3": provider === "gmail" ? [attachment] : [],
    "[role='main'] [data-testid*='attachment']": provider === "outlook" ? [attachment] : [],
  });
  const document = {
    querySelectorAll(selector: string) {
      if (selector.includes(".adn.ads") || selector.includes("message-body")) return [root];
      if (selector.includes("h2[data-thread-perm-id]") || selector.includes("h1")) {
        return [subjectElement];
      }
      if (selector.includes("span[email]") || selector.includes("[email]")) return [sender];
      return [];
    },
  };
  const selectors = provider === "gmail"
    ? {
      messageRoots: ["div[role='main'] .adn.ads"],
      subject: ["div[role='main'] h2[data-thread-perm-id]"],
      sender: ["div[role='main'] span[email]"],
      body: [".a3s.aiL"],
      attachments: [".aQH .aV3"],
    }
    : {
      messageRoots: ["[role='main'] [data-testid='message-body']"],
      subject: ["[role='main'] h1"],
      sender: ["[role='main'] [email]"],
      body: ["[role='main'] [data-testid='message-body']"],
      attachments: ["[role='main'] [data-testid*='attachment']"],
    };
  return {
    document,
    selectors,
    updateMessage(nextSubject: string, nextBody: string, nextHref: string) {
      subjectElement.innerText = subjectElement.textContent = nextSubject;
      bodyElement.innerText = bodyElement.textContent = nextBody;
      link.href = nextHref;
      link.getAttribute = (name) => name === "href" ? nextHref : null;
    },
  };
}

test("extracts actual link destinations and visible filenames from Gmail", () => {
  const fixture = mailFixture("gmail", "Potwierdź konto", "Drogi Kliencie, sprawdź wiadomość.");
  const result = extractVisibleMessage(fixture.document, fixture.selectors);
  assert.ok(result);
  assert.equal(result.input.emailAddress, "alerts@paypa1.example");
  assert.equal(result.input.subject, "Potwierdź konto");
  assert.equal(result.links[0]?.href, "https://paypa1.example/login");
  assert.match(result.input.body, /https:\/\/paypa1\.example\/login/);
  assert.deepEqual(result.attachmentNames, ["faktura.xlsm"]);
});

test("extracts Outlook messages and returns no result when the view is incomplete", () => {
  const fixture = mailFixture("outlook", "Pilna prośba", "Otwórz załączoną fakturę.");
  const result = extractVisibleMessage(fixture.document, fixture.selectors);
  assert.ok(result);
  assert.equal(result.input.displayName, "PayPal");
  assert.equal(result.links[0]?.href, "https://paypa1.example/login");
  assert.match(result.input.body, /faktura\.xlsm/);
  assert.equal(extractVisibleMessage({ querySelectorAll: () => [] }, fixture.selectors), null);
});

test("does not label a partially recognized message as low risk", () => {
  const withoutSender = mailFixture("gmail", "Potwierdź konto", "Wiadomość z widoczną treścią.", "", "");
  assert.equal(extractVisibleMessage(withoutSender.document, withoutSender.selectors), null);

  const emptyDoc = makeDoc(
    new DomNode("div", { id: "ReadingPaneContainerId", "aria-label": "Okienko odczytu" }, [
      new DomNode("div", { role: "heading", "aria-level": "2" }, "Temat bez treści"),
      new DomNode("div", { role: "region", "aria-label": "Wiadomość e-mail" }, [
        new DomNode("span", { "aria-label": "Od: Jan <jan@firma.pl>" }, "Jan"),
        new DomNode("div", { role: "document", "aria-label": "Treść wiadomości" }, ""),
      ]),
    ]),
  );
  assert.equal(extractVisibleMessage(emptyDoc, mailSelectors.outlook), null);
});

test("re-extracts changed message content and link targets after a view transition", () => {
  const fixture = mailFixture("gmail", "Stary temat", "Stara treść");
  const before = extractVisibleMessage(fixture.document, fixture.selectors);
  fixture.updateMessage("Nowy temat", "Nowa treść", "https://example.org/nowy-cel");
  const after = extractVisibleMessage(fixture.document, fixture.selectors);
  assert.equal(before?.input.subject, "Stary temat");
  assert.equal(after?.input.subject, "Nowy temat");
  assert.match(after?.input.body ?? "", /https:\/\/example\.org\/nowy-cel/);
});

test("uses the shared analyzer, Polish reasons, and three supported risk levels", () => {
  const high = analyzeVisibleMessage({
    displayName: "PayPal",
    emailAddress: "alerts@paypa1.com",
    body: "Potwierdź dane natychmiast: https://paypa1.com/login",
  }, { sensitivity: "standard", trustedDomains: [] });
  const medium = analyzeVisibleMessage({
    body: "Drogi Kliencie: https://bit.ly https://oferta.xyz",
  }, { sensitivity: "standard", trustedDomains: [] });
  const low = analyzeVisibleMessage({
    displayName: "Anna",
    emailAddress: "anna@firma.pl",
    subject: "Informacja",
    body: "Dzień dobry, przesyłam informację.",
  }, { sensitivity: "standard", trustedDomains: [] });
  assert.equal(high.risk.level, "high");
  assert.equal(medium.risk.level, "medium");
  assert.equal(low.risk.level, "low");
  assert.match(high.risk.rationale.join(" "), /oficjalna domena|domena|adres/i);
});

test("standard extension analysis stays aligned with the app's shared rule result", () => {
  const input = {
    displayName: "PayPal",
    emailAddress: "alerts@paypa1.example",
    subject: "Potwierdź dane",
    body: "Drogi Kliencie, otwórz https://paypa1.example/login.",
  };
  const appReport = analyzeMail(input);
  const extensionReport = analyzeVisibleMessage(input, {
    sensitivity: "standard",
    trustedDomains: [],
  });
  assert.deepEqual(extensionReport.signals, appReport.signals);
  assert.equal(extensionReport.risk.level, appReport.risk.level);
  assert.equal(extensionReport.risk.score, appReport.risk.score);
  assert.deepEqual(extensionReport.risk.rationale, appReport.risk.rationale);
});

test("trusted domains suppress matching domain signals without hiding unrelated warnings", () => {
  const trusted = analyzeVisibleMessage({
    displayName: "PayPal",
    emailAddress: "alerts@firma.pl",
    body: "Sprawdź https://paypa1.example/login",
  }, { sensitivity: "standard", trustedDomains: ["firma.pl"] });
  const linkRiskRemains = analyzeVisibleMessage({
    emailAddress: "alerts@paypa1.example",
    body: "Sprawdź https://paypa1.example/login",
  }, { sensitivity: "standard", trustedDomains: ["paypa1.example"] });
  assert.equal(trusted.signals.some((signal) => signal.category === "sender"), false);
  assert.equal(trusted.risk.level, "high");
  assert.equal(linkRiskRemains.risk.level, "low");
});

test("sensitivity changes thresholds and accepts trusted-domain subdomains", () => {
  const input = { body: "Drogi Kliencie: https://oferta.xyz" };
  const standard = analyzeVisibleMessage(input, { sensitivity: "standard", trustedDomains: [] });
  const highSensitivity = analyzeVisibleMessage(input, { sensitivity: "high", trustedDomains: [] });
  assert.equal(standard.risk.level, "low");
  assert.equal(highSensitivity.risk.level, "medium");

  const trustedSubdomain = analyzeVisibleMessage(
    { emailAddress: "alerts@secure.firma.pl" },
    { sensitivity: "standard", trustedDomains: ["firma.pl"] },
  );
  assert.equal(trustedSubdomain.signals.length, 0);
});

class DomNode {
  tag: string;
  attrs: Record<string, string>;
  children: DomNode[];
  parentElement: DomNode | null = null;
  hidden = false;
  private text: string;

  constructor(
    tag: string,
    attrs: Record<string, string> = {},
    childrenOrText: Array<DomNode> | string = [],
  ) {
    this.tag = tag.toLowerCase();
    this.attrs = { ...attrs };
    if (typeof childrenOrText === "string") {
      this.text = childrenOrText;
      this.children = [];
    } else {
      this.text = "";
      this.children = childrenOrText;
      for (const child of this.children) child.parentElement = this;
    }
  }

  get href(): string {
    return this.attrs.href ?? "";
  }

  get innerText(): string {
    return this.textContent;
  }

  set innerText(value: string) {
    this.text = value;
  }

  get textContent(): string {
    if (this.children.length === 0) return this.text;
    return [this.text, ...this.children.map((child) => child.textContent)]
      .filter(Boolean)
      .join(" ");
  }

  set textContent(value: string) {
    this.text = value;
  }

  getClientRects(): object[] {
    return this.hidden ? [] : [{}];
  }

  getAttribute(name: string): string | null {
    return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
  }

  private matchesSimple(compound: string): boolean {
    let remaining = compound.trim();
    if (!remaining) return false;

    const notRegex = /:not\(([^)]+)\)/g;
    const negations: string[] = [];
    remaining = remaining.replace(notRegex, (_m, inner: string) => {
      negations.push(inner);
      return "";
    });

    for (const neg of negations) {
      if (this.matchesSimple(neg)) return false;
    }

    const attrRegex = /\[([^\]=*^$]+)(?:([*^$]?)=['"]([^'"]*)['"])?\]/g;
    const attrChecks: Array<{ name: string; op?: string; value?: string }> = [];
    remaining = remaining.replace(attrRegex, (_m, name: string, op?: string, value?: string) => {
      attrChecks.push({ name: name.trim(), op, value });
      return "";
    });

    const idMatches = [...remaining.matchAll(/#([A-Za-z0-9_-]+)/g)].map((m) => m[1]);
    remaining = remaining.replace(/#[A-Za-z0-9_-]+/g, "");

    const classMatches = [...remaining.matchAll(/\.([A-Za-z0-9_-]+)/g)].map((m) => m[1]);
    remaining = remaining.replace(/\.[A-Za-z0-9_-]+/g, "");

    const tagName = remaining.trim().toLowerCase();
    if (tagName && tagName !== "*" && this.tag !== tagName) return false;

    for (const id of idMatches) {
      if (this.attrs.id !== id) return false;
    }

    const classes = (this.attrs.class || "").split(/\s+/).filter(Boolean);
    for (const cls of classMatches) {
      if (!classes.includes(cls)) return false;
    }

    for (const check of attrChecks) {
      const actual = this.getAttribute(check.name);
      if (actual === null) return false;
      if (check.value === undefined) continue;
      if (check.op === "" && actual !== check.value) return false;
      if (check.op === "^" && !actual.startsWith(check.value)) return false;
      if (check.op === "*" && !actual.includes(check.value)) return false;
      if (check.op === "$" && !actual.endsWith(check.value)) return false;
    }
    return true;
  }

  matches(selector: string): boolean {
    const parts = selector.trim().match(/(?:\[[^\]]*\]|\S)+/g) ?? [];
    if (parts.length === 0) return false;
    if (!this.matchesSimple(parts[parts.length - 1])) return false;
    let current = this.parentElement;
    for (let i = parts.length - 2; i >= 0; i--) {
      while (current && !current.matchesSimple(parts[i])) {
        current = current.parentElement;
      }
      if (!current) return false;
      current = current.parentElement;
    }
    return true;
  }

  closest(selector: string): DomNode | null {
    let current: DomNode | null = this;
    while (current) {
      if (current.matches(selector)) return current;
      current = current.parentElement;
    }
    return null;
  }

  querySelectorAll(selector: string): DomNode[] {
    const results: DomNode[] = [];
    const visit = (node: DomNode) => {
      for (const child of node.children) {
        if (child.matches(selector)) results.push(child);
        visit(child);
      }
    };
    visit(this);
    return results;
  }
}

function makeDoc(root: DomNode) {
  return {
    querySelectorAll(selector: string) {
      return root.querySelectorAll(selector);
    },
  };
}

test("manifest covers all supported Outlook Web domains and Gmail", () => {
  const manifestPath = path.resolve(import.meta.dirname, "../manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
    host_permissions: string[];
    content_scripts: Array<{ matches: string[] }>;
  };
  const expectedHosts = [
    "https://mail.google.com/*",
    "https://outlook.live.com/*",
    "https://outlook.office.com/*",
    "https://outlook.office365.com/*",
    "https://outlook.cloud.microsoft/*",
  ];
  for (const host of expectedHosts) {
    assert.ok(manifest.host_permissions.includes(host), `Missing host_permission: ${host}`);
    assert.ok(manifest.content_scripts[0].matches.includes(host), `Missing content_script match: ${host}`);
  }
});

test("extracts Polish Outlook Web reading pane message with aria-label sender and Safe Links", () => {
  const safeHref = "https://eur01.safelinks.protection.outlook.com/?url=https%3A%2F%2Fpaypa1.example%2Flogin&data=05%7C01%7Ctest";
  const doc = makeDoc(
    new DomNode("div", { role: "application" }, [
      new DomNode("div", { "aria-label": "Lista wiadomości" }, [
        new DomNode("div", { role: "heading", "aria-level": "2" }, "Skrzynka odbiorcza"),
        new DomNode("span", { title: "inne@lista.pl" }, "Inny nadawca"),
      ]),
      new DomNode("div", { id: "ReadingPaneContainerId", "aria-label": "Okienko odczytu" }, [
        new DomNode("div", { "data-app-section": "ConversationContainer" }, [
          new DomNode("div", { role: "heading", "aria-level": "2" }, "Pilna weryfikacja konta"),
          new DomNode("div", { role: "region", "aria-label": "Wiadomość e-mail" }, [
            new DomNode("span", { "aria-label": "Od: PayPal <alerts@paypa1.example>" }, "Od: PayPal <alerts@paypa1.example>"),
            new DomNode("span", { "aria-label": "Do: jan@firma.pl" }, "Jan"),
            new DomNode("span", { title: "18.12.2026" }, "18.12.2026"),
            new DomNode("div", { role: "listbox", "aria-label": "Załączniki" }, [
              new DomNode("div", { role: "option", title: "faktura.xlsm", "aria-label": "Załącznik faktura.xlsm" }, "faktura.xlsm"),
            ]),
            new DomNode("div", { role: "document", "aria-label": "Treść wiadomości" }, [
              new DomNode("p", {}, "Drogi Kliencie, potwierdź dane natychmiast."),
              new DomNode("a", { href: safeHref }, "Zaloguj się"),
            ]),
          ]),
        ]),
      ]),
    ]),
  );

  const result = extractVisibleMessage(doc, mailSelectors.outlook);
  assert.ok(result);
  assert.equal(result.input.displayName, "PayPal");
  assert.equal(result.input.emailAddress, "alerts@paypa1.example");
  assert.equal(result.input.subject, "Pilna weryfikacja konta");
  assert.equal(result.links[0]?.href, "https://paypa1.example/login");
  assert.match(result.input.body, /https:\/\/paypa1\.example\/login/);
  assert.doesNotMatch(result.input.body, /safelinks\.protection\.outlook\.com/);
  assert.deepEqual(result.attachmentNames, ["faktura.xlsm"]);

  const report = analyzeVisibleMessage(result.input, { sensitivity: "standard", trustedDomains: [] });
  assert.equal(report.risk.level, "high");
});

test("extracts English Outlook Web message when display name is only in aria-label", () => {
  const doc = makeDoc(
    new DomNode("div", { id: "ReadingPaneContainerId", "aria-label": "Reading Pane" }, [
      new DomNode("div", { role: "heading", "aria-level": "2" }, "Action required: billing update"),
      new DomNode("div", { "data-app-section": "ConversationContainer" }, [
        new DomNode("div", { role: "region", "aria-label": "Email message" }, [
          new DomNode("span", { "aria-label": "From: Microsoft Billing <billing@micros0ft.example>" }, "billing@micros0ft.example"),
          new DomNode("span", { "aria-label": "To: user@company.com" }, "user@company.com"),
          new DomNode("div", { role: "listbox", "aria-label": "Attachments" }, [
            new DomNode("div", { role: "option", "aria-label": "Attachment: invoice.pdf.exe" }, "invoice.pdf.exe"),
          ]),
          new DomNode("div", { role: "document", "aria-label": "Message body" }, [
            new DomNode("p", {}, "Please review your invoice."),
            new DomNode("a", { href: "https://nam12.safelinks.protection.outlook.com/?url=http%3A%2F%2Fmicros0ft.example%2Fpay" }, "Pay now"),
          ]),
        ]),
      ]),
    ]),
  );

  const result = extractVisibleMessage(doc, mailSelectors.outlook);
  assert.ok(result);
  assert.equal(result.input.displayName, "Microsoft Billing");
  assert.equal(result.input.emailAddress, "billing@micros0ft.example");
  assert.equal(result.input.subject, "Action required: billing update");
  assert.equal(result.links[0]?.href, "http://micros0ft.example/pay");
  assert.deepEqual(result.attachmentNames, ["invoice.pdf.exe"]);
});

test("unwraps Microsoft Defender Safe Links and rejects unsafe protocols", () => {
  assert.equal(
    unwrapSafeLink("https://eur01.safelinks.protection.outlook.com/?url=https%3A%2F%2Fexample.com%2Fpath%3Fa%3D1&data=05"),
    "https://example.com/path?a=1",
  );
  assert.equal(
    unwrapSafeLink("https://example.com/normal"),
    "https://example.com/normal",
  );
  assert.equal(
    unwrapSafeLink("https://eur01.safelinks.protection.outlook.com/?url=javascript%3Aalert(1)"),
    "https://eur01.safelinks.protection.outlook.com/?url=javascript%3Aalert(1)",
  );
  assert.equal(
    unwrapSafeLink("https://eur01.safelinks.protection.outlook.com/?data=05", "https://fallback.example/ok"),
    "https://fallback.example/ok",
  );
});

test("does not borrow sender or subject from the Outlook message list when reading pane is incomplete", () => {
  const doc = makeDoc(
    new DomNode("div", { role: "application" }, [
      new DomNode("div", { "aria-label": "Lista wiadomości" }, [
        new DomNode("div", { role: "heading", "aria-level": "2" }, "Skrzynka odbiorcza"),
        new DomNode("span", { "aria-label": "Od: Jan <jan@lista.pl>" }, "Jan"),
      ]),
      new DomNode("div", { id: "ReadingPaneContainerId", "aria-label": "Okienko odczytu" }, [
        new DomNode("div", { role: "document", "aria-label": "Treść wiadomości" }, "Ładowanie wiadomości..."),
      ]),
    ]),
  );

  assert.equal(extractVisibleMessage(doc, mailSelectors.outlook), null);
});

test("re-extracts Outlook message cleanly when switching messages in the reading pane", () => {
  const subjectNode = new DomNode("div", { role: "heading", "aria-level": "2" }, "Pierwsza wiadomość");
  const senderNode = new DomNode("span", { "aria-label": "Od: Anna <anna@firma.pl>" }, "Anna");
  const linkNode = new DomNode("a", { href: "https://firma.pl/raport" }, "Raport");
  const bodyNode = new DomNode("div", { class: "UniqueMessageBody" }, [
    new DomNode("p", {}, "Dzień dobry, przesyłam raport."),
    linkNode,
  ]);
  const doc = makeDoc(
    new DomNode("div", { id: "ReadingPaneContainerId", "aria-label": "Okienko odczytu" }, [
      subjectNode,
      new DomNode("div", { role: "region", "aria-label": "Wiadomość e-mail" }, [senderNode, bodyNode]),
    ]),
  );

  const first = extractVisibleMessage(doc, mailSelectors.outlook);
  assert.ok(first);
  assert.equal(first.input.emailAddress, "anna@firma.pl");
  assert.equal(first.input.subject, "Pierwsza wiadomość");
  assert.equal(first.links[0]?.href, "https://firma.pl/raport");

  subjectNode.textContent = "Druga wiadomość";
  senderNode.attrs["aria-label"] = "Od: PayPal <alerts@paypa1.example>";
  senderNode.textContent = "PayPal";
  linkNode.attrs.href = "https://eur02.safelinks.protection.outlook.com/?url=https%3A%2F%2Fpaypa1.example%2Fverify";

  const second = extractVisibleMessage(doc, mailSelectors.outlook);
  assert.ok(second);
  assert.equal(second.input.emailAddress, "alerts@paypa1.example");
  assert.equal(second.input.displayName, "PayPal");
  assert.equal(second.input.subject, "Druga wiadomość");
  assert.equal(second.links[0]?.href, "https://paypa1.example/verify");
});

test("extracts Outlook Web message starting with a large image and includes image alt text", () => {
  const doc = makeDoc(
    new DomNode("div", { id: "ReadingPaneContainerId", "aria-label": "Okienko odczytu" }, [
      new DomNode("div", { "data-app-section": "ConversationContainer" }, [
        new DomNode("div", { role: "heading", "aria-level": "2" }, "Nowa oferta dla klientów"),
        new DomNode("div", { role: "region", "aria-label": "Wiadomość e-mail" }, [
          new DomNode("span", { "aria-label": "Od: Marketing <news@firma.pl>" }, "Marketing"),
          new DomNode("div", { role: "document", "aria-label": "Treść wiadomości" }, [
            new DomNode("img", { src: "https://cdn.firma.pl/hero.jpg", alt: "Baner powitalny wiosennej promocji", width: "600", height: "320" }),
            new DomNode("p", {}, "Zapraszamy do zapoznania się ze szczegółami."),
          ]),
        ]),
      ]),
    ]),
  );

  const result = extractVisibleMessage(doc, mailSelectors.outlook);
  assert.ok(result);
  assert.equal(result.input.emailAddress, "news@firma.pl");
  assert.match(result.input.body, /Baner powitalny wiosennej promocji/);
  assert.match(result.input.body, /Zapraszamy do zapoznania się ze szczegółami/);

  const report = analyzeVisibleMessage(result.input, { sensitivity: "standard", trustedDomains: [] });
  assert.equal(report.risk.level, "low");
});

test("extracts image-only message without alt text and image-only message with a clickable banner", () => {
  const photoOnlyDoc = makeDoc(
    new DomNode("div", { id: "ReadingPaneContainerId", "aria-label": "Okienko odczytu" }, [
      new DomNode("div", { role: "heading", "aria-level": "2" }, "Zdjęcie z wyjazdu"),
      new DomNode("div", { role: "region", "aria-label": "Wiadomość e-mail" }, [
        new DomNode("span", { "aria-label": "Od: Anna Nowak <anna@firma.pl>" }, "Anna Nowak"),
        new DomNode("div", { role: "document", "aria-label": "Treść wiadomości" }, [
          new DomNode("img", { src: "cid:photo1.jpg", width: "800", height: "600" }),
        ]),
      ]),
    ]),
  );

  const photoResult = extractVisibleMessage(photoOnlyDoc, mailSelectors.outlook);
  assert.ok(photoResult);
  assert.ok(photoResult.input.body.trim().length > 0);
  const photoReport = analyzeVisibleMessage(photoResult.input, { sensitivity: "standard", trustedDomains: [] });
  assert.equal(photoReport.risk.level, "low");

  const bannerSafeHref = "https://eur01.safelinks.protection.outlook.com/?url=https%3A%2F%2Fpaypa1.example%2Fverify&data=05";
  const bannerDoc = makeDoc(
    new DomNode("div", { id: "ReadingPaneContainerId", "aria-label": "Okienko odczytu" }, [
      new DomNode("div", { role: "heading", "aria-level": "2" }, "Pilne: potwierdź konto"),
      new DomNode("div", { role: "region", "aria-label": "Wiadomość e-mail" }, [
        new DomNode("span", { "aria-label": "Od: PayPal <alerts@paypa1.example>" }, "PayPal"),
        new DomNode("div", { role: "document", "aria-label": "Treść wiadomości" }, [
          new DomNode("a", { href: bannerSafeHref }, [
            new DomNode("img", { src: "https://cdn.example/banner.png", alt: "Kliknij, aby zweryfikować konto natychmiast", width: "600", height: "200" }),
          ]),
        ]),
      ]),
    ]),
  );

  const bannerResult = extractVisibleMessage(bannerDoc, mailSelectors.outlook);
  assert.ok(bannerResult);
  assert.equal(bannerResult.links.length, 1);
  assert.equal(bannerResult.links[0]?.href, "https://paypa1.example/verify");
  assert.equal(bannerResult.links[0]?.text, "Kliknij, aby zweryfikować konto natychmiast");
  assert.match(bannerResult.input.body, /Kliknij, aby zweryfikować konto natychmiast/);
  assert.match(bannerResult.input.body, /https:\/\/paypa1\.example\/verify/);

  const bannerReport = analyzeVisibleMessage(bannerResult.input, { sensitivity: "standard", trustedDomains: [] });
  assert.equal(bannerReport.risk.level, "high");
});

test("extracts Outlook Web message when sender shows only display name or profile card without @", () => {
  const doc = makeDoc(
    new DomNode("div", { role: "application" }, [
      new DomNode("div", { "aria-label": "Lista wiadomości" }, [
        new DomNode("span", { title: "inny@zewnetrzny.pl" }, "Inny nadawca"),
      ]),
      new DomNode("div", { id: "ReadingPaneContainerId", "aria-label": "Okienko odczytu" }, [
        new DomNode("div", { "data-app-section": "ConversationContainer" }, [
          new DomNode("div", { role: "heading", "aria-level": "2" }, "Spotkanie kwartalne"),
          new DomNode("div", { role: "region", "aria-label": "Wiadomość e-mail" }, [
            new DomNode("button", { "aria-label": "Otwórz kartę profilu dla Dział HR" }, "Dział HR"),
            new DomNode("div", { "aria-label": "Do: jan@firma.pl" }, [
              new DomNode("button", { "aria-label": "Otwórz kartę profilu dla Jan Kowalski" }, "Jan Kowalski"),
            ]),
            new DomNode("div", { role: "document", "aria-label": "Treść wiadomości" }, [
              new DomNode("p", {}, "Zapraszamy na spotkanie w sali konferencyjnej."),
            ]),
          ]),
        ]),
      ]),
    ]),
  );

  const result = extractVisibleMessage(doc, mailSelectors.outlook);
  assert.ok(result);
  assert.equal(result.input.displayName, "Dział HR");
  assert.equal(result.input.emailAddress, "");
  assert.equal(result.input.subject, "Spotkanie kwartalne");

  const report = analyzeVisibleMessage(result.input, { sensitivity: "standard", trustedDomains: [] });
  assert.equal(report.risk.level, "low");
});

test("prioritizes dedicated message body over calendar card role=document and includes .ics attachment", () => {
  const doc = makeDoc(
    new DomNode("div", { id: "ReadingPaneContainerId", "aria-label": "Okienko odczytu" }, [
      new DomNode("div", { "data-app-section": "ConversationContainer" }, [
        new DomNode("div", { role: "heading", "aria-level": "2" }, "Zaproszenie: Przegląd projektu"),
        new DomNode("div", { role: "region", "aria-label": "Wiadomość e-mail" }, [
          new DomNode("span", { "aria-label": "Od: Marek Zieliński" }, "Marek Zieliński"),
          new DomNode("div", { role: "listbox", "aria-label": "Załączniki" }, [
            new DomNode("div", { role: "option", title: "spotkanie.ics", "aria-label": "Załącznik spotkanie.ics" }, "spotkanie.ics"),
          ]),
          new DomNode("div", { role: "document", "aria-label": "Treść wiadomości" }, [
            new DomNode("img", { src: "cid:agenda.png", alt: "Agenda spotkania" }),
          ]),
          new DomNode("div", { role: "document", "aria-label": "Podgląd zaproszenia z kalendarza" }, [
            new DomNode("p", {}, "Akceptuj / Odrzuć"),
          ]),
        ]),
      ]),
    ]),
  );

  const result = extractVisibleMessage(doc, mailSelectors.outlook);
  assert.ok(result);
  assert.equal(result.input.displayName, "Marek Zieliński");
  assert.match(result.input.body, /Agenda spotkania/);
  assert.doesNotMatch(result.input.body, /Akceptuj \/ Odrzuć/);
  assert.deepEqual(result.attachmentNames, ["spotkanie.ics"]);
  assert.match(result.input.body, /spotkanie\.ics/);
});

test("background SPA URL change requests reanalysis instead of wiping a freshly set badge", () => {
  const backgroundPath = path.resolve(import.meta.dirname, "../background.js");
  const code = fs.readFileSync(path.resolve(import.meta.dirname, "../i18n.js"), "utf8") + fs.readFileSync(backgroundPath, "utf8");

  let onMessageListener: ((msg: unknown, sender: unknown, sendResponse: (res?: unknown) => void) => unknown) | null = null;
  let onUpdatedListener: ((tabId: number, changeInfo: Record<string, unknown>) => void) | null = null;
  const badgeTexts: Array<{ tabId: number; text: string }> = [];
  const sentTabMessages: Array<{ tabId: number; message: unknown }> = [];
  let simulateMissingContentScript = false;

  const chromeMock = {
    runtime: {
      lastError: null as { message: string } | null,
      getURL: (p: string) => `chrome-extension://test/${p}`,
      onMessage: {
        addListener(fn: typeof onMessageListener) {
          onMessageListener = fn;
        },
      },
    },
    action: {
      setBadgeText(details: { tabId: number; text: string }) {
        badgeTexts.push(details);
      },
      setBadgeBackgroundColor() {},
      setTitle() {},
    },
    storage: {
      onChanged: { addListener() {} },
      local: {
        get(_defaults: unknown, cb: (settings: Record<string, unknown>) => void) {
          cb({ enabled: true, notifications: false });
        },
      },
    },
    notifications: {
      create() {},
    },
    tabs: {
      onRemoved: { addListener() {} },
      onUpdated: {
        addListener(fn: typeof onUpdatedListener) {
          onUpdatedListener = fn;
        },
      },
      sendMessage(tabId: number, message: unknown, cb?: () => void) {
        sentTabMessages.push({ tabId, message });
        chromeMock.runtime.lastError = simulateMissingContentScript ? { message: "Receiving end does not exist." } : null;
        cb?.();
        chromeMock.runtime.lastError = null;
      },
    },
  };

  vm.runInNewContext(code, { chrome: chromeMock, Map, Number, Array });
  assert.ok(onMessageListener && onUpdatedListener);

  // 1. Content script reports a high-risk message -> badge set to HIGH.
  onMessageListener(
    {
      type: "PHISHGUARD_ANALYSIS_UPDATE",
      state: {
        status: "recognized",
        provider: "Outlook",
        risk: { level: "high", score: 80, rationale: ["Podejrzany link"], signalTitles: [] },
      },
    },
    { tab: { id: 7 } },
    () => {},
  );
  assert.equal(badgeTexts.at(-1)?.text, "HIGH");

  // 2. SPA URL change arrives while content script is active -> badge stays intact and reanalysis is requested.
  onUpdatedListener(7, { url: "https://outlook.office.com/mail/inbox/id/AAQk123" });
  assert.equal(badgeTexts.at(-1)?.text, "HIGH");
  assert.equal(sentTabMessages.at(-1)?.tabId, 7);
  assert.equal((sentTabMessages.at(-1)?.message as { type?: string })?.type, "PHISHGUARD_REANALYZE");

  // 3. URL change to a tab without a content script clears the badge.
  simulateMissingContentScript = true;
  onUpdatedListener(7, { url: "https://example.com" });
  assert.equal(badgeTexts.at(-1)?.text, "");

  // 4. Full page reload (status: "loading") clears the badge immediately.
  simulateMissingContentScript = false;
  onMessageListener(
    {
      type: "PHISHGUARD_ANALYSIS_UPDATE",
      state: {
        status: "recognized",
        provider: "Gmail",
        risk: { level: "medium", score: 35, rationale: ["Sygnał"], signalTitles: [] },
      },
    },
    { tab: { id: 7 } },
    () => {},
  );
  assert.equal(badgeTexts.at(-1)?.text, "MED");
  onUpdatedListener(7, { status: "loading" });
  assert.equal(badgeTexts.at(-1)?.text, "");
});

test("content script handles Extension context invalidated without throwing and disconnects observer", () => {
  const contentPath = path.resolve(import.meta.dirname, "../content.js");
  const code = fs.readFileSync(path.resolve(import.meta.dirname, "../i18n.js"), "utf8") + fs.readFileSync(contentPath, "utf8");

  let scheduledCallback: (() => void) | null = null;
  let disconnected = false;
  const removedEvents: string[] = [];

  class FakeMutationObserver {
    observe() {}
    disconnect() {
      disconnected = true;
    }
  }

  const chromeMock = {
    runtime: {
      id: "test-extension-id",
      lastError: null,
      onMessage: { addListener() {} },
      sendMessage() {
        throw new Error("Extension context invalidated.");
      },
    },
    storage: {
      local: {
        get() {
          throw new Error("Extension context invalidated.");
        },
      },
      onChanged: { addListener() {} },
    },
  };

  const windowMock = {
    location: { hostname: "outlook.office.com" },
    setTimeout(fn: () => void) {
      scheduledCallback = fn;
      return 1;
    },
    clearTimeout() {},
    addEventListener() {},
    removeEventListener(type: string) {
      removedEvents.push(type);
    },
  };

  const documentMock = {
    documentElement: {},
    getElementById: () => null,
    querySelectorAll: () => [],
    querySelector: () => null,
  };

  vm.runInNewContext(code, {
    chrome: chromeMock,
    window: windowMock,
    document: documentMock,
    MutationObserver: FakeMutationObserver,
    Node: { ELEMENT_NODE: 1 },
    Object,
    Array,
    Boolean,
  });

  assert.ok(scheduledCallback);
  assert.doesNotThrow(() => {
    scheduledCallback?.();
  });
  assert.equal(disconnected, true);
  assert.ok(removedEvents.includes("hashchange"));
  assert.ok(removedEvents.includes("popstate"));
});
