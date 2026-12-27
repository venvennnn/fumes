export const VALUE_MIN_HISTORY_DAYS = 14;
export const VALUE_WEEKS = 5;
export const BARELY_USED_BELOW = 18;
export const OFTEN_NEAR_LIMIT_AT = 90;

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

export interface HistoryPoint {
  at: number;
  usedPct: number | null;
}

export interface PlanPrice {
  providerId: string;
  monthlyPrice: number | null;
}

export type ValueLabel = "Barely used" | "Often near the limit" | null;

export interface ValueResult {
  ready: boolean;
  daysLeft: number;
  averagePeakPct: number | null;
  label: ValueLabel;
}

export function historySpanDays(points: HistoryPoint[], now: number): number {
  if (points.length === 0) {
    return 0;
  }
  const earliest = Math.min(...points.map((point) => point.at));
  return Math.max(0, (now - earliest) / DAY_MS);
}

export function weeklyPeaks(points: HistoryPoint[], now: number, weeks = VALUE_WEEKS): number[] {
  const peaks: number[] = [];
  for (let index = 0; index < weeks; index += 1) {
    const weekEnd = now - index * WEEK_MS;
    const weekStart = weekEnd - WEEK_MS;
    const inWeek = points.filter(
      (point) => point.at >= weekStart && point.at < weekEnd && point.usedPct !== null,
    );
    if (inWeek.length === 0) {
      continue;
    }
    peaks.push(Math.max(...inWeek.map((point) => point.usedPct as number)));
  }
  return peaks;
}

export function valueForPlan(points: HistoryPoint[], now: number): ValueResult {
  const span = historySpanDays(points, now);
  if (span < VALUE_MIN_HISTORY_DAYS) {
    return {
      ready: false,
      daysLeft: Math.ceil(VALUE_MIN_HISTORY_DAYS - span),
      averagePeakPct: null,
      label: null,
    };
  }

  const peaks = weeklyPeaks(points, now);
  if (peaks.length === 0) {
    return {
      ready: false,
      daysLeft: 0,
      averagePeakPct: null,
      label: null,
    };
  }

  const averagePeakPct = peaks.reduce((sum, peak) => sum + peak, 0) / peaks.length;
  let label: ValueLabel = null;
  if (averagePeakPct < BARELY_USED_BELOW) {
    label = "Barely used";
  } else if (averagePeakPct >= OFTEN_NEAR_LIMIT_AT) {
    label = "Often near the limit";
  }

  return {
    ready: true,
    daysLeft: 0,
    averagePeakPct,
    label,
  };
}
