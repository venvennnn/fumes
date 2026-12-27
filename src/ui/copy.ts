import type { ProviderSnapshot } from "../engine/schema";
import { isStale, resetHasPassed } from "../engine/pace";
import { readingAge } from "./age";

export function signedOutMessage(providerName: string): string {
  return `Sign in to ${providerName} to update this`;
}

export function noReadingMessage(providerName: string): string {
  return `Open ${providerName} to get your first reading`;
}

export function readingCaption(snapshot: ProviderSnapshot, now: number): string {
  if (snapshot.windows.some((window) => resetHasPassed(window, now))) {
    return "Should have reset";
  }
  if (isStale(snapshot, now) || snapshot.status === "stale") {
    return "Out of date";
  }
  return readingAge(snapshot.fetchedAt, now);
}
