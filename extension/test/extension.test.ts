import assert from "node:assert/strict";
import test from "node:test";
import { analyzeMail } from "../../lib/mail-safety/src/index.ts";
import { analyzeVisibleMessage } from "../src/analyze-message.ts";
import "../src/extract-message.js";

const extractVisibleMessage = (globalThis as typeof globalThis & {
  PGMailExtractor: {
    extractVisibleMessage: (document: unknown, selectors: unknown) => {
      input: { displayName: string; emailAddress: string; subject: string; body: string };
      links: Array<{ href: string }>;
      attachmentNames: string[];
    } | null;
  };
}).PGMailExtractor.extractVisibleMessage;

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
) {
  const link = element("Zobacz fakturę", { href: "https://paypa1.example/login" });
  const sender = element("PayPal", { email: senderEmail, name: "PayPal" });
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
  const fixture = mailFixture("gmail", "Potwierdź konto", "Wiadomość z widoczną treścią.", "");
  assert.equal(extractVisibleMessage(fixture.document, fixture.selectors), null);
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
