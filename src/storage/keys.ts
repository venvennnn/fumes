import { browser } from "wxt/browser";
import { STORAGE_SCHEMA_VERSION } from "../engine/schema";

const KEYS_STORAGE = "apiKeys";
const SALT_STORAGE = "installSalt";
const VERSION_STORAGE = "schemaVersion";

export type StoredKeys = Record<string, string>;

function bytesToHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function getInstallSalt(): Promise<string> {
  const stored = await browser.storage.local.get(SALT_STORAGE);
  const existing = stored[SALT_STORAGE];
  if (typeof existing === "string" && existing.length > 0) {
    return existing;
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const salt = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  await browser.storage.local.set({ [SALT_STORAGE]: salt });
  return salt;
}

export async function hashAccountId(providerId: string, accountId: string): Promise<string> {
  const salt = await getInstallSalt();
  const payload = new TextEncoder().encode(`${salt}:${providerId}:${accountId}`);
  const digest = await crypto.subtle.digest("SHA-256", payload);
  return bytesToHex(digest);
}

export async function readKeys(): Promise<StoredKeys> {
  const stored = await browser.storage.local.get(KEYS_STORAGE);
  const value = stored[KEYS_STORAGE];
  if (!value || typeof value !== "object") {
    return {};
  }
  const keys: StoredKeys = {};
  for (const [providerId, key] of Object.entries(value as Record<string, unknown>)) {
    if (typeof key === "string" && key.length > 0) {
      keys[providerId] = key;
    }
  }
  return keys;
}

export async function saveKey(providerId: string, key: string): Promise<void> {
  const keys = await readKeys();
  keys[providerId] = key;
  await browser.storage.local.set({ [KEYS_STORAGE]: keys });
}

export async function deleteKey(providerId: string): Promise<void> {
  const keys = await readKeys();
  delete keys[providerId];
  await browser.storage.local.set({ [KEYS_STORAGE]: keys });
}

export async function ensureSchemaVersion(): Promise<void> {
  const stored = await browser.storage.local.get(VERSION_STORAGE);
  if (stored[VERSION_STORAGE] === STORAGE_SCHEMA_VERSION) {
    return;
  }
  await browser.storage.local.set({ [VERSION_STORAGE]: STORAGE_SCHEMA_VERSION });
}

export function redactSecrets(value: string, keys: StoredKeys): string {
  let output = value;
  for (const key of Object.values(keys)) {
    if (key.length > 0) {
      output = output.split(key).join("[redacted]");
    }
  }
  return output;
}
