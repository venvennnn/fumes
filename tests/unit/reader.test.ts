import { describe, expect, it } from "vitest";
import {
  collectNumberPaths,
  isChatPath,
  keepTickedNumbers,
  redactPath,
  redactValue,
} from "../../src/providers/web/redact";
import { isImpossibleReading } from "../../src/providers/web/validate";
import { readingAge } from "../../src/ui/age";
import { noReadingMessage, signedOutMessage } from "../../src/ui/copy";

describe("capture redaction", () => {
  it("replaces every string and ID-like path part", () => {
    const phrase = "unique-chat-phrase-fumes-9f3a";
    const shape = redactValue({
      title: phrase,
      email: "person@example.com",
      used: 12,
      nested: { reply: phrase },
    });
    const encoded = JSON.stringify(shape);
    expect(encoded).not.toContain(phrase);
    expect(encoded).not.toContain("person@example.com");
    expect(shape).toEqual({
      title: "<string>",
      email: "<string>",
      used: 12,
      nested: { reply: "<string>" },
    });
    expect(redactPath("/api/organizations/2c1e9b0a-1111-2222-3333-444444444444/usage")).toBe(
      "/api/organizations/{id}/usage",
    );
  });

  it("keeps numbers only for ticked fields", () => {
    const shape = redactValue({ used: 12, limit: 100, plan: "Max" });
    expect(keepTickedNumbers(shape, new Set(["used"]))).toEqual({
      used: 12,
      limit: null,
      plan: "<string>",
    });
    expect(collectNumberPaths(shape)).toEqual(["used", "limit"]);
  });

  it("skips chat paths", () => {
    expect(isChatPath("/api/messages")).toBe(true);
    expect(isChatPath("/api/usage")).toBe(false);
  });
});

describe("reading checks", () => {
  it("rejects an impossible value", () => {
    expect(
      isImpossibleReading({
        source: "fumes-tap",
        type: "reading",
        providerId: "claude",
        used: -1,
        limit: 100,
        remaining: null,
        resetsAt: null,
        planName: null,
      }),
    ).toBe(true);
  });

  it("formats reading age and empty-state copy", () => {
    const now = Date.UTC(2026, 11, 27, 12, 0, 0);
    expect(readingAge(now - 2 * 60_000, now)).toBe("Read 2 min ago");
    expect(signedOutMessage("Claude")).toBe("Sign in to Claude to update this");
    expect(noReadingMessage("Claude")).toBe("Open Claude to get your first reading");
  });
});
