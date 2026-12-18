import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_CERTIFICATE_ISSUANCES,
  damerauLevenshtein,
  loadCertificateIssuance,
  normalizePolishText,
  saveCertificateIssuance,
  validateCertificateNameCorrection,
} from './certificate-issuance.ts';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

test('normalizePolishText strips all Polish diacritics including ł/Ł', () => {
  assert.equal(normalizePolishText('Łukasz Żółć ĄĆĘŃÓŚŹ'), 'lukasz zolc acenosz');
  assert.equal(normalizePolishText('Małgorzata Świątek'), 'malgorzata swiatek');
});

test('damerauLevenshtein treats adjacent transpositions as distance 1', () => {
  assert.equal(damerauLevenshtein('kowalski', 'kowlaski'), 1);
  assert.equal(damerauLevenshtein('jan', 'jna'), 1);
  assert.equal(damerauLevenshtein('anna', 'anna'), 0);
});

test('accepts Polish diacritics, capitalization, and whitespace fixes', () => {
  assert.equal(
    validateCertificateNameCorrection('jan kowalski', 'Jan Kowalski').allowed,
    true,
  );
  assert.equal(
    validateCertificateNameCorrection('Lukasz Zolkiewski', 'Łukasz Żółkiewski')
      .allowed,
    true,
  );
  assert.equal(
    validateCertificateNameCorrection('Anna Kowalska-Nowak', 'Anna Kowalska Nowak')
      .allowed,
    true,
  );
  assert.equal(
    validateCertificateNameCorrection('JanKowalski', 'Jan Kowalski').allowed,
    true,
  );
});

test('accepts swapped first and last name order (including with small typo)', () => {
  assert.equal(
    validateCertificateNameCorrection('Kowalski Jan', 'Jan Kowalski').allowed,
    true,
  );
  assert.equal(
    validateCertificateNameCorrection('Kowlaski Jan', 'Jan Kowalski').allowed,
    true,
  );
});

test('accepts plausible typos in first or last name', () => {
  assert.equal(
    validateCertificateNameCorrection('Jan Kowlaski', 'Jan Kowalski').allowed,
    true,
  );
  assert.equal(
    validateCertificateNameCorrection('Jna Kowlaski', 'Jan Kowalski').allowed,
    true,
  );
  assert.equal(
    validateCertificateNameCorrection('Katarzyna Wisniewska', 'Katarzyna Wiśniewska')
      .allowed,
    true,
  );
  assert.equal(
    validateCertificateNameCorrection('Jan Kowalskiego', 'Jan Kowalski').allowed,
    true,
  );
  assert.equal(
    validateCertificateNameCorrection('Katarzyan Wisneiwska', 'Katarzyna Wiśniewska')
      .allowed,
    true,
  );
  assert.equal(
    validateCertificateNameCorrection('Jan Kowalcsik', 'Jan Kowalski').allowed,
    true,
  );
});

test('accepts adding or expanding a second part when one name token matches', () => {
  assert.equal(
    validateCertificateNameCorrection('Jan', 'Jan Kowalski').allowed,
    true,
  );
  assert.equal(
    validateCertificateNameCorrection('Kowalski', 'Jan Kowalski').allowed,
    true,
  );
  assert.equal(
    validateCertificateNameCorrection('Jan K.', 'Jan Kowalski').allowed,
    true,
  );
  assert.equal(
    validateCertificateNameCorrection('J. Kowalski', 'Jan Kowalski').allowed,
    true,
  );
  assert.equal(
    validateCertificateNameCorrection('Anna Nowak', 'Anna Nowak-Kowalska').allowed,
    true,
  );
  assert.equal(
    validateCertificateNameCorrection('Jan Adam Kowalski', 'Jan Kowalski').allowed,
    true,
  );
});

test('rejects unrelated names, including swapping in a different person', () => {
  const completelyDifferent = validateCertificateNameCorrection(
    'Jan Kowalski',
    'Marek Wiśniewski',
  );
  assert.equal(completelyDifferent.allowed, false);
  assert.equal(completelyDifferent.reason, 'different_person');
  assert.ok(completelyDifferent.message);

  const differentSurname = validateCertificateNameCorrection(
    'Jan Kowalski',
    'Jan Nowak',
  );
  assert.equal(differentSurname.allowed, false);
  assert.equal(differentSurname.reason, 'different_person');

  const differentFirstName = validateCertificateNameCorrection(
    'Anna Kowalska',
    'Piotr Kowalski',
  );
  assert.equal(differentFirstName.allowed, false);
  assert.equal(differentFirstName.reason, 'different_person');

  const shortUnrelated = validateCertificateNameCorrection('Jan Kot', 'Ewa Lis');
  assert.equal(shortUnrelated.allowed, false);
  assert.equal(shortUnrelated.reason, 'different_person');

  const singleLetterExpansion = validateCertificateNameCorrection(
    'A',
    'Piotr Nowak',
  );
  assert.equal(singleLetterExpansion.allowed, false);
});

test('rejects blank and unchanged submissions without treating them as different person', () => {
  const blank = validateCertificateNameCorrection('Jan Kowalski', '   ');
  assert.equal(blank.allowed, false);
  assert.equal(blank.reason, 'empty');

  const unchanged = validateCertificateNameCorrection(
    'Jan Kowalski',
    '  Jan   Kowalski ',
  );
  assert.equal(unchanged.allowed, false);
  assert.equal(unchanged.reason, 'unchanged');
});

test('persists and isolates issuance state per simulation run key', () => {
  const storage = createMemoryStorage();
  const runA = 'run-aaa';
  const runB = 'run-bbb';

  assert.equal(loadCertificateIssuance(runA, storage), null);

  const record = {
    originalName: 'Jan Kowlaski',
    issuedName: 'Jan Kowalski',
    issuedAtIso: '2026-12-18T10:30:00.000Z',
    issuanceCount: MAX_CERTIFICATE_ISSUANCES,
  };
  saveCertificateIssuance(runA, record, storage);

  assert.deepEqual(loadCertificateIssuance(runA, storage), record);
  assert.equal(loadCertificateIssuance(runB, storage), null);
});

test('ignores malformed or out-of-range storage payloads safely', () => {
  const storage = createMemoryStorage();
  storage.setItem('phishguard:cert-issuance:bad-json', '{not valid');
  assert.equal(loadCertificateIssuance('bad-json', storage), null);

  storage.setItem(
    'phishguard:cert-issuance:bad-count',
    JSON.stringify({
      originalName: 'Jan Kowalski',
      issuedName: 'Jan Kowalski',
      issuedAtIso: '2026-12-18T10:30:00.000Z',
      issuanceCount: 99,
    }),
  );
  assert.equal(loadCertificateIssuance('bad-count', storage), null);
});
