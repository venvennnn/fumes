import { z } from "zod";
import type { ProviderSnapshot } from "../../engine/schema";
import type { ParseContext } from "../types";
import { emptySnapshot, monthWindowBounds, okSnapshot, readNumericString } from "./parse";

export const anthropicCostSchema = z
  .object({
    data: z.array(
      z
        .object({
          cost: z
            .object({
              amount: z.union([z.string(), z.number()]).nullable().optional(),
              currency: z.string().nullable().optional(),
            })
            .passthrough()
            .optional(),
        })
        .passthrough(),
    ),
    has_more: z.boolean().optional(),
    next_page: z.string().nullable().optional(),
  })
  .passthrough();

export function parseAnthropicCosts(pages: unknown[], context: ParseContext): ProviderSnapshot {
  let cents = 0;
  let sawAmount = false;

  for (const page of pages) {
    const parsed = anthropicCostSchema.safeParse(page);
    if (!parsed.success) {
      return emptySnapshot("anthropic", context, "unreadable");
    }
    for (const row of parsed.data.data) {
      const amount = readNumericString(row.cost?.amount ?? null);
      const currency = row.cost?.currency ?? null;
      if (amount === null) {
        continue;
      }
      if (currency && currency.toUpperCase() !== "USD") {
        return emptySnapshot("anthropic", context, "unreadable");
      }
      cents += amount;
      sawAmount = true;
    }
  }

  if (!sawAmount) {
    return emptySnapshot("anthropic", context, "unreadable");
  }

  const spend = cents / 100;
  const bounds = monthWindowBounds(context.fetchedAt);
  const budget = context.monthlyBudget;
  return okSnapshot("anthropic", context, [
    {
      id: "monthly",
      label: budget === null ? "Spend" : "Your budget",
      used: spend,
      limit: budget,
      remaining: budget === null ? null : budget - spend,
      unit: "currency",
      currency: "USD",
      resetsAt: bounds.resetsAt,
      durationMs: bounds.durationMs,
      calendarMonth: true,
    },
  ]);
}
