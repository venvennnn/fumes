import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("built manifest", () => {
  it("has empty host_permissions and only optional API hosts", () => {
    const manifestPath = resolve(".output/chrome-mv3/manifest.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      host_permissions?: string[];
      optional_host_permissions?: string[];
      permissions?: string[];
    };

    expect(manifest.host_permissions ?? []).toEqual([]);
    expect(manifest.permissions).toEqual(
      expect.arrayContaining(["storage", "alarms", "notifications", "scripting", "sidePanel"]),
    );
    expect(manifest.optional_host_permissions).toEqual([
      "https://api.elevenlabs.io/*",
      "https://openrouter.ai/*",
      "https://api.deepseek.com/*",
      "https://api.openai.com/*",
      "https://api.anthropic.com/*",
    ]);
  });
});
