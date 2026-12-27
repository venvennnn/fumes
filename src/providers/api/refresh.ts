import type { ProviderSnapshot } from "../../engine/schema";
import { hashAccountId, readKeys } from "../../storage/keys";
import { readSettings } from "../../storage/settings";
import { saveSnapshot } from "../../storage/snapshots";
import { requestJson, type FetchLike } from "../http";
import { parseAnthropicCosts } from "./anthropic";
import { parseDeepSeek } from "./deepseek";
import { parseElevenLabs } from "./elevenlabs";
import { parseOpenAiCosts } from "./openai";
import {
  isManagementKey,
  openRouterAccountSeed,
  parseOpenRouterCredits,
  parseOpenRouterKey,
} from "./openrouter";
import { emptySnapshot, monthWindowBounds } from "./parse";
import type { ParseContext } from "../types";

async function accountHash(providerId: string, seed: string): Promise<string> {
  return hashAccountId(providerId, seed);
}

function failed(
  providerId: string,
  context: ParseContext,
  status: ProviderSnapshot["status"],
): ProviderSnapshot {
  return emptySnapshot(providerId, context, status);
}

async function refreshElevenLabs(
  key: string,
  now: number,
  fetchImpl: FetchLike,
): Promise<ProviderSnapshot> {
  const context: ParseContext = {
    accountHash: await accountHash("elevenlabs", "default"),
    fetchedAt: now,
    monthlyBudget: null,
  };
  const result = await requestJson(
    "https://api.elevenlabs.io/v1/user/subscription",
    { "xi-api-key": key },
    fetchImpl,
  );
  if (!result.ok) {
    return failed("elevenlabs", context, result.status);
  }
  return parseElevenLabs(result.body, context);
}

async function refreshOpenRouter(
  key: string,
  now: number,
  fetchImpl: FetchLike,
): Promise<ProviderSnapshot> {
  const headers = { Authorization: `Bearer ${key}` };
  const keyResult = await requestJson("https://openrouter.ai/api/v1/key", headers, fetchImpl);
  const seed = keyResult.ok ? (openRouterAccountSeed(keyResult.body) ?? "default") : "default";
  const context: ParseContext = {
    accountHash: await accountHash("openrouter", seed),
    fetchedAt: now,
    monthlyBudget: null,
  };
  if (!keyResult.ok) {
    return failed("openrouter", context, keyResult.status);
  }

  const management = isManagementKey(keyResult.body);
  if (management === true) {
    const credits = await requestJson("https://openrouter.ai/api/v1/credits", headers, fetchImpl);
    if (!credits.ok) {
      return failed("openrouter", context, credits.status);
    }
    return parseOpenRouterCredits(credits.body, context);
  }

  if (management === false) {
    return parseOpenRouterKey(keyResult.body, context);
  }

  const credits = await requestJson("https://openrouter.ai/api/v1/credits", headers, fetchImpl);
  if (credits.ok) {
    return parseOpenRouterCredits(credits.body, context);
  }
  if (credits.status === "key_rejected") {
    return parseOpenRouterKey(keyResult.body, context);
  }
  return failed("openrouter", context, credits.status);
}

async function refreshDeepSeek(
  key: string,
  now: number,
  fetchImpl: FetchLike,
): Promise<ProviderSnapshot> {
  const context: ParseContext = {
    accountHash: await accountHash("deepseek", "default"),
    fetchedAt: now,
    monthlyBudget: null,
  };
  const result = await requestJson(
    "https://api.deepseek.com/user/balance",
    { Authorization: `Bearer ${key}` },
    fetchImpl,
  );
  if (!result.ok) {
    return failed("deepseek", context, result.status);
  }
  return parseDeepSeek(result.body, context);
}

async function collectPages(
  firstUrl: string,
  headers: Record<string, string>,
  nextUrl: (page: unknown) => string | null,
  fetchImpl: FetchLike,
): Promise<{ ok: true; pages: unknown[] } | { ok: false; status: ProviderSnapshot["status"] }> {
  const pages: unknown[] = [];
  let url: string | null = firstUrl;
  for (let i = 0; i < 20 && url; i += 1) {
    const result = await requestJson(url, headers, fetchImpl);
    if (!result.ok) {
      return { ok: false, status: result.status };
    }
    pages.push(result.body);
    url = nextUrl(result.body);
  }
  return { ok: true, pages };
}

function nextOpenAiPage(page: unknown, startTime: number): string | null {
  if (!page || typeof page !== "object") {
    return null;
  }
  const record = page as { has_more?: unknown; next_page?: unknown };
  if (record.has_more !== true || typeof record.next_page !== "string") {
    return null;
  }
  return `https://api.openai.com/v1/organization/costs?start_time=${startTime}&page=${encodeURIComponent(record.next_page)}`;
}

function nextAnthropicPage(page: unknown, startingAt: string, endingAt: string): string | null {
  if (!page || typeof page !== "object") {
    return null;
  }
  const record = page as { has_more?: unknown; next_page?: unknown };
  if (record.has_more !== true || typeof record.next_page !== "string") {
    return null;
  }
  const params = new URLSearchParams({
    starting_at: startingAt,
    ending_at: endingAt,
    page: record.next_page,
  });
  return `https://api.anthropic.com/v1/organizations/analytics/cost?${params.toString()}`;
}

async function refreshOpenAi(
  key: string,
  now: number,
  budget: number | null,
  fetchImpl: FetchLike,
): Promise<ProviderSnapshot> {
  const context: ParseContext = {
    accountHash: await accountHash("openai", "default"),
    fetchedAt: now,
    monthlyBudget: budget,
  };
  const startTime = Math.floor(monthWindowBounds(now).startMs / 1000);
  const pages = await collectPages(
    `https://api.openai.com/v1/organization/costs?start_time=${startTime}`,
    { Authorization: `Bearer ${key}` },
    (page) => nextOpenAiPage(page, startTime),
    fetchImpl,
  );
  if (!pages.ok) {
    return failed("openai", context, pages.status);
  }
  return parseOpenAiCosts(pages.pages, context);
}

async function refreshAnthropic(
  key: string,
  now: number,
  budget: number | null,
  fetchImpl: FetchLike,
): Promise<ProviderSnapshot> {
  const context: ParseContext = {
    accountHash: await accountHash("anthropic", "default"),
    fetchedAt: now,
    monthlyBudget: budget,
  };
  const bounds = monthWindowBounds(now);
  const startingAt = new Date(bounds.startMs).toISOString().replace(".000Z", "Z");
  const endingAt = new Date(now).toISOString().replace(/\.\d{3}Z$/, "Z");
  const params = new URLSearchParams({ starting_at: startingAt, ending_at: endingAt });
  const pages = await collectPages(
    `https://api.anthropic.com/v1/organizations/analytics/cost?${params.toString()}`,
    {
      "x-api-key": key,
      "anthropic-version": "2026-10-21",
      "anthropic-beta": "analytics-usage-cost-2026-08-24",
    },
    (page) => nextAnthropicPage(page, startingAt, endingAt),
    fetchImpl,
  );
  if (!pages.ok) {
    return failed("anthropic", context, pages.status);
  }
  return parseAnthropicCosts(pages.pages, context);
}

export async function refreshApiProvider(
  providerId: string,
  now = Date.now(),
  fetchImpl: FetchLike = fetch,
): Promise<ProviderSnapshot | null> {
  const keys = await readKeys();
  const key = keys[providerId];
  if (!key) {
    return null;
  }
  const settings = await readSettings();
  const budget = settings.monthlyBudgets[providerId] ?? null;

  let snapshot: ProviderSnapshot;
  if (providerId === "elevenlabs-api" || providerId === "elevenlabs") {
    snapshot = await refreshElevenLabs(key, now, fetchImpl);
    snapshot = { ...snapshot, providerId: "elevenlabs-api" };
  } else if (providerId === "openrouter") {
    snapshot = await refreshOpenRouter(key, now, fetchImpl);
  } else if (providerId === "deepseek") {
    snapshot = await refreshDeepSeek(key, now, fetchImpl);
  } else if (providerId === "openai") {
    snapshot = await refreshOpenAi(key, now, budget, fetchImpl);
  } else if (providerId === "anthropic") {
    snapshot = await refreshAnthropic(key, now, budget, fetchImpl);
  } else {
    return null;
  }

  await saveSnapshot(snapshot);
  return snapshot;
}

export async function refreshEnabledApiProviders(
  now = Date.now(),
  fetchImpl: FetchLike = fetch,
): Promise<void> {
  const settings = await readSettings();
  const keys = await readKeys();
  for (const providerId of settings.enabledProviders) {
    if (keys[providerId]) {
      await refreshApiProvider(providerId, now, fetchImpl);
    }
  }
}
