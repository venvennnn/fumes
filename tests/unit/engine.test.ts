import { describe, expect, it } from "vitest";
import { alertsForSnapshot, type AlertSettings } from "../../src/engine/alerts";
import {
  applyPassedReset,
  calendarMonthDurationMs,
  headline,
  isToolLow,
  isWindowLow,
  pace,
} from "../../src/engine/pace";
import { parseSnapshot, type ProviderSnapshot, type QuotaWindow } from "../../src/engine/schema";
import { mostRoom, orderTools, type RankedTool } from "../../src/engine/suggest";
import { valueForPlan, type HistoryPoint } from "../../src/engine/value";

const NOW = Date.UTC(2026, 11, 27, 12, 0, 0);
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function window(partial: Partial<QuotaWindow> & Pick<QuotaWindow, "id" | "label">): QuotaWindow {
  return {
    used: null,
    limit: 100,
    remaining: null,
    unit: "percent",
    resetsAt: null,
    durationMs: null,
    ...partial,
  };
}

function snapshot(partial: Partial<ProviderSnapshot> & Pick<ProviderSnapshot, "providerId">): ProviderSnapshot {
  return {
    accountHash: "acct",
    confidence: "exact",
    status: "ok",
    windows: [],
    fetchedAt: NOW,
    ...partial,
  };
}

describe("pace table from the spec", () => {
  it("5 hours, 88% used, resets in 1h 42m: runs out in 27 min, low", () => {
    const w = window({
      id: "5h",
      label: "5 hour",
      used: 88,
      durationMs: 5 * HOUR,
      resetsAt: NOW + HOUR + 42 * MINUTE,
    });
    const result = pace(w, NOW);
    expect(result.known).toBe(true);
    expect(result.runsOutInMs).toBe(27 * MINUTE);
    expect(isWindowLow(w, NOW)).toBe(true);
    expect(headline(snapshot({ providerId: "claude", windows: [w] }), NOW)).toMatchObject({
      kind: "run_out",
      figure: "27 min",
    });
  });

  it("5 hours, 50% used, resets in 4h: ratio 2.5, runs out in 1 hour, low", () => {
    const w = window({
      id: "5h",
      label: "5 hour",
      used: 50,
      durationMs: 5 * HOUR,
      resetsAt: NOW + 4 * HOUR,
    });
    const result = pace(w, NOW);
    expect(result.paceRatio).toBe(2.5);
    expect(result.runsOutInMs).toBe(HOUR);
    expect(isWindowLow(w, NOW)).toBe(true);
  });

  it("30 days, 62% used, resets in 18 days: runs out in 7 days, low", () => {
    const w = window({
      id: "monthly",
      label: "Monthly",
      used: 62,
      durationMs: 30 * DAY,
      resetsAt: NOW + 18 * DAY,
    });
    const result = pace(w, NOW);
    expect(result.runsOutInMs).toBeCloseTo((12 * DAY * 38) / 62, 5);
    expect(headline(snapshot({ providerId: "suno", windows: [w] }), NOW).figure).toBe("7 days");
    expect(isWindowLow(w, NOW)).toBe(true);
  });

  it("30 days, 64% used, resets in 12 days: ratio 1.07, not low", () => {
    const w = window({
      id: "monthly",
      label: "Monthly",
      used: 64,
      durationMs: 30 * DAY,
      resetsAt: NOW + 12 * DAY,
    });
    const result = pace(w, NOW);
    expect(result.paceRatio).toBeCloseTo(1.0666, 3);
    expect(isWindowLow(w, NOW)).toBe(false);
  });

  it("7 days, 61% used, resets in 2d 6h: not low", () => {
    const w = window({
      id: "weekly",
      label: "Weekly",
      used: 61,
      durationMs: 7 * DAY,
      resetsAt: NOW + 2 * DAY + 6 * HOUR,
    });
    expect(isWindowLow(w, NOW)).toBe(false);
  });
});

describe("pace edge cases", () => {
  it("treats missing values as unknown and never as zero", () => {
    const w = window({
      id: "5h",
      label: "5 hour",
      used: null,
      limit: null,
      durationMs: 5 * HOUR,
      resetsAt: NOW + HOUR,
    });
    const result = pace(w, NOW);
    expect(result.known).toBe(false);
    expect(result.usedPct).toBeNull();
    expect(result.runsOutAt).toBeNull();
    expect(isWindowLow(w, NOW)).toBe(false);
  });

  it("does not invent a run-out time when use is zero", () => {
    const w = window({
      id: "5h",
      label: "5 hour",
      used: 0,
      durationMs: 5 * HOUR,
      resetsAt: NOW + 4 * HOUR,
    });
    const result = pace(w, NOW);
    expect(result.known).toBe(true);
    expect(result.usedPct).toBe(0);
    expect(result.runsOutAt).toBeNull();
    expect(isWindowLow(w, NOW)).toBe(false);
  });

  it("hides pace when less than 5% of the window has passed", () => {
    const w = window({
      id: "5h",
      label: "5 hour",
      used: 10,
      durationMs: 5 * HOUR,
      resetsAt: NOW + 5 * HOUR - 10 * MINUTE,
    });
    expect(pace(w, NOW).known).toBe(false);
  });

  it("hides pace when the clock moves before the window start", () => {
    const w = window({
      id: "5h",
      label: "5 hour",
      used: 10,
      durationMs: 5 * HOUR,
      resetsAt: NOW + 6 * HOUR,
    });
    expect(pace(w, NOW).known).toBe(false);
    expect(pace(w, NOW).elapsedMs).toBeLessThan(0);
  });

  it("does not claim 100% after a reset time passes", () => {
    const w = window({
      id: "5h",
      label: "5 hour",
      used: 88,
      durationMs: 5 * HOUR,
      resetsAt: NOW - MINUTE,
    });
    const snap = snapshot({ providerId: "claude", windows: [w] });
    expect(pace(w, NOW).known).toBe(false);
    expect(headline(snap, NOW)).toEqual({
      kind: "reset",
      figure: "Should have reset",
      caption: "",
    });
    expect(applyPassedReset(snap, NOW).confidence).toBe("estimated");
    expect(applyPassedReset(snap, NOW).windows[0]?.used).toBe(88);
  });

  it("uses the real calendar month length", () => {
    const februaryReset = Date.UTC(2026, 2, 1, 0, 0, 0);
    const marchReset = Date.UTC(2026, 3, 1, 0, 0, 0);
    expect(calendarMonthDurationMs(februaryReset)).toBe(28 * DAY);
    expect(calendarMonthDurationMs(marchReset)).toBe(31 * DAY);

    const leapReset = Date.UTC(2024, 2, 1, 0, 0, 0);
    expect(calendarMonthDurationMs(leapReset)).toBe(29 * DAY);

    const w = window({
      id: "monthly",
      label: "Monthly",
      used: 50,
      calendarMonth: true,
      durationMs: null,
      resetsAt: Date.UTC(2026, 2, 15, 0, 0, 0),
    });
    const midFebruary = Date.UTC(2026, 1, 20, 0, 0, 0);
    const result = pace(w, midFebruary);
    expect(result.known).toBe(true);
    expect(result.elapsedMs).toBe(Date.UTC(2026, 1, 20) - Date.UTC(2026, 1, 15));
  });
});

describe("schema", () => {
  it("keeps missing numeric fields null", () => {
    const parsed = parseSnapshot({
      providerId: "elevenlabs",
      accountHash: "abc",
      confidence: "exact",
      status: "ok",
      fetchedAt: NOW,
      windows: [
        {
          id: "monthly",
          label: "Monthly",
          used: 10,
          limit: null,
          remaining: null,
          unit: "characters",
          resetsAt: null,
          durationMs: null,
        },
      ],
    });
    expect(parsed.windows[0]?.limit).toBeNull();
    expect(parsed.windows[0]?.remaining).toBeNull();
  });
});

describe("order and most room", () => {
  const claude = snapshot({
    providerId: "claude",
    windows: [
      window({
        id: "5h",
        label: "5 hour",
        used: 88,
        durationMs: 5 * HOUR,
        resetsAt: NOW + HOUR + 42 * MINUTE,
      }),
    ],
  });
  const chatgpt = snapshot({
    providerId: "chatgpt",
    windows: [
      window({
        id: "5h",
        label: "5 hour",
        used: 50,
        durationMs: 5 * HOUR,
        resetsAt: NOW + 4 * HOUR,
      }),
    ],
  });
  const suno = snapshot({
    providerId: "suno",
    windows: [
      window({
        id: "monthly",
        label: "Monthly",
        used: 62,
        durationMs: 30 * DAY,
        resetsAt: NOW + 18 * DAY,
      }),
    ],
  });
  const grok = snapshot({
    providerId: "grok",
    windows: [
      window({
        id: "weekly",
        label: "Weekly",
        used: 9,
        durationMs: 7 * DAY,
        resetsAt: NOW + 2 * DAY,
      }),
    ],
  });
  const eleven = snapshot({
    providerId: "elevenlabs",
    windows: [
      window({
        id: "monthly",
        label: "Monthly",
        used: 20,
        durationMs: 30 * DAY,
        resetsAt: NOW + 20 * DAY,
      }),
    ],
  });

  it("puts low tools first by soonest run-out, then the rest by least left", () => {
    const ordered = orderTools(
      [
        { snapshot: grok, kind: "chat" },
        { snapshot: suno, kind: "media" },
        { snapshot: chatgpt, kind: "chat" },
        { snapshot: claude, kind: "chat" },
      ],
      NOW,
    );
    expect(ordered.map((tool) => tool.snapshot.providerId)).toEqual([
      "claude",
      "chatgpt",
      "suno",
      "grok",
    ]);
  });

  it("suggests a chat or coding tool with the most room, never a voice tool", () => {
    const current: RankedTool = { snapshot: claude, kind: "chat" };
    const suggestion = mostRoom(
      current,
      [
        { snapshot: grok, kind: "chat" },
        { snapshot: eleven, kind: "media" },
        { snapshot: chatgpt, kind: "chat" },
      ],
      NOW,
    );
    expect(suggestion?.snapshot.providerId).toBe("grok");
  });

  it("skips estimated, stale and low tools", () => {
    const estimated = snapshot({
      providerId: "gemini",
      confidence: "estimated",
      windows: grok.windows,
    });
    const stale = snapshot({
      providerId: "perplexity",
      fetchedAt: NOW - 25 * HOUR,
      windows: grok.windows,
    });
    expect(
      mostRoom(
        { snapshot: claude, kind: "chat" },
        [
          { snapshot: estimated, kind: "chat" },
          { snapshot: stale, kind: "chat" },
          { snapshot: chatgpt, kind: "chat" },
        ],
        NOW,
      ),
    ).toBeNull();
  });
});

describe("value for money", () => {
  it("shows nothing until 14 days of history exist", () => {
    const points: HistoryPoint[] = [{ at: NOW - 5 * DAY, usedPct: 10 }];
    const result = valueForPlan(points, NOW);
    expect(result.ready).toBe(false);
    expect(result.daysLeft).toBe(9);
    expect(result.averagePeakPct).toBeNull();
  });

  it("averages weekly peaks and labels barely used or often near the limit", () => {
    const barely: HistoryPoint[] = [];
    const heavy: HistoryPoint[] = [];
    for (let day = 0; day < 40; day += 1) {
      barely.push({ at: NOW - day * DAY, usedPct: 10 });
      heavy.push({ at: NOW - day * DAY, usedPct: 92 });
    }
    expect(valueForPlan(barely, NOW)).toMatchObject({
      ready: true,
      label: "Barely used",
    });
    expect(valueForPlan(heavy, NOW)).toMatchObject({
      ready: true,
      label: "Often near the limit",
    });
  });
});

describe("alerts", () => {
  const settings: AlertSettings = {
    firstWarning: 80,
    lastWarning: 95,
    pace: true,
    reset: true,
  };

  it("fires first, last and pace once per window", () => {
    const snap = snapshot({
      providerId: "claude",
      windows: [
        window({
          id: "5h",
          label: "5 hour",
          used: 96,
          durationMs: 5 * HOUR,
          resetsAt: NOW + HOUR,
        }),
      ],
    });
    const first = alertsForSnapshot(snap, NOW, settings, new Set());
    expect(first.map((alert) => alert.kind).sort()).toEqual(["first", "last", "pace"]);
    const again = alertsForSnapshot(snap, NOW, settings, new Set(first.map((alert) => alert.key)));
    expect(again).toEqual([]);
  });

  it("stays muted until reset", () => {
    const snap = snapshot({
      providerId: "claude",
      windows: [
        window({
          id: "5h",
          label: "5 hour",
          used: 96,
          durationMs: 5 * HOUR,
          resetsAt: NOW + HOUR,
        }),
      ],
    });
    expect(
      alertsForSnapshot(snap, NOW, settings, new Set(), {
        untilReset: true,
        windowId: "5h",
        resetsAt: NOW + HOUR,
      }),
    ).toEqual([]);
  });
});

describe("tool low", () => {
  it("is low if any window is low", () => {
    const snap = snapshot({
      providerId: "claude",
      windows: [
        window({
          id: "weekly",
          label: "Weekly",
          used: 20,
          durationMs: 7 * DAY,
          resetsAt: NOW + 5 * DAY,
        }),
        window({
          id: "5h",
          label: "5 hour",
          used: 88,
          durationMs: 5 * HOUR,
          resetsAt: NOW + HOUR + 42 * MINUTE,
        }),
      ],
    });
    expect(isToolLow(snap, NOW)).toBe(true);
  });
});
