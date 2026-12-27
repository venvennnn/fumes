import { browser, defineBackground } from "#imports";
import { refreshApiProvider, refreshEnabledApiProviders } from "../src/providers/api/refresh";
import { captureProviders, providerById } from "../src/providers/registry";
import { addCaptureRow, readCaptureSession, writeCaptureSession } from "../src/providers/web/capture-store";
import { captureRowSchema } from "../src/providers/web/validate";
import {
  reconcileScripts,
  registerProviderScripts,
  unregisterProviderScripts,
} from "../src/providers/web/scripts";
import { deleteKey, listKeyedProviders, saveKey } from "../src/storage/keys";
import { ensureSchemaVersion } from "../src/storage/migrate";
import { disableProvider, enableProvider, readSettings, setMonthlyBudget } from "../src/storage/settings";
import { listSnapshots } from "../src/storage/snapshots";

const CAPTURE_MS = 60_000;
const REFRESH_ALARM = "refresh-api";

export default defineBackground(() => {
  void browser.storage.local.setAccessLevel({
    accessLevel: "TRUSTED_CONTEXTS",
  });
  void ensureSchemaVersion().then(() => reconcileScripts());
  void browser.alarms.create(REFRESH_ALARM, { periodInMinutes: 30 });

  browser.runtime.onInstalled.addListener(() => {
    void ensureSchemaVersion().then(() => reconcileScripts());
    void browser.alarms.create(REFRESH_ALARM, { periodInMinutes: 30 });
    void refreshEnabledApiProviders();
  });

  browser.runtime.onStartup.addListener(() => {
    void reconcileScripts();
    void refreshEnabledApiProviders();
  });

  browser.permissions.onRemoved.addListener(() => {
    void reconcileScripts();
  });

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === REFRESH_ALARM) {
      void refreshEnabledApiProviders();
    }
  });

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    void handleMessage(message, sender).then(sendResponse);
    return true;
  });
});

async function handleMessage(
  message: unknown,
  sender: { tab?: { id?: number; url?: string } },
): Promise<unknown> {
  if (!message || typeof message !== "object") {
    return { ok: false };
  }
  const payload = message as {
    type?: unknown;
    providerId?: unknown;
    tabId?: unknown;
    row?: unknown;
    key?: unknown;
    monthlyBudget?: unknown;
  };

  if (payload.type === "list") {
    return {
      ok: true,
      snapshots: await listSnapshots(),
      settings: await readSettings(),
      capture: await readCaptureSession(),
      keyedProviders: await listKeyedProviders(),
    };
  }

  if (payload.type === "enable-provider" && typeof payload.providerId === "string") {
    const provider = providerById(payload.providerId);
    if (!provider) {
      return { ok: false };
    }
    const granted = await browser.permissions.contains({ origins: provider.hosts });
    if (!granted) {
      return { ok: false, reason: "permission" };
    }
    await enableProvider(provider.id);
    if (provider.source === "web") {
      await registerProviderScripts(provider.id);
    }
    return { ok: true };
  }

  if (payload.type === "disable-provider" && typeof payload.providerId === "string") {
    await disableProvider(payload.providerId);
    await unregisterProviderScripts(payload.providerId);
    if (providerById(payload.providerId)?.source === "api") {
      await deleteKey(payload.providerId);
    }
    return { ok: true };
  }

  if (payload.type === "save-and-refresh" && typeof payload.providerId === "string") {
    const provider = providerById(payload.providerId);
    if (!provider || provider.source !== "api") {
      return { ok: false };
    }
    const granted = await browser.permissions.contains({ origins: provider.hosts });
    if (!granted) {
      return { ok: false, reason: "permission" };
    }
    if (typeof payload.key === "string" && payload.key.length > 0) {
      await saveKey(provider.id, payload.key);
    }
    if (typeof payload.monthlyBudget === "number" && Number.isFinite(payload.monthlyBudget)) {
      await setMonthlyBudget(provider.id, payload.monthlyBudget);
    }
    await enableProvider(provider.id);
    const snapshot = await refreshApiProvider(provider.id);
    return { ok: true, snapshot };
  }

  if (payload.type === "refresh" && typeof payload.providerId === "string") {
    const provider = providerById(payload.providerId);
    if (!provider) {
      return { ok: false };
    }
    if (provider.source === "api") {
      const snapshot = await refreshApiProvider(provider.id);
      return { ok: true, snapshot };
    }
    await browser.tabs.create({ url: provider.siteUrl });
    return { ok: true };
  }

  if (payload.type === "open-provider" && typeof payload.providerId === "string") {
    const provider = providerById(payload.providerId);
    if (!provider) {
      return { ok: false };
    }
    await browser.tabs.create({ url: provider.siteUrl });
    return { ok: true };
  }

  if (payload.type === "list-tabs" && typeof payload.providerId === "string") {
    const provider = providerById(payload.providerId);
    if (!provider) {
      return { ok: false, tabs: [] };
    }
    const tabs = await browser.tabs.query({ url: provider.hosts });
    return {
      ok: true,
      tabs: tabs
        .filter((tab) => typeof tab.id === "number")
        .map((tab) => ({ id: tab.id, url: tab.url ?? "" })),
    };
  }

  if (payload.type === "capture-start" && typeof payload.providerId === "string" && typeof payload.tabId === "number") {
    const until = Date.now() + CAPTURE_MS;
    await writeCaptureSession({
      providerId: payload.providerId,
      startedAt: Date.now(),
      until,
      rows: [],
    });
    await browser.tabs.sendMessage(payload.tabId, { type: "capture-start", until });
    return { ok: true, until };
  }

  if (payload.type === "capture-stop") {
    const session = await readCaptureSession();
    if (session) {
      const provider = providerById(session.providerId);
      if (provider) {
        const tabs = await browser.tabs.query({ url: provider.hosts });
        for (const tab of tabs) {
          if (typeof tab.id === "number") {
            void browser.tabs.sendMessage(tab.id, { type: "capture-stop" }).catch(() => undefined);
          }
        }
      }
    }
    return { ok: true, capture: session };
  }

  if (payload.type === "capture-row") {
    const parsed = captureRowSchema.safeParse(payload.row);
    if (!parsed.success) {
      return { ok: false };
    }
    const senderUrl = sender.tab?.url;
    if (senderUrl) {
      const allowed = captureProviders().some((provider) =>
        provider.hosts.some((pattern) => senderUrl.startsWith(pattern.replace("/*", "/"))),
      );
      if (!allowed) {
        return { ok: false };
      }
    }
    await addCaptureRow(parsed.data);
    return { ok: true };
  }

  if (payload.type === "page-reading") {
    return { ok: true };
  }

  return { ok: false };
}
