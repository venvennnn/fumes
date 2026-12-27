import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseAnthropicCosts } from "../../src/providers/api/anthropic";
import { parseDeepSeek } from "../../src/providers/api/deepseek";
import { parseElevenLabs } from "../../src/providers/api/elevenlabs";
import { parseOpenAiCosts } from "../../src/providers/api/openai";
import { parseOpenRouterCredits, parseOpenRouterKey } from "../../src/providers/api/openrouter";
import { requestJson, retryAfterMs } from "../../src/providers/http";
import { redactSecrets } from "../../src/storage/keys";

const NOW = Date.UTC(2026, 11, 27, 12, 0, 0);
const context = { accountHash: "hash", fetchedAt: NOW, monthlyBudget: null };

function fixture(name: string): unknown {
  return JSON.parse(readFileSync(resolve("tests/fixtures/docs", name), "utf8")) as unknown;
}

describe("docs fixtures", () => {
  it("parses the ElevenLabs subscription example", () => {
    const snapshot = parseElevenLabs(fixture("elevenlabs-subscription.json"), context);
    expect(snapshot.status).toBe("ok");
    expect(snapshot.tierName).toBe("starter");
    expect(snapshot.windows[0]).toMatchObject({
      used: 1000,
      limit: 10000,
      remaining: 9000,
      unit: "characters",
      resetsAt: 1738356858 * 1000,
      calendarMonth: true,
    });
  });

  it("keeps missing ElevenLabs fields null", () => {
    const snapshot = parseElevenLabs({ tier: "starter" }, context);
    expect(snapshot.status).toBe("unreadable");
    expect(snapshot.windows).toEqual([]);
  });

  it("parses OpenRouter credits as total_credits minus total_usage", () => {
    const snapshot = parseOpenRouterCredits(fixture("openrouter-credits.json"), context);
    expect(snapshot.windows[0]?.remaining).toBe(74.75);
    expect(snapshot.windows[0]?.used).toBe(25.75);
    expect(snapshot.windows[0]?.limit).toBe(100.5);
  });

  it("parses a normal OpenRouter key without inventing an account balance", () => {
    const snapshot = parseOpenRouterKey(fixture("openrouter-key.json"), context);
    expect(snapshot.windows[0]?.remaining).toBe(74.5);
    expect(snapshot.windows[0]?.limit).toBe(100);
  });

  it("parses DeepSeek string balances and does not add currencies", () => {
    const snapshot = parseDeepSeek(
      {
        is_available: true,
        balance_infos: [
          {
            currency: "CNY",
            total_balance: "110.00",
            granted_balance: "10.00",
            topped_up_balance: "100.00",
          },
          {
            currency: "USD",
            total_balance: "4.50",
            granted_balance: "0.00",
            topped_up_balance: "4.50",
          },
        ],
      },
      context,
    );
    expect(snapshot.windows).toHaveLength(2);
    expect(snapshot.windows[0]?.remaining).toBe(110);
    expect(snapshot.windows[1]?.remaining).toBe(4.5);
    expect(snapshot.windows[0]?.currency).toBe("CNY");
    expect(snapshot.windows[1]?.currency).toBe("USD");
  });

  it("parses the DeepSeek docs example", () => {
    const snapshot = parseDeepSeek(fixture("deepseek-balance.json"), context);
    expect(snapshot.windows[0]?.remaining).toBe(110);
  });

  it("parses OpenAI spend and measures against the user's budget", () => {
    const snapshot = parseOpenAiCosts([fixture("openai-costs.json")], {
      ...context,
      monthlyBudget: 20,
    });
    expect(snapshot.windows[0]?.used).toBe(0.054);
    expect(snapshot.windows[0]?.limit).toBe(20);
    expect(snapshot.windows[0]?.label).toBe("Your budget");
  });

  it("parses Anthropic cost amounts from cents", () => {
    const snapshot = parseAnthropicCosts([fixture("anthropic-cost.json")], context);
    expect(snapshot.windows[0]?.used).toBe(412.8);
    expect(snapshot.windows[0]?.limit).toBeNull();
  });
});

describe("http", () => {
  it("reads Retry-After seconds", () => {
    expect(retryAfterMs("2", NOW)).toBe(2000);
  });

  it("maps 401 to key_rejected and does not retry", async () => {
    let calls = 0;
    const result = await requestJson(
      "https://api.elevenlabs.io/v1/user/subscription",
      { "xi-api-key": "secret" },
      async () => {
        calls += 1;
        return new Response("no", { status: 401 });
      },
      async () => undefined,
    );
    expect(result).toEqual({ ok: false, status: "key_rejected", retryAfterMs: null });
    expect(calls).toBe(1);
  });
});

describe("secrets", () => {
  it("redacts keys from error text", () => {
    expect(redactSecrets("bad key abc123", { elevenlabs: "abc123" })).toBe("bad key [redacted]");
  });
});
