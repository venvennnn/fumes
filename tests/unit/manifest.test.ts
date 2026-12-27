import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("built manifest", () => {
  it("has empty host_permissions and optional signed-in and API hosts", () => {
    const manifestPath = resolve(".output/chrome-mv3/manifest.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      host_permissions?: string[];
      optional_host_permissions?: string[];
      permissions?: string[];
      content_scripts?: unknown;
    };

    expect(manifest.host_permissions ?? []).toEqual([]);
    expect(manifest.permissions).toEqual(
      expect.arrayContaining(["storage", "alarms", "notifications", "scripting", "sidePanel"]),
    );
    expect(manifest.optional_host_permissions).toEqual([
      "https://claude.ai/*",
      "https://grok.com/*",
      "https://www.grok.com/*",
      "https://cursor.com/*",
      "https://www.cursor.com/*",
      "https://gemini.google.com/*",
      "https://elevenlabs.io/*",
      "https://www.elevenlabs.io/*",
      "https://api.elevenlabs.io/*",
      "https://openrouter.ai/*",
      "https://api.deepseek.com/*",
      "https://api.openai.com/*",
      "https://api.anthropic.com/*",
    ]);
    expect(manifest.content_scripts).toBeUndefined();
  });

  it("keeps sample data out of the production build and includes both readers", () => {
    const root = resolve(".output/chrome-mv3");
    const files = readdirSync(root, { recursive: true }).filter((name) => String(name).endsWith(".js") || String(name).endsWith(".html") || String(name).endsWith(".json"));
    const blob = files.map((name) => readFileSync(resolve(root, String(name)), "utf8")).join("\n");
    expect(blob).not.toContain("Sample data");
    expect(blob).toContain("page-tap.js");
    expect(blob).toContain("bridge.js");
    expect(blob).toContain("api.elevenlabs.io");
    expect(blob).toContain("refresh-api");
  });
});
