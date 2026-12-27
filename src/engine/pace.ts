import type { ProviderSnapshot, QuotaWindow } from "./schema";

export const PACE_MIN_ELAPSED_FRACTION = 0.05;
export const LOW_PACE_RATIO = 1.15;
export const DEFAULT_FIRST_WARNING = 80;
export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export interface PaceResult {
  known: boolean;
  elapsedMs: number | null;
  usedPct: number | null;
  leftPct: number | null;
  evenPct: number | null;
  paceRatio: number | null;
  runsOutAt: number | null;
  runsOutInMs: number | null;
}

export function calendarMonthDurationMs(resetsAt: number): number {
  const end = new Date(resetsAt);
  const start = new Date(end.getTime());
  start.setUTCMonth(start.getUTCMonth() - 1);
  return end.getTime() - start.getTime();
}

export function resolveDurationMs(window: QuotaWindow): number | null {
  if (window.durationMs !== null) {
    return window.durationMs;
  }
  if (window.calendarMonth === true && window.resetsAt !== null) {
    return calendarMonthDurationMs(window.resetsAt);
  }
  return null;
}

export function usedAmount(window: QuotaWindow): number | null {
  if (window.used !== null) {
    return window.used;
  }
  if (window.limit !== null && window.remaining !== null) {
    return window.limit - window.remaining;
  }
  return null;
}

export function remainingAmount(window: QuotaWindow): number | null {
  if (window.remaining !== null) {
    return window.remaining;
  }
  if (window.limit !== null && window.used !== null) {
    return window.limit - window.used;
  }
  return null;
}

export function usedPercent(window: QuotaWindow): number | null {
  const used = usedAmount(window);
  if (used === null || window.limit === null || window.limit === 0) {
    return null;
  }
  return (used / window.limit) * 100;
}

export function leftPercent(window: QuotaWindow): number | null {
  const usedPct = usedPercent(window);
  if (usedPct === null) {
    return null;
  }
  return 100 - usedPct;
}

export function resetHasPassed(window: QuotaWindow, now: number): boolean {
  return window.resetsAt !== null && now >= window.resetsAt;
}

export function pace(window: QuotaWindow, now: number): PaceResult {
  const unknown: PaceResult = {
    known: false,
    elapsedMs: null,
    usedPct: usedPercent(window),
    leftPct: leftPercent(window),
    evenPct: null,
    paceRatio: null,
    runsOutAt: null,
    runsOutInMs: null,
  };

  if (resetHasPassed(window, now)) {
    return unknown;
  }

  const durationMs = resolveDurationMs(window);
  const usedPct = usedPercent(window);
  if (durationMs === null || durationMs <= 0 || window.resetsAt === null || usedPct === null) {
    return unknown;
  }

  const elapsedMs = durationMs - (window.resetsAt - now);
  if (elapsedMs < 0 || elapsedMs / durationMs < PACE_MIN_ELAPSED_FRACTION) {
    return { ...unknown, elapsedMs };
  }

  const evenPct = (elapsedMs / durationMs) * 100;
  if (evenPct === 0) {
    return { ...unknown, elapsedMs, evenPct };
  }

  const paceRatio = usedPct / evenPct;
  let runsOutAt: number | null = null;
  let runsOutInMs: number | null = null;
  if (usedPct > 0) {
    runsOutInMs = (elapsedMs * (100 - usedPct)) / usedPct;
    runsOutAt = now + runsOutInMs;
  }

  return {
    known: true,
    elapsedMs,
    usedPct,
    leftPct: 100 - usedPct,
    evenPct,
    paceRatio,
    runsOutAt,
    runsOutInMs,
  };
}

export function isPaceLow(window: QuotaWindow, now: number): boolean {
  if (resetHasPassed(window, now)) {
    return false;
  }
  const result = pace(window, now);
  if (
    !result.known ||
    result.paceRatio === null ||
    result.runsOutAt === null ||
    window.resetsAt === null
  ) {
    return false;
  }
  return result.paceRatio >= LOW_PACE_RATIO && result.runsOutAt < window.resetsAt;
}

export function isWindowLow(
  window: QuotaWindow,
  now: number,
  firstWarning = DEFAULT_FIRST_WARNING,
): boolean {
  if (resetHasPassed(window, now)) {
    return false;
  }
  const usedPct = usedPercent(window);
  if (usedPct !== null && usedPct >= firstWarning) {
    return true;
  }
  return isPaceLow(window, now);
}

export function isToolLow(
  snapshot: ProviderSnapshot,
  now: number,
  firstWarning = DEFAULT_FIRST_WARNING,
): boolean {
  return snapshot.windows.some((window) => isWindowLow(window, now, firstWarning));
}

export function tightestLeftPercent(snapshot: ProviderSnapshot): number | null {
  const values = snapshot.windows
    .map((window) => leftPercent(window))
    .filter((value): value is number => value !== null);
  if (values.length === 0) {
    return null;
  }
  return Math.min(...values);
}

export function earliestRunsOutAt(snapshot: ProviderSnapshot, now: number): number | null {
  const times = snapshot.windows
    .map((window) => pace(window, now).runsOutAt)
    .filter((value): value is number => value !== null);
  if (times.length === 0) {
    return null;
  }
  return Math.min(...times);
}

export function formatRunOut(ms: number): string {
  if (ms < HOUR_MS) {
    const minutes = Math.max(1, Math.round(ms / (60 * 1000)));
    return `${minutes} min`;
  }
  if (ms < DAY_MS) {
    const hours = Math.max(1, Math.round(ms / HOUR_MS));
    return hours === 1 ? "1 hour" : `${hours} hours`;
  }
  const days = Math.max(1, Math.floor(ms / DAY_MS));
  return days === 1 ? "1 day" : `${days} days`;
}

export function formatBalance(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export type HeadlineKind = "run_out" | "percent" | "balance" | "reset" | "none";

export interface Headline {
  kind: HeadlineKind;
  figure: string;
  caption: string;
}

export function headline(snapshot: ProviderSnapshot, now: number): Headline {
  if (snapshot.status === "no_reading" || snapshot.windows.length === 0) {
    return { kind: "none", figure: "No reading yet", caption: "" };
  }

  if (snapshot.windows.some((window) => resetHasPassed(window, now))) {
    return { kind: "reset", figure: "Should have reset", caption: "" };
  }

  const lowWindows = snapshot.windows.filter((window) => isWindowLow(window, now));
  const runOutCandidates = (lowWindows.length > 0 ? lowWindows : snapshot.windows)
    .map((window) => {
      const result = pace(window, now);
      if (
        result.known &&
        result.runsOutAt !== null &&
        result.runsOutInMs !== null &&
        window.resetsAt !== null &&
        result.runsOutAt < window.resetsAt
      ) {
        return result.runsOutInMs;
      }
      return null;
    })
    .filter((value): value is number => value !== null);

  if (runOutCandidates.length > 0 && isToolLow(snapshot, now)) {
    const soonest = Math.min(...runOutCandidates);
    return {
      kind: "run_out",
      figure: formatRunOut(soonest),
      caption: "left at this pace",
    };
  }

  const left = tightestLeftPercent(snapshot);
  if (left !== null) {
    return {
      kind: "percent",
      figure: `${Math.round(left)}%`,
      caption: "left",
    };
  }

  const balances = snapshot.windows.filter(
    (window) => window.unit === "currency" && window.remaining !== null && window.currency,
  );
  if (balances.length === 1) {
    const window = balances[0];
    if (window && window.remaining !== null && window.currency) {
      return {
        kind: "balance",
        figure: formatBalance(window.remaining, window.currency),
        caption: "left",
      };
    }
  }

  return { kind: "none", figure: "No reading yet", caption: "" };
}

export function applyPassedReset(snapshot: ProviderSnapshot, now: number): ProviderSnapshot {
  const passed = snapshot.windows.some((window) => resetHasPassed(window, now));
  if (!passed) {
    return snapshot;
  }
  return {
    ...snapshot,
    confidence: "estimated",
  };
}

export function isStale(snapshot: ProviderSnapshot, now: number): boolean {
  return now - snapshot.fetchedAt > STALE_AFTER_MS;
}
