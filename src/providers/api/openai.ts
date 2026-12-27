import { z } from "zod";
import type { ProviderSnapshot } from "../../engine/schema";
import type { ParseContext } from "../types";
import { emptySnapshot, monthWindowBounds, okSnapshot } from "./parse";

const amountSchema = z
  .object({
    value: z.number().finite().nullable().optional(),
    currency: z.string().nullable().optional(),
  })
  .passthrough();

export const openAiCostsSchema = z
  .object({
    data: z.array(
      z
        .object({
          results: z
            .array(
              z
                .object({
                  amount: amountSchema.nullable().optional(),
                })
                .passthrough(),
            )
            .optional(),
        })
        .passthrough(),
    ),
    has_more: z.boolean().optional(),
    next_page: z.string().nullable().optional(),
  })
  .passthrough();

export function parseOpenAiCosts(
  pages: unknown[],
  context: ParseContext,
): ProviderSnapshot {
  let spend = 0;
  let sawAmount = false;
  let currency: string | null = null;

  for (const page of pages) {
    const parsed = openAiCostsSchema.safeParse(page);
    if (!parsed.success) {
      return emptySnapshot("openai", context, "unreadable");
    }
    for (const bucket of parsed.data.data) {
      for (const result of bucket.results ?? []) {
        const value = result.amount?.value ?? null;
        const code = result.amount?.currency ?? null;
        if (value === null) {
          continue;
        }
        if (code && currency && code.toUpperCase() !== currency) {
          return emptySnapshot("openai", context, "unreadable");
        }
        if (code) {
          currency = code.toUpperCase();
        }
        spend += value;
        sawAmount = true;
      }
    }
  }

  if (!sawAmount) {
    return emptySnapshot("openai", context, "unreadable");
  }

  const bounds = monthWindowBounds(context.fetchedAt);
  const budget = context.monthlyBudget;
  return okSnapshot("openai", context, [
    {
      id: "monthly",
      label: budget === null ? "Spend" : "Your budget",
      used: spend,
      limit: budget,
      remaining: budget === null ? null : budget - spend,
      unit: "currency",
      currency: currency ?? "USD",
      resetsAt: bounds.resetsAt,
      durationMs: bounds.durationMs,
      calendarMonth: true,
    },
  ]);
}
