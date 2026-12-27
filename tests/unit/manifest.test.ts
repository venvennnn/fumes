import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("built manifest", () => {
  it("has empty host_permissions", () => {
    const manifestPath = resolve(".output/chrome-mv3/manifest.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      host_permissions?: string[];
      permissions?: string[];
    };

    expect(manifest.host_permissions ?? []).toEqual([]);
    expect(manifest.permissions).toEqual(
      expect.arrayContaining(["storage", "alarms", "notifications", "scripting", "sidePanel"]),
    );
  });
});
