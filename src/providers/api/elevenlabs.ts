import { z } from "zod";
import type { ProviderSnapshot } from "../../engine/schema";
import type { ParseContext } from "../types";
import { emptySnapshot, okSnapshot } from "./parse";

export const elevenLabsSubscriptionSchema = z
  .object({
    tier: z.string().optional(),
    character_count: z.number().finite().nullable().optional(),
    character_limit: z.number().finite().nullable().optional(),
    next_character_count_reset_unix: z.number().finite().nullable().optional(),
    character_refresh_period: z.string().nullable().optional(),
  })
  .passthrough();

function refreshDurationMs(period: string | null | undefined): {
  durationMs: number | null;
  calendarMonth: boolean;
} {
  if (period === "monthly_period") {
    return { durationMs: null, calendarMonth: true };
  }
  if (period === "3_month_period") {
    return { durationMs: null, calendarMonth: false };
  }
  if (period === "6_month_period") {
    return { durationMs: null, calendarMonth: false };
  }
  if (period === "annual_period") {
    return { durationMs: null, calendarMonth: false };
  }
  return { durationMs: null, calendarMonth: false };
}

export function parseElevenLabs(body: unknown, context: ParseContext): ProviderSnapshot {
  const parsed = elevenLabsSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return emptySnapshot("elevenlabs", context, "unreadable");
  }

  const used = parsed.data.character_count ?? null;
  const limit = parsed.data.character_limit ?? null;
  const resetUnix = parsed.data.next_character_count_reset_unix ?? null;
  const refresh = refreshDurationMs(parsed.data.character_refresh_period);
  const resetsAt = resetUnix === null ? null : resetUnix * 1000;

  if (used === null && limit === null) {
    return emptySnapshot("elevenlabs", context, "unreadable");
  }

  return okSnapshot(
    "elevenlabs",
    context,
    [
      {
        id: "monthly",
        label: "Monthly",
        used,
        limit,
        remaining: used !== null && limit !== null ? limit - used : null,
        unit: "characters",
        resetsAt,
        durationMs: refresh.durationMs,
        ...(refresh.calendarMonth ? { calendarMonth: true } : {}),
      },
    ],
    parsed.data.tier,
  );
}
