import { browser } from "wxt/browser";
import { STORAGE_SCHEMA_VERSION } from "../engine/schema";

const VERSION_STORAGE = "schemaVersion";
const KEYS_STORAGE = "apiKeys";
const SNAPSHOTS_STORAGE = "snapshots";
const SETTINGS_STORAGE = "settings";

const API_PROVIDER_IDS = new Set(["elevenlabs", "openrouter", "deepseek", "openai", "anthropic"]);

export async function ensureSchemaVersion(): Promise<void> {
  const stored = await browser.storage.local.get([VERSION_STORAGE, KEYS_STORAGE, SNAPSHOTS_STORAGE, SETTINGS_STORAGE]);
  await browser.storage.local.remove(KEYS_STORAGE);

  const version = stored[VERSION_STORAGE];
  if (version === STORAGE_SCHEMA_VERSION) {
    return;
  }

  const snapshots = stored[SNAPSHOTS_STORAGE];
  if (snapshots && typeof snapshots === "object") {
    const next: Record<string, unknown> = {};
    for (const [key, snapshot] of Object.entries(snapshots as Record<string, unknown>)) {
      const providerId = key.split(":")[0];
      if (providerId && API_PROVIDER_IDS.has(providerId)) {
        continue;
      }
      next[key] = snapshot;
    }
    await browser.storage.local.set({ [SNAPSHOTS_STORAGE]: next });
  }

  const settings = stored[SETTINGS_STORAGE];
  if (settings && typeof settings === "object") {
    const raw = settings as { enabledProviders?: unknown };
    const enabled = Array.isArray(raw.enabledProviders)
      ? raw.enabledProviders.filter((id): id is string => typeof id === "string" && !API_PROVIDER_IDS.has(id))
      : [];
    await browser.storage.local.set({
      [SETTINGS_STORAGE]: {
        ...raw,
        enabledProviders: enabled,
        monthlyBudgets: {},
      },
    });
  }

  await browser.storage.local.set({ [VERSION_STORAGE]: STORAGE_SCHEMA_VERSION });
}
