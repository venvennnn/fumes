import type { ProviderSnapshot, QuotaWindow } from "./schema";
import { isPaceLow, resetHasPassed, usedPercent } from "./pace";

export const DEFAULT_LAST_WARNING = 95;

export type AlertKind = "first" | "last" | "pace" | "reset";

export interface AlertSettings {
  firstWarning: number;
  lastWarning: number;
  pace: boolean;
  reset: boolean;
}

export interface AlertMute {
  untilReset: boolean;
  windowId: string;
  resetsAt: number | null;
}

export interface FiredAlert {
  key: string;
  kind: AlertKind;
  providerId: string;
  accountHash: string;
  windowId: string;
}

export function alertKey(
  providerId: string,
  accountHash: string,
  windowId: string,
  resetsAt: number | null,
  kind: AlertKind,
): string {
  return `${providerId}:${accountHash}:${windowId}:${resetsAt ?? "none"}:${kind}`;
}

function windowMuted(window: QuotaWindow, mute: AlertMute | undefined, now: number): boolean {
  if (!mute?.untilReset) {
    return false;
  }
  if (mute.windowId !== window.id) {
    return false;
  }
  if (mute.resetsAt !== null && now >= mute.resetsAt) {
    return false;
  }
  return true;
}

export function alertsForWindow(
  snapshot: ProviderSnapshot,
  window: QuotaWindow,
  now: number,
  settings: AlertSettings,
  alreadySent: ReadonlySet<string>,
  mute?: AlertMute,
): FiredAlert[] {
  if (windowMuted(window, mute, now)) {
    return [];
  }

  const fired: FiredAlert[] = [];
  const push = (kind: AlertKind) => {
    const key = alertKey(
      snapshot.providerId,
      snapshot.accountHash,
      window.id,
      window.resetsAt,
      kind,
    );
    if (!alreadySent.has(key)) {
      fired.push({
        key,
        kind,
        providerId: snapshot.providerId,
        accountHash: snapshot.accountHash,
        windowId: window.id,
      });
    }
  };

  if (resetHasPassed(window, now)) {
    if (settings.reset) {
      push("reset");
    }
    return fired;
  }

  const usedPct = usedPercent(window);
  if (usedPct !== null && usedPct >= settings.firstWarning) {
    push("first");
  }
  if (usedPct !== null && usedPct >= settings.lastWarning) {
    push("last");
  }
  if (settings.pace && isPaceLow(window, now)) {
    push("pace");
  }

  return fired;
}

export function alertsForSnapshot(
  snapshot: ProviderSnapshot,
  now: number,
  settings: AlertSettings,
  alreadySent: ReadonlySet<string>,
  mute?: AlertMute,
): FiredAlert[] {
  return snapshot.windows.flatMap((window) =>
    alertsForWindow(snapshot, window, now, settings, alreadySent, mute),
  );
}
