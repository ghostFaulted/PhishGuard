import { BRAND_DIRECTORY } from "./brands.js";
import { getBrandMatch, getDomainDetails, isKnownPublicSuffix } from "./domains.js";
import type {
  BrandDefinition,
  DomainObservation,
  MailAnalysis,
  MailAnalysisInput,
  MailField,
  MailSignal,
  SignalCategory,
  SignalSeverity,
  TextHighlight,
} from "./types.js";

const SHORTENER_DOMAINS = new Set([
  "bit.ly",
  "buff.ly",
  "cutt.ly",
  "goo.gl",
  "is.gd",
  "lnkd.in",
  "ow.ly",
  "rb.gy",
  "rebrand.ly",
  "t.co",
  "tinyurl.com",
]);

const LINK_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/giu;
const NAKED_DOMAIN_PATTERN =
  /(?<![\p{L}\p{N}_.@/-])(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+(?:[\p{L}]{2,63}|xn--[a-z0-9-]{2,59})(?::\d{1,5})?(?:\/[^\s<>"'`.,!?;:)\]}]*)?/giu;
const EMAIL_PATTERN = /[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@([^\s<>@,;]+)/giu;
const ATTACHMENT_PATTERN =
  /[^\s"'<>/\\|?*:]+\.(?:exe|zip|scr|docm|dotm|xlsm|xlam|pptm|xlsb)\b/giu;
const DOUBLE_EXTENSION_ATTACHMENT_PATTERN =
  /[^\s"'<>/\\|?*:]+\.(?:pdf|docx?|xlsx?|pptx?|jpg|jpeg|png|csv|rtf)\.(?:txt|exe|scr|js|jse|vbs|bat|cmd|ps1|html?|hta|lnk|zip|rar|7z|iso|img|msi|com)\b/giu;
const MACRO_PROMPT_PATTERN =
  /\b(?:włącz(?:cie)?\s+(?:makra|zawartość)|aktywuj(?:cie)?\s+makra|enable\s+(?:macros|content)|turn\s+on\s+macros)\b/giu;
const ACCOUNT_THREAT_PATTERN =
  /\b(?:trwale\s+usunięt\w*|zostan\w+\s+(?:trwale\s+)?usunięt\w*|usunięci\w*\s+konta|zostanie\s+zablokowan\w*|konto\s+zostało\s+zablokowan\w*|blokad\w+\s+konta|dostęp\s+został\s+(?:tymczasowo\s+)?ograniczon\w*|ograniczeni\w*\s+dostępu|utracisz\s+dostęp|stracisz\s+dostęp|zawieszeni\w*\s+konta|konto\s+zostanie\s+zawieszon\w*|permanently\s+deleted|account\s+(?:will\s+be|has\s+been)\s+(?:suspended|locked|deleted|terminated)|access\s+(?:has\s+been|is)\s+(?:temporarily\s+)?(?:restricted|limited)|lose\s+access)\b/giu;
const URGENCY_PRESSURE_PATTERN =
  /\b(?:w\s+ciągu\s+\d+\s*(?:godzin\w*|minut\w*|dni\w*)|within\s+\d+\s*(?:hours?|minutes?|days?)|jeśli\s+nie\s+zrobisz\s+tego\s+natychmiast|natychmiast\s+(?:odblokować|odblokuj|zweryfikować|zweryfikuj|potwierdzić|potwierdź|zaktualizować|zaktualizuj)|działaj\s+natychmiast|ostatnie\s+ostrzeżenie|final\s+warning|act\s+immediately|immediate\s+action\s+required)\b/giu;
const CREDENTIAL_LURE_PATTERN =
  /\b(?:potwierdz(?:isz|ić|enie)\s+(?:swojej\s+|swoją\s+)?tożsamości|zweryfik(?:uj|ować|acja)\s+(?:swoje\s+|swoją\s+)?(?:konto|tożsamość|dane|hasło)|odblok(?:uj|ować|owanie)\s+konto|zaktualiz(?:uj|ować)\s+(?:swoje\s+)?hasło|zmień\s+hasło\s+natychmiast|podaj\s+(?:swoje\s+)?(?:hasło|dane\s+logowania|kod\s+(?:sms|blik)|pin)|wprowadź\s+(?:swoje\s+)?(?:hasło|dane\s+logowania)|podejrzan\w+\s+prób\w+\s+logowania|nieautoryzowan\w+\s+(?:prób\w+\s+)?logowania|verify\s+your\s+(?:identity|account)|update\s+your\s+password|unlock\s+your\s+account|suspicious\s+(?:login|sign-?in)\s+attempt|confirm\s+your\s+(?:identity|credentials))\b/giu;
const SUSPICIOUS_AUTH_HOST_KEYWORDS = [
  "logowanie",
  "bezpieczenstwo",
  "weryfikacja",
  "odblokuj",
  "potwierdz",
  "bezpieczny",
  "konto",
  "haslo",
  "verify",
  "login",
  "signin",
  "security",
  "unlock",
  "account",
  "password",
  "update",
  "confirm",
  "auth",
];
const GENERIC_GREETING_PATTERN =
  /\b(?:szanowny\s+kliencie|drogi\s+użytkowniku|drogi\s+kliencie|witam\s+serdecznie|dear\s+(?:customer|user|valued\s+customer)|hello\s+(?:user|customer))\b/giu;
const POLISH_ERRORS: Array<{ pattern: RegExp; correct: string }> = [
  { pattern: /\bnapewno\b/giu, correct: "na pewno" },
  { pattern: /\bwogóle\b/giu, correct: "w ogóle" },
  { pattern: /\bna prawdę\b/giu, correct: "naprawdę" },
  { pattern: /\bspowrotem\b/giu, correct: "z powrotem" },
  { pattern: /\bconajmniej\b/giu, correct: "co najmniej" },
];

interface SenderAddress {
  domain: string;
  domainStart: number;
  domainEnd: number;
}

interface SignalDraft extends Omit<MailSignal, "highlights"> {
  highlights: TextHighlight[];
}

/**
 * Analyzes only the supplied, visible text. It does not fetch URLs, inspect
 * attachments, or rely on a model being available.
 */
export function analyzeMail(
  input: MailAnalysisInput,
  options: { brands?: readonly BrandDefinition[] } = {},
): MailAnalysis {
  const brands = options.brands ?? BRAND_DIRECTORY;
  const signals = new Map<string, SignalDraft>();
  const domainMap = new Map<string, DomainObservation>();
  const senderAddress = parseSenderAddress(input.emailAddress ?? "");

  const addSignal = (
    id: string,
    entity: string,
    category: SignalCategory,
    title: string,
    explanation: string,
    weight: number,
    evidence: MailSignal["evidence"],
    highlights: TextHighlight[],
  ) => {
    const key = `${id}:${entity}`;
    const existing = signals.get(key);
    if (existing) {
      for (const highlight of highlights) {
        if (!existing.highlights.some((item) =>
          item.field === highlight.field && item.start === highlight.start && item.end === highlight.end,
        )) existing.highlights.push(highlight);
      }
      return;
    }
    signals.set(key, {
      id: key,
      category,
      title,
      explanation,
      evidence,
      weight,
      severity: signalSeverity(weight),
      highlights: [...highlights],
    });
  };

  const inspectHost = (
    field: MailField,
    sourceText: string,
    host: string,
    hostStart: number,
    hostEnd: number,
    location: "sender" | "link",
  ) => {
    const details = getDomainDetails(host);
    if (!details) return;
    const hostHighlight = makeHighlight(field, sourceText, hostStart, hostEnd);
    if (!hostHighlight) return;
    const domainKey = `${field}:${details.host}`;
    const brandResult = getBrandMatch(details, brands);
    const observation = domainMap.get(domainKey);
    if (observation) {
      observation.highlights.push(hostHighlight);
    } else {
      domainMap.set(domainKey, {
        field,
        details,
        highlights: [hostHighlight],
        ...(brandResult ? {
          brandMatch: {
            brand: brandResult.brand.name,
            officialDomains: [...brandResult.brand.officialDomains],
            kind: brandResult.kind,
            observed: brandResult.observed,
            expected: brandResult.expected,
          },
        } : {}),
      });
    }

    if (brandResult?.kind === "lookalike") {
      addSignal(
        "brand-domain-lookalike",
        details.registrableDomain ?? details.host,
        location === "sender" ? "sender" : "domain",
        `Domena podszywa się pod ${brandResult.brand.name}`,
        `Zaobserwowano „${brandResult.observed}”, podobne do „${brandResult.expected}”. Oficjalna domena wzorcowa: ${brandResult.brand.officialDomains.join(", ")}. To mocna przesłanka podszywania się, ale sama nie dowodzi oszustwa.`,
        50,
        "strong-indicator",
        [hostHighlight],
      );
    } else if (brandResult?.kind === "brand-in-untrusted-host") {
      addSignal(
        "brand-in-untrusted-host",
        `${details.registrableDomain ?? details.host}:${brandResult.brand.name}`,
        location === "sender" ? "sender" : "domain",
        `Nazwa ${brandResult.brand.name} w nieoficjalnej domenie`,
        `Host zawiera nazwę ${brandResult.brand.name}, ale jego domena rejestrowalna to „${details.registrableDomain ?? details.host}”, a nie oficjalna domena (${brandResult.brand.officialDomains.join(", ")}). Sama obecność nazwy marki nie potwierdza związku z usługą.`,
        38,
        "strong-indicator",
        [hostHighlight],
      );
    }

    if (location === "link") {
      if ([...SHORTENER_DOMAINS].some((domain) =>
        details.host === domain || details.host.endsWith(`.${domain}`),
      )) {
        addSignal(
          "link-shortener",
          details.host,
          "link",
          "Link prowadzi przez skracacz",
          "Skrócony adres ukrywa docelowy URL w widocznym tekście. Analizator nie odwiedza linku, więc jego celu nie potwierdza.",
          16,
          "indicator",
          [hostHighlight],
        );
      }
    }

    if (details.publicSuffix === "xyz" || details.publicSuffix === "top") {
      addSignal(
        "unusual-public-suffix",
        details.registrableDomain ?? details.host,
        location === "sender" ? "sender" : "domain",
        `Domena kończy się na .${details.publicSuffix}`,
        `Końcówka .${details.publicSuffix} występuje w tym adresie. Sama końcówka nie dowodzi nadużycia, ale warto sprawdzić nadawcę i kontekst.`,
        15,
        "indicator",
        [hostHighlight],
      );
    }

    if (location === "link" && brandResult?.kind !== "official" && isSuspiciousAuthHost(details.host)) {
      addSignal(
        "suspicious-auth-host",
        details.registrableDomain ?? details.host,
        "link",
        "Adres linku podszywa się pod stronę logowania lub weryfikacji",
        `Domena „${details.host}” łączy słowa związane z logowaniem lub bezpieczeństwem w nietypowej, wieloczłonowej nazwie hosta. Zweryfikuj adres przed kliknięciem.`,
        20,
        "indicator",
        [hostHighlight],
      );
    }
  };

  if (senderAddress) {
    inspectHost(
      "emailAddress",
      input.emailAddress!,
      senderAddress.domain,
      senderAddress.domainStart,
      senderAddress.domainEnd,
      "sender",
    );
  }

  const displayName = input.displayName ?? "";
  const displayedBrand = findBrandInDisplayName(displayName, brands);
  if (displayedBrand && senderAddress) {
    const senderDetails = getDomainDetails(senderAddress.domain);
    const senderIsOfficial = senderDetails?.registrableDomain !== null
      && senderDetails?.registrableDomain !== undefined
      && displayedBrand.brand.officialDomains.some((domain) =>
        getDomainDetails(domain)?.registrableDomain === senderDetails.registrableDomain,
      );
    if (senderDetails && !senderIsOfficial) {
      addSignal(
        "sender-brand-domain-mismatch",
        `${displayedBrand.brand.name}:${senderDetails.registrableDomain ?? senderDetails.host}`,
        "sender",
        "Marka w nazwie nadawcy nie pasuje do adresu",
        `Nazwa nadawcy zawiera „${displayedBrand.brand.name}”, ale adres używa domeny „${senderDetails.registrableDomain ?? senderDetails.host}”. Oficjalna domena wzorcowa: ${displayedBrand.brand.officialDomains.join(", ")}. Nazwa wyświetlana może być ustawiona dowolnie, więc to przesłanka, nie dowód oszustwa.`,
        40,
        "strong-indicator",
        [
          ...displayedBrand.highlights.map((item) =>
            makeHighlight("displayName", input.displayName!, item.start, item.end),
          ).filter((item): item is TextHighlight => item !== null),
          makeHighlight(
            "emailAddress",
            input.emailAddress!,
            senderAddress.domainStart,
            senderAddress.domainEnd,
          )!,
        ],
      );
    }
  }

  for (const field of ["subject", "body"] as const) {
    const text = input[field] ?? "";
    scanLinks(text, (urlStart, urlEnd, rawUrl, hostStart, hostEnd, host) => {
      const linkHighlight = makeHighlight(field, text, urlStart, urlEnd);
      if (!linkHighlight) return;
      inspectHost(field, text, host, hostStart, hostEnd, "link");
      if (/^http:\/\//i.test(rawUrl)) {
        const protocol = makeHighlight(field, text, urlStart, urlStart + "http://".length);
        if (protocol) {
          addSignal(
            "link-http",
            getDomainDetails(host)?.host ?? host,
            "link",
            "Link używa nieszyfrowanego HTTP",
            "Adres zaczyna się od http://, więc połączenie z witryną nie jest szyfrowane. To sygnał ostrożności, nie dowód oszustwa.",
            12,
            "indicator",
            [protocol],
          );
        }
      }
    });

    scanPattern(text, DOUBLE_EXTENSION_ATTACHMENT_PATTERN, (filename, start, end) => {
      const highlight = makeHighlight(field, text, start, end);
      if (!highlight) return;
      addSignal(
        "attachment-double-extension",
        `${field}:${filename.toLowerCase()}`,
        "attachment",
        "Podejrzane podwójne rozszerzenie pliku",
        `Nazwa „${filename}” ma podwójne rozszerzenie, co bywa stosowane do maskowania prawdziwego typu pliku. Analizator nie otwiera ani nie bada załączników.`,
        28,
        "strong-indicator",
        [highlight],
      );
    });

    scanAttachments(text, (filename, start, end) => {
      const extension = filename.slice(filename.lastIndexOf(".") + 1).toLowerCase();
      const highlight = makeHighlight(field, text, start, end);
      if (!highlight) return;
      if (["exe", "scr", "zip"].includes(extension)) {
        const severityWeight = extension === "scr" ? 35 : extension === "exe" ? 30 : 12;
        addSignal(
          `attachment-${extension}`,
          `${field}:${filename.toLowerCase()}`,
          "attachment",
          `Widoczna nazwa załącznika .${extension}`,
          extension === "zip"
            ? "Widoczna nazwa kończy się na .zip. Archiwum może zawierać pliki niebezpieczne; analizator nie otwiera ani nie bada załączników."
            : `Widoczna nazwa kończy się na .${extension}, typie pliku, który może zawierać wykonywalną zawartość. Analizator nie sprawdza samego pliku.`,
          severityWeight,
          "indicator",
          [highlight],
        );
      } else {
        addSignal(
          "attachment-macro-document",
          `${field}:${filename.toLowerCase()}`,
          "attachment",
          "Widoczna nazwa dokumentu obsługującego makra",
          `Nazwa „${filename}” wskazuje format dokumentu, który może obsługiwać makra. Sama nazwa nie potwierdza, że plik zawiera makra.`,
          25,
          "indicator",
          [highlight],
        );
      }
    });

    scanPattern(text, MACRO_PROMPT_PATTERN, (match, start, end) => {
      const highlight = makeHighlight(field, text, start, end);
      if (!highlight) return;
      addSignal(
        "instruction-enable-macros",
        match.toLowerCase(),
        "attachment",
        "Wiadomość zachęca do włączenia makr",
        "Treść prosi o włączenie makr lub aktywnej zawartości. Takie polecenie jest częstą techniką nadużyć, ale nie dowodzi, że załącznik jest złośliwy.",
        16,
        "indicator",
        [highlight],
      );
    });

    scanPattern(text, ACCOUNT_THREAT_PATTERN, (_match, start, end) => {
      const highlight = makeHighlight(field, text, start, end);
      if (!highlight) return;
      addSignal(
        "account-threat",
        "message",
        "language",
        "Groźba blokady lub usunięcia konta",
        "Wiadomość straszy ograniczeniem dostępu, blokadą lub trwałym usunięciem konta. To częsta technika wywierania presji w atakach phishingowych.",
        20,
        "indicator",
        [highlight],
      );
    });

    scanPattern(text, URGENCY_PRESSURE_PATTERN, (_match, start, end) => {
      const highlight = makeHighlight(field, text, start, end);
      if (!highlight) return;
      addSignal(
        "urgency-pressure",
        "message",
        "language",
        "Silna presja czasu i wymuszanie natychmiastowej reakcji",
        "Treść narzuca krótki termin lub wymaga natychmiastowego działania, aby utrudnić spokojną weryfikację wiadomości.",
        12,
        "indicator",
        [highlight],
      );
    });

    scanPattern(text, CREDENTIAL_LURE_PATTERN, (_match, start, end) => {
      const highlight = makeHighlight(field, text, start, end);
      if (!highlight) return;
      addSignal(
        "credential-lure",
        "message",
        "language",
        "Prośba o weryfikację tożsamości, odblokowanie konta lub hasło",
        "Wiadomość zachęca do potwierdzenia tożsamości, odblokowania konta albo aktualizacji hasła. Nigdy nie wpisuj danych logowania przez link z maila.",
        22,
        "indicator",
        [highlight],
      );
    });

    scanPattern(text, GENERIC_GREETING_PATTERN, (match, start, end) => {
      const highlight = makeHighlight(field, text, start, end);
      if (!highlight) return;
      addSignal(
        "generic-greeting",
        match.toLowerCase(),
        "greeting",
        "Ogólne powitanie",
        "Powitanie nie zwraca się do odbiorcy po imieniu. To słaby sygnał, który sam nie świadczy o oszustwie.",
        6,
        "indicator",
        [highlight],
      );
    });

    for (const { pattern, correct } of POLISH_ERRORS) {
      scanPattern(text, pattern, (match, start, end) => {
        const highlight = makeHighlight(field, text, start, end);
        if (!highlight) return;
        addSignal(
          "polish-language-error",
          `${match.toLocaleLowerCase("pl-PL")}:${correct}`,
          "language",
          "Częsty błąd językowy",
          `Zapis „${match}” jest częstym błędem; poprawna forma to „${correct}”. Błąd językowy jest słabą przesłanką i sam nie oznacza oszustwa.`,
          5,
          "indicator",
          [highlight],
        );
      });
    }
  }

  const finalizedSignals = [...signals.values()]
    .map((signal) => ({
      ...signal,
      highlights: signal.highlights.sort(compareHighlights),
    }))
    .sort((left, right) => right.weight - left.weight || left.title.localeCompare(right.title, "pl"));
  const ruleScore = Math.min(100, finalizedSignals.reduce((total, signal) => total + signal.weight, 0));
  const modelFraud = validModelScore(input.modelScores?.fraud);
  const modelFraudLevel = modelFraud === undefined ? undefined : modelRiskLevel(modelFraud);
  const ruleLevel = riskLevel(ruleScore);
  const combinedLevel = modelFraudLevel && severityRank(modelFraudLevel) > severityRank(ruleLevel)
    ? modelFraudLevel
    : ruleLevel;
  const modelFloor = modelFraudLevel === "high" ? 50 : modelFraudLevel === "medium" ? 25 : 0;
  const rationale = finalizedSignals.length
    ? finalizedSignals.map((signal) => signal.explanation)
    : ["Nie wykryto sygnałów objętych regułami. To nie potwierdza bezpieczeństwa wiadomości."];
  if (modelFraudLevel && severityRank(modelFraudLevel) > severityRank(ruleLevel)) {
    rationale.push(`Ocena fraud modelu (${Math.round((modelFraud ?? 0) * 100)}%) podniosła poziom ryzyka do „${combinedLevel}”.`);
  } else if (modelFraud !== undefined) {
    rationale.push("Ocena fraud modelu nie obniża ani nie zmienia poziomu ustalonego przez reguły.");
  }
  if (validModelScore(input.modelScores?.spam) !== undefined) {
    rationale.push("Ocena spam nie jest traktowana jako dowód oszustwa i nie podnosi tego wyniku.");
  }
  if (validModelScore(input.modelScores?.legitimate) !== undefined) {
    rationale.push("Ocena legitimate nie usuwa ani nie osłabia wykrytych ostrzeżeń.");
  }

  return {
    signals: finalizedSignals,
    risk: {
      level: combinedLevel,
      score: Math.max(ruleScore, modelFloor),
      ruleScore,
      ...(modelFraudLevel ? { modelFraudLevel } : {}),
      rationale,
    },
    domains: [...domainMap.values()].map((domain) => ({
      ...domain,
      highlights: domain.highlights.sort(compareHighlights),
    })),
  };
}

function parseSenderAddress(value: string): SenderAddress | undefined {
  EMAIL_PATTERN.lastIndex = 0;
  const match = EMAIL_PATTERN.exec(value);
  if (!match || match.index < 0) return undefined;
  const atIndex = match[0].lastIndexOf("@");
  const rawDomain = match[1] ?? "";
  const leadingWhitespace = rawDomain.length - rawDomain.trimStart().length;
  const domain = rawDomain.trim().replace(/[.,!?;:)\]}]+$/u, "");
  if (!domain) return undefined;
  const domainStart = match.index + atIndex + 1 + leadingWhitespace;
  return { domain, domainStart, domainEnd: domainStart + domain.length };
}

function scanLinks(
  text: string,
  callback: (
    urlStart: number,
    urlEnd: number,
    rawUrl: string,
    hostStart: number,
    hostEnd: number,
    host: string,
  ) => void,
): void {
  const explicitRanges: Array<{ start: number; end: number }> = [];
  LINK_PATTERN.lastIndex = 0;
  for (const match of text.matchAll(LINK_PATTERN)) {
    if (match.index === undefined) continue;
    const raw = match[0];
    const url = raw.replace(/[.,!?;:)\]}]+$/u, "");
    if (!url) continue;
    const prefix = /^https?:\/\//i.test(url) ? url.match(/^https?:\/\//i)![0] : "";
    const afterPrefix = url.slice(prefix.length);
    const authority = afterPrefix.split(/[/?#]/u, 1)[0] ?? "";
    const authorityWithoutCredentials = authority.slice(authority.lastIndexOf("@") + 1);
    const host = stripPort(authorityWithoutCredentials);
    if (!host || !getDomainDetails(host)) continue;
    const hostOffset = match.index + prefix.length + authority.lastIndexOf(authorityWithoutCredentials);
    callback(
      match.index,
      match.index + url.length,
      url,
      hostOffset,
      hostOffset + host.length,
      host,
    );
    explicitRanges.push({ start: match.index, end: match.index + url.length });
  }

  NAKED_DOMAIN_PATTERN.lastIndex = 0;
  for (const match of text.matchAll(NAKED_DOMAIN_PATTERN)) {
    if (match.index === undefined) continue;
    const raw = match[0];
    const url = raw.replace(/[.,!?;:)\]}]+$/u, "");
    if (!url || explicitRanges.some(({ start, end }) => match.index! >= start && match.index! < end)) continue;
    const authority = url.split(/[/?#]/u, 1)[0] ?? "";
    const host = stripPort(authority);
    if (!host || !isKnownPublicSuffix(host)) continue;
    const details = getDomainDetails(host);
    if (!details) continue;
    if (!url.includes("/") && (details.publicSuffix === "zip" || details.publicSuffix === "mov")) {
      continue;
    }
    callback(
      match.index,
      match.index + url.length,
      url,
      match.index,
      match.index + host.length,
      host,
    );
  }
}

function stripPort(authority: string): string {
  if (authority.startsWith("[")) {
    const closingBracket = authority.indexOf("]");
    return closingBracket >= 0 ? authority.slice(0, closingBracket + 1) : "";
  }
  return authority.replace(/:\d+$/u, "");
}

function scanAttachments(
  text: string,
  callback: (filename: string, start: number, end: number) => void,
): void {
  ATTACHMENT_PATTERN.lastIndex = 0;
  for (const match of text.matchAll(ATTACHMENT_PATTERN)) {
    if (match.index !== undefined) callback(match[0], match.index, match.index + match[0].length);
  }
}

function scanPattern(
  text: string,
  pattern: RegExp,
  callback: (match: string, start: number, end: number) => void,
): void {
  pattern.lastIndex = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index !== undefined) callback(match[0], match.index, match.index + match[0].length);
  }
}

function makeHighlight(
  field: MailField,
  source: string,
  start: number,
  end: number,
): TextHighlight | null {
  if (start < 0 || end <= start || end > source.length) return null;
  return { field, start, end, text: source.slice(start, end) };
}

function findBrandInDisplayName(
  displayName: string,
  brands: readonly BrandDefinition[],
): { brand: BrandDefinition; highlights: Array<{ start: number; end: number }> } | undefined {
  for (const brand of brands) {
    for (const alias of brand.aliases) {
      const words = alias.split(/[\s-]+/u).map(escapeRegExp);
      const pattern = new RegExp(`\\b${words.join("[\\\\s-]+")}\\b`, "iu");
      const match = pattern.exec(displayName);
      if (match?.index !== undefined) {
        return {
          brand,
          highlights: [{ start: match.index, end: match.index + match[0].length }],
        };
      }
    }
  }
  return undefined;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function validModelScore(score: number | undefined): number | undefined {
  return score !== undefined && Number.isFinite(score) && score >= 0 && score <= 1
    ? score
    : undefined;
}

function modelRiskLevel(fraudScore: number): SignalSeverity {
  if (fraudScore >= 0.8) return "high";
  if (fraudScore >= 0.55) return "medium";
  return "low";
}

function riskLevel(score: number): SignalSeverity {
  if (score >= 50) return "high";
  if (score >= 25) return "medium";
  return "low";
}

function signalSeverity(weight: number): SignalSeverity {
  if (weight >= 40) return "high";
  if (weight >= 20) return "medium";
  return "low";
}

function severityRank(level: SignalSeverity): number {
  return level === "high" ? 2 : level === "medium" ? 1 : 0;
}

function compareHighlights(left: TextHighlight, right: TextHighlight): number {
  return left.field.localeCompare(right.field) || left.start - right.start || left.end - right.end;
}

function isSuspiciousAuthHost(host: string): boolean {
  const normalized = host.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
  const labels = normalized.split(".").filter(Boolean);
  if (labels.length < 2) return false;
  const matchedKeywords = SUSPICIOUS_AUTH_HOST_KEYWORDS.filter((keyword) =>
    labels.some((label) => label.includes(keyword)),
  );
  if (matchedKeywords.length === 0) return false;
  const hasHyphenatedLabel = labels.some((label) => label.includes("-"));
  const hasHyphenatedTldLikeSubdomain = labels.slice(0, -1).some((label) =>
    /(?:^|-)(?:pl|com|eu|org|net|gov)$/u.test(label),
  );
  return matchedKeywords.length >= 2 || (hasHyphenatedLabel && labels.length >= 3) || hasHyphenatedTldLikeSubdomain;
}
