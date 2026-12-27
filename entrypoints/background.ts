import { browser, defineBackground } from "#imports";
import { refreshApiProvider, refreshEnabledApiProviders } from "../src/providers/api/refresh";
import { ensureSchemaVersion, saveKey } from "../src/storage/keys";
import { enableProvider, setMonthlyBudget } from "../src/storage/settings";
import { listSnapshots } from "../src/storage/snapshots";

const REFRESH_ALARM = "refresh-api";

export default defineBackground(() => {
  void browser.storage.local.setAccessLevel({
    accessLevel: "TRUSTED_CONTEXTS",
  });
  void ensureSchemaVersion();
  void browser.alarms.create(REFRESH_ALARM, { periodInMinutes: 30 });

  browser.runtime.onInstalled.addListener(() => {
    void browser.alarms.create(REFRESH_ALARM, { periodInMinutes: 30 });
    void refreshEnabledApiProviders();
  });

  browser.runtime.onStartup.addListener(() => {
    void refreshEnabledApiProviders();
  });

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === REFRESH_ALARM) {
      void refreshEnabledApiProviders();
    }
  });

  browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    void handleMessage(message).then(sendResponse);
    return true;
  });
});

async function handleMessage(message: unknown): Promise<unknown> {
  if (!message || typeof message !== "object") {
    return { ok: false };
  }
  const payload = message as {
    type?: unknown;
    providerId?: unknown;
    key?: unknown;
    monthlyBudget?: unknown;
  };

  if (payload.type === "list") {
    return { ok: true, snapshots: await listSnapshots() };
  }

  if (payload.type === "save-and-refresh" && typeof payload.providerId === "string") {
    if (typeof payload.key === "string" && payload.key.length > 0) {
      await saveKey(payload.providerId, payload.key);
    }
    if (typeof payload.monthlyBudget === "number" && Number.isFinite(payload.monthlyBudget)) {
      await setMonthlyBudget(payload.providerId, payload.monthlyBudget);
    }
    await enableProvider(payload.providerId);
    const snapshot = await refreshApiProvider(payload.providerId);
    return { ok: true, snapshot };
  }

  if (payload.type === "refresh" && typeof payload.providerId === "string") {
    const snapshot = await refreshApiProvider(payload.providerId);
    return { ok: true, snapshot };
  }

  return { ok: false };
}
