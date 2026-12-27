import type { ProviderSnapshot } from "./schema";
import {
  earliestRunsOutAt,
  isStale,
  isToolLow,
  tightestLeftPercent,
} from "./pace";

export type ToolKind = "chat" | "coding" | "media" | "api";

export interface RankedTool {
  snapshot: ProviderSnapshot;
  kind: ToolKind;
}

export function canReplace(current: ToolKind, candidate: ToolKind): boolean {
  if (current === candidate) {
    return true;
  }
  const swappable = current === "chat" || current === "coding";
  const candidateSwappable = candidate === "chat" || candidate === "coding";
  return swappable && candidateSwappable;
}

export function orderTools(tools: RankedTool[], now: number): RankedTool[] {
  return [...tools].sort((a, b) => {
    const aLow = isToolLow(a.snapshot, now);
    const bLow = isToolLow(b.snapshot, now);
    if (aLow !== bLow) {
      return aLow ? -1 : 1;
    }
    if (aLow && bLow) {
      const aRun = earliestRunsOutAt(a.snapshot, now);
      const bRun = earliestRunsOutAt(b.snapshot, now);
      if (aRun !== null && bRun !== null && aRun !== bRun) {
        return aRun - bRun;
      }
      if (aRun !== null && bRun === null) {
        return -1;
      }
      if (aRun === null && bRun !== null) {
        return 1;
      }
    }
    const aLeft = tightestLeftPercent(a.snapshot);
    const bLeft = tightestLeftPercent(b.snapshot);
    if (aLeft === null && bLeft === null) {
      return 0;
    }
    if (aLeft === null) {
      return 1;
    }
    if (bLeft === null) {
      return -1;
    }
    return aLeft - bLeft;
  });
}

export function mostRoom(
  current: RankedTool,
  candidates: RankedTool[],
  now: number,
): RankedTool | null {
  const eligible = candidates.filter((candidate) => {
    if (candidate.snapshot.providerId === current.snapshot.providerId &&
      candidate.snapshot.accountHash === current.snapshot.accountHash) {
      return false;
    }
    if (!canReplace(current.kind, candidate.kind)) {
      return false;
    }
    if (candidate.snapshot.confidence === "estimated") {
      return false;
    }
    if (isStale(candidate.snapshot, now) || isToolLow(candidate.snapshot, now)) {
      return false;
    }
    return tightestLeftPercent(candidate.snapshot) !== null;
  });

  if (eligible.length === 0) {
    return null;
  }

  return eligible.reduce((best, candidate) => {
    const bestLeft = tightestLeftPercent(best.snapshot);
    const candidateLeft = tightestLeftPercent(candidate.snapshot);
    if (bestLeft === null) {
      return candidate;
    }
    if (candidateLeft === null) {
      return best;
    }
    return candidateLeft > bestLeft ? candidate : best;
  });
}
