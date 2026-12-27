import { z } from "zod";
import type { ProviderSnapshot, QuotaWindow } from "../../engine/schema";
import type { ParseContext } from "../types";
import { emptySnapshot, okSnapshot, readNumericString } from "./parse";

export const deepSeekBalanceSchema = z
  .object({
    is_available: z.boolean().optional(),
    balance_infos: z
      .array(
        z
          .object({
            currency: z.string().optional(),
            total_balance: z.union([z.string(), z.number()]).nullable().optional(),
            granted_balance: z.union([z.string(), z.number()]).nullable().optional(),
            topped_up_balance: z.union([z.string(), z.number()]).nullable().optional(),
          })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough();

export function parseDeepSeek(body: unknown, context: ParseContext): ProviderSnapshot {
  const parsed = deepSeekBalanceSchema.safeParse(body);
  if (!parsed.success) {
    return emptySnapshot("deepseek", context, "unreadable");
  }
  const infos = parsed.data.balance_infos;
  if (!infos) {
    return emptySnapshot("deepseek", context, "unreadable");
  }

  const windows: QuotaWindow[] = [];
  for (const info of infos) {
    const currency = info.currency;
    if (currency !== "CNY" && currency !== "USD") {
      continue;
    }
    const remaining = readNumericString(info.total_balance ?? null);
    windows.push({
      id: `balance-${currency.toLowerCase()}`,
      label: currency,
      used: null,
      limit: null,
      remaining,
      unit: "currency",
      currency,
      resetsAt: null,
      durationMs: null,
    });
  }

  if (windows.length === 0) {
    return emptySnapshot("deepseek", context, "unreadable");
  }
  return okSnapshot("deepseek", context, windows);
}
