import { parse } from "tldts";
import { BRAND_DIRECTORY } from "./brands.js";
import type { BrandDefinition, DomainDetails } from "./types.js";

export function getDomainDetails(host: string): DomainDetails | null {
  const normalizedHost = host.trim().replace(/\.$/, "").toLowerCase();
  if (!normalizedHost) return null;

  const result = parse(normalizedHost, { allowPrivateDomains: true });
  if (!result.hostname) return null;

  return {
    host: result.hostname.toLowerCase(),
    publicSuffix: result.publicSuffix ?? null,
    registrableDomain: result.domain ?? null,
    subdomain: result.subdomain || null,
  };
}

export function isKnownPublicSuffix(host: string): boolean {
  const normalizedHost = host.trim().replace(/\.$/, "").toLowerCase();
  if (!normalizedHost) return false;

  const result = parse(normalizedHost, { allowPrivateDomains: true });
  return Boolean(result.hostname && (result.isIcann || result.isPrivate));
}

export function getBrandMatch(
  details: DomainDetails,
  brands: readonly BrandDefinition[] = BRAND_DIRECTORY,
): {
  brand: BrandDefinition;
  kind: "official" | "lookalike" | "brand-in-untrusted-host";
  observed: string;
  expected: string;
} | undefined {
  const registeredLabel = details.registrableDomain?.split(".")[0] ?? "";

  for (const brand of brands) {
    const expectedLabels = brand.officialDomains.map(
      (domain) => getDomainDetails(domain)?.registrableDomain?.split(".")[0] ?? domain.split(".")[0]!,
    );

    const officialDomain = details.registrableDomain
      ? brand.officialDomains.find((domain) => {
          const official = getDomainDetails(domain);
          return official?.registrableDomain !== null && official?.registrableDomain === details.registrableDomain;
        })
      : undefined;
    if (officialDomain) {
      return {
        brand,
        kind: "official",
        observed: registeredLabel,
        expected: getDomainDetails(officialDomain)?.registrableDomain?.split(".")[0] ?? "",
      };
    }

    const aliasPairs = [...new Set([...brand.aliases, ...expectedLabels])]
      .map((alias) => ({ raw: alias, base: normalizeBrandToken(alias), folded: foldLookalikes(alias) }))
      .filter((alias) => alias.base);
    const expectedPair = aliasPairs.find((alias) =>
      expectedLabels.some((label) => normalizeBrandToken(label) === alias.base),
    ) ?? aliasPairs[0];
    const expected = expectedPair?.raw.replace(/[^a-z0-9]/gi, "").toLowerCase()
      ?? expectedLabels[0] ?? brand.name;

    const registeredCandidates = [
      registeredLabel,
      ...(registeredLabel.includes("-") ? registeredLabel.split("-").filter(Boolean) : []),
    ];

    for (const candidate of registeredCandidates) {
      const normalizedCandidate = normalizeBrandToken(candidate);
      const visibleCandidate = normalizeVisibleToken(candidate);
      const exactAlias = aliasPairs.find((alias) =>
        normalizedCandidate === alias.base && visibleCandidate === alias.base,
      );

      if (exactAlias) {
        return {
          brand,
          kind: "brand-in-untrusted-host",
          observed: registeredLabel,
          expected,
        };
      }
      const nearAlias = aliasPairs.find((alias) =>
        normalizedCandidate === alias.base
        || isNearMatch(normalizedCandidate, alias.base)
        || foldLookalikes(candidate) === alias.folded,
      );
      if (nearAlias) {
        return {
          brand,
          kind: "lookalike",
          observed: candidate,
          expected: nearAlias.raw.replace(/[^a-z0-9]/gi, "").toLowerCase(),
        };
      }
    }

    // A familiar brand or a close spelling in a subdomain can disguise who
    // controls the registrable domain. Genuine official subdomains returned
    // above are not treated as suspicious.
    const subdomainLabels = details.subdomain?.split(".") ?? [];
    const exactSubdomain = subdomainLabels.flatMap((label) => {
      const normalized = normalizeBrandToken(label);
      const visible = normalizeVisibleToken(label);
      return aliasPairs
        .filter((alias) => normalized === alias.base && visible === alias.base)
        .map((alias) => ({ label, alias }));
    })[0];
    if (exactSubdomain) {
      return {
        brand,
        kind: "brand-in-untrusted-host",
        observed: exactSubdomain.label,
        expected,
      };
    }
    const lookalikeSubdomain = subdomainLabels.flatMap((label) => {
      const normalized = normalizeBrandToken(label);
      return aliasPairs
        .filter((alias) =>
          normalized === alias.base
          || isNearMatch(normalized, alias.base)
          || foldLookalikes(label) === alias.folded,
        )
        .map((alias) => ({ label, alias }));
    })[0];
    if (lookalikeSubdomain) {
      return {
        brand,
        kind: "lookalike",
        observed: lookalikeSubdomain.label,
        expected: lookalikeSubdomain.alias.raw.replace(/[^a-z0-9]/gi, "").toLowerCase(),
      };
    }
  }
  return undefined;
}

export function normalizeBrandToken(value: string): string {
  return normalizeVisibleToken(decodeIdnLabels(value))
    .normalize("NFKD")
    .replace(/[аɑα]/g, "a")
    .replace(/[сϲ]/g, "c")
    .replace(/[еҽε]/g, "e")
    .replace(/[іıι]/g, "i")
    .replace(/[кκ]/g, "k")
    .replace(/[мμ]/g, "m")
    .replace(/[оօο]/g, "o")
    .replace(/[рρ]/g, "p")
    .replace(/[ѕտ]/g, "s")
    .replace(/[хχ]/g, "x")
    .replace(/[уү]/g, "y")
    .replace(/[０]/g, "0")
    .replace(/[１]/g, "1")
    .replace(/[^a-z0-9]/g, "");
}

function normalizeVisibleToken(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9\u0080-\uFFFF]/g, "");
}

function foldLookalikes(value: string): string {
  return normalizeBrandToken(value).replace(/rn/g, "m").replace(/0/g, "o").replace(/1/g, "l");
}

function decodeIdnLabels(host: string): string {
  return host.split(".").map((label) =>
    label.toLowerCase().startsWith("xn--")
      ? decodePunycodeLabel(label.slice(4)) ?? label
      : label,
  ).join(".");
}

/** RFC 3492 decoder for punycode labels, kept local to avoid a Node-only API. */
function decodePunycodeLabel(input: string): string | undefined {
  const base = 36;
  const tmin = 1;
  const tmax = 26;
  const initialN = 128;
  const initialBias = 72;
  const delimiter = input.lastIndexOf("-");
  const output: number[] = [];
  let index = 0;

  if (delimiter >= 0) {
    for (const character of input.slice(0, delimiter)) {
      const codePoint = character.codePointAt(0);
      if (codePoint === undefined || codePoint >= 0x80) return undefined;
      output.push(codePoint);
    }
    index = delimiter + 1;
  }

  let n = initialN;
  let bias = initialBias;
  let i = 0;
  while (index < input.length) {
    const oldI = i;
    let weight = 1;
    for (let k = base; ; k += base) {
      if (index >= input.length) return undefined;
      const digit = punycodeDigit(input.charCodeAt(index++));
      if (digit < 0 || digit > Math.floor((Number.MAX_SAFE_INTEGER - i) / weight)) return undefined;
      i += digit * weight;
      const threshold = k <= bias ? tmin : k >= bias + tmax ? tmax : k - bias;
      if (digit < threshold) break;
      const factor = base - threshold;
      if (weight > Math.floor(Number.MAX_SAFE_INTEGER / factor)) return undefined;
      weight *= factor;
    }

    const outputSize = output.length + 1;
    bias = adaptPunycodeBias(i - oldI, outputSize, oldI === 0);
    const delta = Math.floor(i / outputSize);
    if (delta > 0x10ffff - n) return undefined;
    n += delta;
    i %= outputSize;
    output.splice(i, 0, n);
    i += 1;
  }

  try {
    return String.fromCodePoint(...output);
  } catch {
    return undefined;
  }
}

function punycodeDigit(code: number): number {
  if (code >= 48 && code <= 57) return code - 22;
  if (code >= 65 && code <= 90) return code - 65;
  if (code >= 97 && code <= 122) return code - 97;
  return -1;
}

function adaptPunycodeBias(delta: number, pointCount: number, firstTime: boolean): number {
  let adjusted = firstTime ? Math.floor(delta / 700) : Math.floor(delta / 2);
  adjusted += Math.floor(adjusted / pointCount);
  let k = 0;
  while (adjusted > 455) {
    adjusted = Math.floor(adjusted / 35);
    k += 36;
  }
  return k + Math.floor((36 * adjusted) / (adjusted + 38));
}

function isNearMatch(observed: string, expected: string): boolean {
  if (!observed || !expected || observed === expected) return false;
  if (expected.length < 5) return false;
  const maxDistance = expected.length >= 8 ? 2 : 1;
  return levenshteinDistance(observed, expected, maxDistance) <= maxDistance;
}

function levenshteinDistance(left: string, right: string, stopAfter: number): number {
  if (Math.abs(left.length - right.length) > stopAfter) return stopAfter + 1;

  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row];
    let rowMinimum = row;
    for (let column = 1; column <= right.length; column += 1) {
      const cost = left[row - 1] === right[column - 1] ? 0 : 1;
      const value = Math.min(
        current[column - 1]! + 1,
        previous[column]! + 1,
        previous[column - 1]! + cost,
      );
      current[column] = value;
      rowMinimum = Math.min(rowMinimum, value);
    }
    if (rowMinimum > stopAfter) return stopAfter + 1;
    previous = current;
  }
  return previous[right.length]!;
}
