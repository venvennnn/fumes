import type { ProviderSnapshot, QuotaWindow, SnapshotStatus } from "../../engine/schema";
import type { ParseContext } from "../types";

export function emptySnapshot(
  providerId: string,
  context: ParseContext,
  status: SnapshotStatus,
): ProviderSnapshot {
  return {
    providerId,
    accountHash: context.accountHash,
    confidence: "exact",
    status,
    windows: [],
    fetchedAt: context.fetchedAt,
  };
}

export function okSnapshot(
  providerId: string,
  context: ParseContext,
  windows: QuotaWindow[],
  tierName?: string,
): ProviderSnapshot {
  return {
    providerId,
    accountHash: context.accountHash,
    ...(tierName ? { tierName } : {}),
    confidence: "exact",
    status: "ok",
    windows,
    fetchedAt: context.fetchedAt,
  };
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

export function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function readString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function readNumericString(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function monthWindowBounds(now: number): { startMs: number; resetsAt: number; durationMs: number } {
  const date = new Date(now);
  const startMs = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
  const resetsAt = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
  return { startMs, resetsAt, durationMs: resetsAt - startMs };
}
