import { browser } from "wxt/browser";
import { STORAGE_SCHEMA_VERSION } from "../engine/schema";

const VERSION_STORAGE = "schemaVersion";

export async function ensureSchemaVersion(): Promise<void> {
  const stored = await browser.storage.local.get(VERSION_STORAGE);
  if (stored[VERSION_STORAGE] === STORAGE_SCHEMA_VERSION) {
    return;
  }
  await browser.storage.local.set({ [VERSION_STORAGE]: STORAGE_SCHEMA_VERSION });
}
