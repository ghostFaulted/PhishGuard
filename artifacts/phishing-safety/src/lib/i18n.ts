import english from '../locales/en.json';

export type Language = 'en' | 'pl';
export const LANGUAGE_STORAGE_KEY = 'phishguard-language';
const messages: Record<string, string> = english;

/** A language is selected once per page load so data, formatting and the API all agree. */
export function readLanguage(storage?: Pick<Storage, 'getItem'>): Language {
  try {
    const source = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    return source?.getItem(LANGUAGE_STORAGE_KEY) === 'pl' ? 'pl' : 'en';
  } catch {
    return 'en';
  }
}
export const language = readLanguage();
export const locale = language === 'pl' ? 'pl-PL' : 'en-GB';
export const languageHeaders = { 'Accept-Language': language };

/** Keeps the original Polish wording as the stable translation key. */
export function tr(key: string, ...values: unknown[]): string {
  const translation = language === 'en' ? (messages[key] ?? key) : key;
  return translation.replace(/\{(\d+)\}/g, (match, index: string) => {
    const value = values[Number(index)];
    return value === undefined ? match : String(value);
  });
}

/** API and rule-based analysis returns display strings rather than translation IDs.
 * Translate only known templates. Never translate user-provided email text or identifiers.
 */
const patterns = Object.keys(messages).filter(key => /\{\d+\}/.test(key)).map(key => {
  const indices: number[] = [];
  const pattern = key.split(/(\{\d+\})/).map(piece => {
    const m = piece.match(/^\{(\d+)\}$/);
    if (m) { indices.push(Number(m[1])); return '([\\s\\S]*?)'; }
    return piece.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('');
  return { key, regex: new RegExp(`^${pattern}$`), indices };
});
export function trDisplay(value: string): string {
  if (language === 'pl') return value;
  if (Object.prototype.hasOwnProperty.call(messages, value)) return messages[value];
  for (const { key, regex, indices } of patterns) {
    const match = value.match(regex);
    if (match) {
      const args: string[] = [];
      indices.forEach((index, i) => { args[index] = match[i + 1]; });
      return tr(key, ...args);
    }
  }
  return value;
}

export function applyLanguageMetadata(languageToSet: Language = language): void {
  document.documentElement.lang = languageToSet;
  if (languageToSet === 'pl') {
    document.title = 'PhishGuard — Bezpieczniejsza poczta zaczyna się od wiedzy';
  } else {
    document.title = 'PhishGuard — Safer email starts with knowledge';
  }
}
export function selectLanguage(next: Language): void {
  try { window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next); } catch { /* use the current language if blocked */ }
  // Reinitialize exercise data and API queries in one locale; avoids mixing translations and stale feedback.
  window.location.reload();
}
