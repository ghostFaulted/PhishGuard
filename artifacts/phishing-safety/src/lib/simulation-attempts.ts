import { language, type Language } from "./i18n";
export const MAX_SIMULATION_ATTEMPTS_PER_DAY = 2;
export const SIMULATION_ATTEMPT_WINDOW_MS = 24 * 60 * 60 * 1000;
export const SIMULATION_ATTEMPTS_STORAGE_KEY = 'phishguard:simulation-attempts';

const MAX_CLOCK_SKEW_MS = 60 * 1000;

export interface SimulationAttemptStatus {
  attemptsUsed: number;
  maxAttempts: number;
  remainingAttempts: number;
  isLimitReached: boolean;
  nextAvailableAt: number | null;
  timestamps: number[];
}

function getDefaultStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function pruneAttemptTimestamps(
  timestamps: readonly unknown[],
  nowMs: number = Date.now(),
): number[] {
  const cutoff = nowMs - SIMULATION_ATTEMPT_WINDOW_MS;
  const upperBound = nowMs + MAX_CLOCK_SKEW_MS;

  return timestamps
    .filter(
      (value): value is number =>
        typeof value === 'number' &&
        Number.isFinite(value) &&
        value > cutoff &&
        value <= upperBound,
    )
    .sort((a, b) => a - b);
}

export function buildSimulationAttemptStatus(
  timestamps: readonly unknown[],
  nowMs: number = Date.now(),
): SimulationAttemptStatus {
  const pruned = pruneAttemptTimestamps(timestamps, nowMs);
  const attemptsUsed = pruned.length;
  const remainingAttempts = Math.max(
    0,
    MAX_SIMULATION_ATTEMPTS_PER_DAY - attemptsUsed,
  );
  const isLimitReached = remainingAttempts === 0;
  const nextAvailableAt = isLimitReached
    ? pruned[pruned.length - MAX_SIMULATION_ATTEMPTS_PER_DAY] +
      SIMULATION_ATTEMPT_WINDOW_MS
    : null;

  return {
    attemptsUsed,
    maxAttempts: MAX_SIMULATION_ATTEMPTS_PER_DAY,
    remainingAttempts,
    isLimitReached,
    nextAvailableAt,
    timestamps: pruned,
  };
}

function writeTimestampsSafely(
  storage: Storage | null,
  timestamps: number[],
): void {
  if (!storage) return;
  try {
    if (timestamps.length === 0) {
      storage.removeItem(SIMULATION_ATTEMPTS_STORAGE_KEY);
    } else {
      storage.setItem(
        SIMULATION_ATTEMPTS_STORAGE_KEY,
        JSON.stringify(timestamps),
      );
    }
  } catch {
    // Ignore storage quota or private-mode errors cleanly
  }
}

export function readSimulationAttempts(
  storage: Storage | null = getDefaultStorage(),
  nowMs: number = Date.now(),
): SimulationAttemptStatus {
  if (!storage) {
    return buildSimulationAttemptStatus([], nowMs);
  }

  try {
    const raw = storage.getItem(SIMULATION_ATTEMPTS_STORAGE_KEY);
    if (!raw) {
      return buildSimulationAttemptStatus([], nowMs);
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return buildSimulationAttemptStatus([], nowMs);
    }

    const status = buildSimulationAttemptStatus(parsed, nowMs);

    // Clean up expired or invalid entries in storage when they differ from raw data
    const changed =
      status.timestamps.length !== parsed.length ||
      status.timestamps.some((ts, idx) => parsed[idx] !== ts);
    if (changed) {
      writeTimestampsSafely(storage, status.timestamps);
    }

    return status;
  } catch {
    return buildSimulationAttemptStatus([], nowMs);
  }
}

export function recordSimulationAttempt(
  storage: Storage | null = getDefaultStorage(),
  nowMs: number = Date.now(),
): SimulationAttemptStatus {
  const current = readSimulationAttempts(storage, nowMs);
  const nextTimestamps = pruneAttemptTimestamps(
    [...current.timestamps, nowMs],
    nowMs,
  );
  writeTimestampsSafely(storage, nextTimestamps);
  return buildSimulationAttemptStatus(nextTimestamps, nowMs);
}

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function formatNextAttemptUnlock(
  nextAvailableAt: number,
  nowMs: number = Date.now(),
  displayLanguage: Language = language,
): string {
  const target = new Date(nextAvailableAt);
  const now = new Date(nowMs);
  const tomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
  );

  const locale = displayLanguage === 'pl' ? 'pl-PL' : 'en-GB';
  const timeFormatter = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
  });
  const timeText = timeFormatter.format(target);

  let whenText: string;
  if (isSameLocalDay(target, now)) {
    whenText = displayLanguage === "en" ? `today at ${timeText}` : `dzisiaj o ${timeText}`;
  } else if (isSameLocalDay(target, tomorrow)) {
    whenText = displayLanguage === "en" ? `tomorrow at ${timeText}` : `jutro o ${timeText}`;
  } else {
    const dateFormatter = new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: '2-digit',
    });
    whenText = displayLanguage === "en" ? `${dateFormatter.format(target)} at ${timeText}` : `${dateFormatter.format(target)} o ${timeText}`;
  }

  const diffMs = Math.max(0, nextAvailableAt - nowMs);
  const totalMinutes = Math.ceil(diffMs / 60_000);
  if (totalMinutes <= 1) {
    return displayLanguage === "en" ? `${whenText} (in less than a minute)` : `${whenText} (za mniej niż minutę)`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  let relativeText: string;
  if (hours > 0 && minutes > 0) {
    relativeText = displayLanguage === "en" ? `in ${hours}h ${minutes}m` : `za ${hours} godz. ${minutes} min`;
  } else if (hours > 0) {
    relativeText = displayLanguage === "en" ? `in ${hours}h` : `za ${hours} godz.`;
  } else {
    relativeText = displayLanguage === "en" ? `in ${minutes}m` : `za ${minutes} min`;
  }

  return `${whenText} (${relativeText})`;
}
