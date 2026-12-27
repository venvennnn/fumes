import { z } from "zod";
import type { RedactedValue } from "./redact";

export const MAX_CAPTURE_BYTES = 32_768;
export const MAX_READING_BYTES = 8_192;
export const MAX_MESSAGES_PER_SECOND = 20;

const redactedValueSchema: z.ZodType<RedactedValue> = z.lazy(() =>
  z.union([
    z.null(),
    z.boolean(),
    z.number().finite(),
    z.literal("<string>"),
    z.array(redactedValueSchema).max(40),
    z.record(z.string().max(80), redactedValueSchema),
  ]),
);

export const captureRowSchema = z.object({
  source: z.literal("fumes-tap"),
  type: z.literal("capture-row"),
  path: z.string().min(1).max(300),
  status: z.number().int().min(0).max(599),
  shape: redactedValueSchema,
});

export const readingMessageSchema = z.object({
  source: z.literal("fumes-tap"),
  type: z.literal("reading"),
  providerId: z.string().min(1).max(40),
  used: z.number().finite().nullable(),
  limit: z.number().finite().nullable(),
  remaining: z.number().finite().nullable(),
  resetsAt: z.number().finite().nullable(),
  planName: z.string().max(80).nullable(),
});

export type CaptureRow = z.infer<typeof captureRowSchema>;
export type ReadingMessage = z.infer<typeof readingMessageSchema>;

export function messageSize(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

export function isImpossibleReading(reading: ReadingMessage): boolean {
  const numbers = [reading.used, reading.limit, reading.remaining];
  if (numbers.some((value) => value !== null && value < 0)) {
    return true;
  }
  if (reading.used !== null && reading.used > 1_000_000_000) {
    return true;
  }
  if (reading.limit !== null && reading.limit > 1_000_000_000) {
    return true;
  }
  if (reading.resetsAt !== null) {
    const year = new Date(reading.resetsAt).getUTCFullYear();
    if (year < 2020 || year > 2100) {
      return true;
    }
  }
  return false;
}

export function createRateLimiter(limit = MAX_MESSAGES_PER_SECOND): () => boolean {
  const stamps: number[] = [];
  return () => {
    const now = Date.now();
    while (stamps.length > 0 && now - (stamps[0] ?? 0) > 1000) {
      stamps.shift();
    }
    if (stamps.length >= limit) {
      return false;
    }
    stamps.push(now);
    return true;
  };
}
