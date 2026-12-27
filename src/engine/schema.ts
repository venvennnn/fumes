import { z } from "zod";

export const STORAGE_SCHEMA_VERSION = 1;

export const confidenceSchema = z.enum(["exact", "session", "estimated"]);
export const snapshotStatusSchema = z.enum([
  "ok",
  "stale",
  "signed_out",
  "key_rejected",
  "unreadable",
  "rate_limited",
  "offline",
  "no_reading",
]);
export const quotaUnitSchema = z.enum([
  "percent",
  "characters",
  "credits",
  "requests",
  "hours",
  "currency",
]);

const nullableNumber = z.number().finite().nullable();

export const quotaWindowSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    used: nullableNumber,
    limit: nullableNumber,
    remaining: nullableNumber,
    unit: quotaUnitSchema,
    currency: z.string().length(3).optional(),
    resetsAt: nullableNumber,
    durationMs: nullableNumber,
    calendarMonth: z.boolean().optional(),
  })
  .superRefine((window, ctx) => {
    if (window.unit === "currency" && window.currency === undefined) {
      ctx.addIssue({
        code: "custom",
        message: "currency is required when unit is currency",
        path: ["currency"],
      });
    }
    if (window.unit !== "currency" && window.currency !== undefined) {
      ctx.addIssue({
        code: "custom",
        message: "currency is only allowed when unit is currency",
        path: ["currency"],
      });
    }
  });

export const providerSnapshotSchema = z.object({
  providerId: z.string().min(1),
  accountHash: z.string().min(1),
  accountLabel: z.string().optional(),
  tierName: z.string().optional(),
  confidence: confidenceSchema,
  status: snapshotStatusSchema,
  windows: z.array(quotaWindowSchema),
  fetchedAt: z.number().finite(),
});

export type Confidence = z.infer<typeof confidenceSchema>;
export type SnapshotStatus = z.infer<typeof snapshotStatusSchema>;
export type QuotaUnit = z.infer<typeof quotaUnitSchema>;
export type QuotaWindow = z.infer<typeof quotaWindowSchema>;
export type ProviderSnapshot = z.infer<typeof providerSnapshotSchema>;

export function snapshotKey(providerId: string, accountHash: string): string {
  return `${providerId}:${accountHash}`;
}

export function parseSnapshot(input: unknown): ProviderSnapshot {
  return providerSnapshotSchema.parse(input);
}
