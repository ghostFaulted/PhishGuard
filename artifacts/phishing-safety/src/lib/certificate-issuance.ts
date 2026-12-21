import { tr } from "./i18n";
export const MAX_CERTIFICATE_ISSUANCES = 2;

const STORAGE_KEY_PREFIX = 'phishguard:cert-issuance:';

export interface CertificateIssuanceRecord {
  originalName: string;
  issuedName: string;
  issuedAtIso: string;
  issuanceCount: number;
}

export type NameCorrectionReason =
  | 'ok'
  | 'empty'
  | 'unchanged'
  | 'different_person';

export interface NameCorrectionValidation {
  allowed: boolean;
  reason: NameCorrectionReason;
  message?: string;
}

export function collapseNameWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function normalizePolishText(value: string): string {
  return value
    .replace(/[łŁ]/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function extractNameTokens(value: string): string[] {
  return normalizePolishText(value)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Optimal String Alignment (restricted Damerau-Levenshtein) distance.
 * Treats single-character insertion, deletion, substitution, and adjacent
 * transposition as edit distance 1.
 */
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        best = Math.min(best, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = best;
    }
  }

  return dp[m][n];
}

function commonPrefixLength(a: string, b: string): number {
  const limit = Math.min(a.length, b.length);
  let i = 0;
  while (i < limit && a[i] === b[i]) {
    i++;
  }
  return i;
}

function tokensMatchStrongly(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) >= 4 && damerauLevenshtein(a, b) <= 1) {
    return true;
  }
  return false;
}

function tokenIsPlausibleCorrection(a: string, b: string): boolean {
  if (a === b) return true;
  if (
    Math.min(a.length, b.length) >= 1 &&
    (a.startsWith(b) || b.startsWith(a))
  ) {
    return true;
  }
  const dist = damerauLevenshtein(a, b);
  const maxLen = Math.max(a.length, b.length);
  if (dist <= 2 && dist / maxLen <= 0.4) {
    return true;
  }
  if (commonPrefixLength(a, b) >= 4 && dist <= 3) {
    return true;
  }
  return false;
}

/**
 * Greedily pairs tokens from `shorter` to distinct tokens in `longer` by
 * smallest Damerau-Levenshtein distance.
 */
function matchTokens(
  shorter: string[],
  longer: string[],
): Array<{ a: string; b: string; dist: number }> {
  const candidates: Array<{
    i: number;
    j: number;
    dist: number;
    exact: boolean;
  }> = [];

  for (let i = 0; i < shorter.length; i++) {
    for (let j = 0; j < longer.length; j++) {
      candidates.push({
        i,
        j,
        dist: damerauLevenshtein(shorter[i], longer[j]),
        exact: shorter[i] === longer[j],
      });
    }
  }

  candidates.sort((x, y) => {
    if (x.exact !== y.exact) return x.exact ? -1 : 1;
    return x.dist - y.dist;
  });

  const usedI = new Set<number>();
  const usedJ = new Set<number>();
  const pairs: Array<{ a: string; b: string; dist: number }> = [];

  for (const item of candidates) {
    if (usedI.has(item.i) || usedJ.has(item.j)) continue;
    usedI.add(item.i);
    usedJ.add(item.j);
    pairs.push({
      a: shorter[item.i],
      b: longer[item.j],
      dist: item.dist,
    });
    if (pairs.length === shorter.length) break;
  }

  return pairs;
}

export function validateCertificateNameCorrection(
  originalName: string,
  candidateName: string,
): NameCorrectionValidation {
  const origTrimmed = collapseNameWhitespace(originalName);
  const candTrimmed = collapseNameWhitespace(candidateName);

  if (!candTrimmed) {
    return {
      allowed: false,
      reason: 'empty',
      message: tr("Wpisz imię i nazwisko, aby zapisać poprawkę."),
    };
  }

  if (candTrimmed === origTrimmed) {
    return {
      allowed: false,
      reason: 'unchanged',
      message:
        tr("Nie wprowadzono żadnych zmian. Popraw imię i nazwisko lub anuluj edycję."),
    };
  }

  const origTokens = extractNameTokens(origTrimmed);
  const candTokens = extractNameTokens(candTrimmed);

  if (candTokens.length === 0) {
    return {
      allowed: false,
      reason: 'empty',
      message: tr("Wpisz poprawne imię i nazwisko (co najmniej litery lub cyfry)."),
    };
  }

  if (origTokens.length === 0) {
    return { allowed: true, reason: 'ok' };
  }

  const origNorm = origTokens.join(' ');
  const candNorm = candTokens.join(' ');

  // 1. Exact normalized match (case, Polish diacritics, punctuation, whitespace)
  if (origNorm === candNorm) {
    return { allowed: true, reason: 'ok' };
  }

  // 2. Missing or extra space between parts (e.g. "JanKowalski" -> "Jan Kowalski")
  const origCompact = origTokens.join('');
  const candCompact = candTokens.join('');
  if (origCompact === candCompact) {
    return { allowed: true, reason: 'ok' };
  }
  const compactDist = damerauLevenshtein(origCompact, candCompact);
  const compactMax = Math.max(origCompact.length, candCompact.length);
  if (
    origTokens.length !== candTokens.length &&
    compactMax >= 6 &&
    compactDist <= 2 &&
    compactDist / compactMax <= 0.25
  ) {
    return { allowed: true, reason: 'ok' };
  }

  // 3. Reordered tokens (e.g. "Kowalski Jan" -> "Jan Kowalski")
  const sortedOrig = [...origTokens].sort().join(' ');
  const sortedCand = [...candTokens].sort().join(' ');
  if (sortedOrig === sortedCand) {
    return { allowed: true, reason: 'ok' };
  }

  // 4. Single-token to single-token typo correction
  if (origTokens.length === 1 && candTokens.length === 1) {
    if (tokenIsPlausibleCorrection(origTokens[0], candTokens[0])) {
      return { allowed: true, reason: 'ok' };
    }
  }

  // 5. Same number of tokens (>= 2): allow plausible corrections / swapped order + typos
  if (origTokens.length === candTokens.length && origTokens.length >= 2) {
    const pairs = matchTokens(origTokens, candTokens);
    const allPlausible = pairs.every((p) =>
      tokenIsPlausibleCorrection(p.a, p.b),
    );
    const hasStrongMatch = pairs.some((p) => tokensMatchStrongly(p.a, p.b));
    const allSmallTypos = pairs.every((p) => p.dist <= 1);
    if (allPlausible && (hasStrongMatch || allSmallTypos)) {
      return { allowed: true, reason: 'ok' };
    }
  }

  // 6. Different token count (adding/removing a part when existing token(s) match)
  if (origTokens.length !== candTokens.length) {
    const shorter =
      origTokens.length < candTokens.length ? origTokens : candTokens;
    const longer =
      origTokens.length < candTokens.length ? candTokens : origTokens;

    if (longer.length - shorter.length <= 2) {
      const pairs = matchTokens(shorter, longer);
      if (shorter.length === 1) {
        const pair = pairs[0];
        if (
          pair &&
          shorter[0].length >= 2 &&
          tokensMatchStrongly(pair.a, pair.b)
        ) {
          return { allowed: true, reason: 'ok' };
        }
      } else {
        const allPlausible = pairs.every((p) =>
          tokenIsPlausibleCorrection(p.a, p.b),
        );
        const hasStrongMatch = pairs.some((p) =>
          tokensMatchStrongly(p.a, p.b),
        );
        if (allPlausible && hasStrongMatch) {
          return { allowed: true, reason: 'ok' };
        }
      }
    }
  }

  return {
    allowed: false,
    reason: 'different_person',
    message:
      tr("Nowe dane zbyt mocno różnią się od pierwotnie wystawionego imienia i nazwiska. Możesz poprawić literówkę, polskie znaki, kolejność lub brakujący człon — aby wystawić certyfikat dla innej osoby, ukończ nową symulację."),
  };
}

export function getCertificateStorageKey(runKey: string): string {
  return `${STORAGE_KEY_PREFIX}${runKey}`;
}

function getDefaultStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function loadCertificateIssuance(
  runKey: string,
  storage: Storage | null = getDefaultStorage(),
): CertificateIssuanceRecord | null {
  if (!storage || !runKey) return null;
  try {
    const raw = storage.getItem(getCertificateStorageKey(runKey));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Record<string, unknown>;
    if (
      typeof obj.originalName !== 'string' ||
      !obj.originalName.trim() ||
      typeof obj.issuedName !== 'string' ||
      !obj.issuedName.trim() ||
      typeof obj.issuedAtIso !== 'string' ||
      Number.isNaN(Date.parse(obj.issuedAtIso)) ||
      typeof obj.issuanceCount !== 'number' ||
      !Number.isInteger(obj.issuanceCount) ||
      obj.issuanceCount < 1 ||
      obj.issuanceCount > MAX_CERTIFICATE_ISSUANCES
    ) {
      return null;
    }
    return {
      originalName: obj.originalName,
      issuedName: obj.issuedName,
      issuedAtIso: obj.issuedAtIso,
      issuanceCount: obj.issuanceCount,
    };
  } catch {
    return null;
  }
}

export function saveCertificateIssuance(
  runKey: string,
  record: CertificateIssuanceRecord,
  storage: Storage | null = getDefaultStorage(),
): void {
  if (!storage || !runKey) return;
  try {
    storage.setItem(getCertificateStorageKey(runKey), JSON.stringify(record));
  } catch {
    // Ignore storage quota / private-mode errors cleanly
  }
}
