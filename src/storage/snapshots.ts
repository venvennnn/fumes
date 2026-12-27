import { browser } from "wxt/browser";
import { parseSnapshot, snapshotKey, type ProviderSnapshot } from "../engine/schema";

const SNAPSHOTS_STORAGE = "snapshots";

export async function readSnapshots(): Promise<Record<string, ProviderSnapshot>> {
  const stored = await browser.storage.local.get(SNAPSHOTS_STORAGE);
  const value = stored[SNAPSHOTS_STORAGE];
  if (!value || typeof value !== "object") {
    return {};
  }
  const snapshots: Record<string, ProviderSnapshot> = {};
  for (const [key, snapshot] of Object.entries(value as Record<string, unknown>)) {
    const parsed = parseSnapshot(snapshot);
    snapshots[key] = parsed;
  }
  return snapshots;
}

export async function saveSnapshot(snapshot: ProviderSnapshot): Promise<void> {
  const snapshots = await readSnapshots();
  snapshots[snapshotKey(snapshot.providerId, snapshot.accountHash)] = snapshot;
  await browser.storage.local.set({ [SNAPSHOTS_STORAGE]: snapshots });
}

export async function listSnapshots(): Promise<ProviderSnapshot[]> {
  return Object.values(await readSnapshots());
}
