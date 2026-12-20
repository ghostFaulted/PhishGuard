import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_SIMULATION_ATTEMPTS_PER_DAY,
  SIMULATION_ATTEMPT_WINDOW_MS,
  SIMULATION_ATTEMPTS_STORAGE_KEY,
  formatNextAttemptUnlock,
  pruneAttemptTimestamps,
  readSimulationAttempts,
  recordSimulationAttempt,
} from './simulation-attempts.ts';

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

function createThrowingStorage(): Storage {
  return {
    length: 0,
    clear() {
      throw new Error('Storage disabled');
    },
    getItem() {
      throw new Error('Storage disabled');
    },
    key() {
      throw new Error('Storage disabled');
    },
    removeItem() {
      throw new Error('Storage disabled');
    },
    setItem() {
      throw new Error('Quota exceeded');
    },
  };
}

test('starts with full attempts available when storage is empty', () => {
  const storage = createMemoryStorage();
  const now = Date.UTC(2026, 11, 18, 12, 0, 0);

  const status = readSimulationAttempts(storage, now);
  assert.equal(status.attemptsUsed, 0);
  assert.equal(status.maxAttempts, MAX_SIMULATION_ATTEMPTS_PER_DAY);
  assert.equal(status.remainingAttempts, 2);
  assert.equal(status.isLimitReached, false);
  assert.equal(status.nextAvailableAt, null);
  assert.deepEqual(status.timestamps, []);
});

test('records up to 2 attempts within 24 hours and computes next unlock from oldest attempt', () => {
  const storage = createMemoryStorage();
  const t1 = Date.UTC(2026, 11, 18, 10, 0, 0);
  const t2 = Date.UTC(2026, 11, 18, 13, 30, 0);

  const afterFirst = recordSimulationAttempt(storage, t1);
  assert.equal(afterFirst.attemptsUsed, 1);
  assert.equal(afterFirst.remainingAttempts, 1);
  assert.equal(afterFirst.isLimitReached, false);
  assert.equal(afterFirst.nextAvailableAt, null);
  assert.deepEqual(afterFirst.timestamps, [t1]);

  const afterSecond = recordSimulationAttempt(storage, t2);
  assert.equal(afterSecond.attemptsUsed, 2);
  assert.equal(afterSecond.remainingAttempts, 0);
  assert.equal(afterSecond.isLimitReached, true);
  assert.equal(afterSecond.nextAvailableAt, t1 + SIMULATION_ATTEMPT_WINDOW_MS);
  assert.deepEqual(afterSecond.timestamps, [t1, t2]);
});

test('unlocks a new attempt automatically once 24 hours pass since the oldest attempt', () => {
  const storage = createMemoryStorage();
  const t1 = Date.UTC(2026, 11, 18, 10, 0, 0);
  const t2 = Date.UTC(2026, 11, 18, 14, 0, 0);

  recordSimulationAttempt(storage, t1);
  recordSimulationAttempt(storage, t2);

  // 1 ms before 24h after t1 -> still blocked
  const justBeforeUnlock = readSimulationAttempts(
    storage,
    t1 + SIMULATION_ATTEMPT_WINDOW_MS - 1,
  );
  assert.equal(justBeforeUnlock.isLimitReached, true);
  assert.equal(justBeforeUnlock.remainingAttempts, 0);

  // Exactly 24h after t1 -> t1 expires, 1 attempt becomes available
  const atUnlock = readSimulationAttempts(
    storage,
    t1 + SIMULATION_ATTEMPT_WINDOW_MS,
  );
  assert.equal(atUnlock.isLimitReached, false);
  assert.equal(atUnlock.attemptsUsed, 1);
  assert.equal(atUnlock.remainingAttempts, 1);
  assert.equal(atUnlock.nextAvailableAt, null);
  assert.deepEqual(atUnlock.timestamps, [t2]);

  // Storage was pruned to remove expired t1
  const persisted = JSON.parse(
    storage.getItem(SIMULATION_ATTEMPTS_STORAGE_KEY) ?? '[]',
  );
  assert.deepEqual(persisted, [t2]);

  // After t2 also expires -> both attempts available and storage key cleaned up
  const afterAllExpired = readSimulationAttempts(
    storage,
    t2 + SIMULATION_ATTEMPT_WINDOW_MS,
  );
  assert.equal(afterAllExpired.attemptsUsed, 0);
  assert.equal(afterAllExpired.remainingAttempts, 2);
  assert.equal(storage.getItem(SIMULATION_ATTEMPTS_STORAGE_KEY), null);
});

test('handles malformed, non-array, and invalid-entry storage payloads safely', () => {
  const storage = createMemoryStorage();
  const now = Date.UTC(2026, 11, 18, 12, 0, 0);

  storage.setItem(SIMULATION_ATTEMPTS_STORAGE_KEY, '{not-valid-json');
  assert.equal(readSimulationAttempts(storage, now).remainingAttempts, 2);

  storage.setItem(SIMULATION_ATTEMPTS_STORAGE_KEY, JSON.stringify({ count: 5 }));
  assert.equal(readSimulationAttempts(storage, now).remainingAttempts, 2);

  // Mixed valid, expired, non-numeric, and far-future timestamps
  const validTs = now - 60_000;
  storage.setItem(
    SIMULATION_ATTEMPTS_STORAGE_KEY,
    JSON.stringify([
      'bad',
      null,
      NaN,
      now - SIMULATION_ATTEMPT_WINDOW_MS - 1000,
      now + SIMULATION_ATTEMPT_WINDOW_MS * 10,
      validTs,
    ]),
  );
  const status = readSimulationAttempts(storage, now);
  assert.equal(status.attemptsUsed, 1);
  assert.equal(status.remainingAttempts, 1);
  assert.deepEqual(status.timestamps, [validTs]);
});

test('handles null or throwing storage gracefully without crashing', () => {
  const now = Date.UTC(2026, 11, 18, 12, 0, 0);

  const nullRead = readSimulationAttempts(null, now);
  assert.equal(nullRead.remainingAttempts, 2);
  assert.equal(nullRead.isLimitReached, false);

  const nullRecord = recordSimulationAttempt(null, now);
  assert.equal(nullRecord.attemptsUsed, 1);
  assert.equal(nullRecord.remainingAttempts, 1);

  const throwing = createThrowingStorage();
  assert.equal(readSimulationAttempts(throwing, now).remainingAttempts, 2);
  const recorded = recordSimulationAttempt(throwing, now);
  assert.equal(recorded.attemptsUsed, 1);
  assert.equal(recorded.remainingAttempts, 1);
});

test('pruneAttemptTimestamps sorts ascending and drops expired entries', () => {
  const now = Date.UTC(2026, 11, 18, 12, 0, 0);
  const older = now - 3 * 60 * 60 * 1000;
  const newer = now - 1 * 60 * 60 * 1000;
  const expired = now - SIMULATION_ATTEMPT_WINDOW_MS;

  assert.deepEqual(pruneAttemptTimestamps([newer, expired, older], now), [
    older,
    newer,
  ]);
});

test('formatNextAttemptUnlock formats Polish relative and day/time output', () => {
  const now = new Date(2026, 11, 18, 10, 0, 0).getTime();
  const laterToday = new Date(2026, 11, 18, 15, 30, 0).getTime();
  const tomorrow = new Date(2026, 11, 19, 10, 0, 0).getTime();

  const todayFormatted = formatNextAttemptUnlock(laterToday, now, "pl");
  assert.match(todayFormatted, /^dzisiaj o 15:30 \(za 5 godz\. 30 min\)$/);

  const tomorrowFormatted = formatNextAttemptUnlock(tomorrow, now, "pl");
  assert.match(tomorrowFormatted, /^jutro o 10:00 \(za 24 godz\.\)$/);
});

test('formatNextAttemptUnlock defaults to English', () => {
  const now = new Date(2026, 11, 18, 10, 0, 0).getTime();
  const later = new Date(2026, 11, 18, 15, 30, 0).getTime();
  assert.equal(formatNextAttemptUnlock(later, now), 'today at 15:30 (in 5h 30m)');
});
