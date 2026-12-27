import { z } from "zod";
import type { ProviderSnapshot } from "../../engine/schema";
import type { ParseContext } from "../types";
import { emptySnapshot, okSnapshot, readNumber } from "./parse";

export const openRouterCreditsSchema = z
  .object({
    data: z
      .object({
        total_credits: z.number().finite().nullable().optional(),
        total_usage: z.number().finite().nullable().optional(),
      })
      .passthrough(),
  })
  .passthrough();

export const openRouterKeySchema = z
  .object({
    data: z
      .object({
        limit: z.number().finite().nullable().optional(),
        limit_remaining: z.number().finite().nullable().optional(),
        usage: z.number().finite().nullable().optional(),
        is_management_key: z.boolean().optional(),
        creator_user_id: z.string().nullable().optional(),
        organization_id: z.string().nullable().optional(),
        workspace_id: z.string().nullable().optional(),
      })
      .passthrough(),
  })
  .passthrough();

export function parseOpenRouterCredits(body: unknown, context: ParseContext): ProviderSnapshot {
  const parsed = openRouterCreditsSchema.safeParse(body);
  if (!parsed.success) {
    return emptySnapshot("openrouter", context, "unreadable");
  }
  const totalCredits = parsed.data.data.total_credits ?? null;
  const totalUsage = parsed.data.data.total_usage ?? null;
  if (totalCredits === null || totalUsage === null) {
    return emptySnapshot("openrouter", context, "unreadable");
  }
  const remaining = totalCredits - totalUsage;
  return okSnapshot("openrouter", context, [
    {
      id: "credits",
      label: "Credits",
      used: totalUsage,
      limit: totalCredits,
      remaining,
      unit: "currency",
      currency: "USD",
      resetsAt: null,
      durationMs: null,
    },
  ]);
}

export function parseOpenRouterKey(body: unknown, context: ParseContext): ProviderSnapshot {
  const parsed = openRouterKeySchema.safeParse(body);
  if (!parsed.success) {
    return emptySnapshot("openrouter", context, "unreadable");
  }
  const limit = parsed.data.data.limit ?? null;
  const remaining = parsed.data.data.limit_remaining ?? null;
  const usage = parsed.data.data.usage ?? null;
  if (limit === null && remaining === null && usage === null) {
    return emptySnapshot("openrouter", context, "unreadable");
  }

  const used =
    limit !== null && remaining !== null ? limit - remaining : usage;

  return okSnapshot("openrouter", context, [
    {
      id: "credits",
      label: "Key limit",
      used,
      limit,
      remaining,
      unit: "currency",
      currency: "USD",
      resetsAt: null,
      durationMs: null,
    },
  ]);
}

export function openRouterAccountSeed(body: unknown): string | null {
  const parsed = openRouterKeySchema.safeParse(body);
  if (!parsed.success) {
    return null;
  }
  return (
    parsed.data.data.organization_id ??
    parsed.data.data.workspace_id ??
    parsed.data.data.creator_user_id ??
    null
  );
}

export function isManagementKey(body: unknown): boolean | null {
  const record = body && typeof body === "object" ? (body as { data?: { is_management_key?: unknown } }) : null;
  if (!record?.data || typeof record.data.is_management_key !== "boolean") {
    return null;
  }
  return record.data.is_management_key;
}

export function readOpenRouterNumber(value: unknown): number | null {
  return readNumber(value);
}
