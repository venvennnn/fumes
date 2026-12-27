import { browser } from "wxt/browser";
import { captureProviders, providerById } from "../registry";
import { disableProvider, readSettings } from "../../storage/settings";

function scriptIds(providerId: string): { tap: string; bridge: string } {
  return {
    tap: `fumes-tap-${providerId}`,
    bridge: `fumes-bridge-${providerId}`,
  };
}

export async function registerProviderScripts(providerId: string): Promise<void> {
  const provider = providerById(providerId);
  if (!provider) {
    return;
  }
  const ids = scriptIds(providerId);
  const existing = await browser.scripting.getRegisteredContentScripts({
    ids: [ids.tap, ids.bridge],
  });
  if (existing.length > 0) {
    await browser.scripting.unregisterContentScripts({ ids: existing.map((script) => script.id) });
  }
  await browser.scripting.registerContentScripts([
    {
      id: ids.tap,
      matches: provider.hosts,
      js: ["page-tap.js"],
      runAt: "document_start",
      world: "MAIN",
      persistAcrossSessions: true,
    },
    {
      id: ids.bridge,
      matches: provider.hosts,
      js: ["bridge.js"],
      runAt: "document_start",
      persistAcrossSessions: true,
    },
  ]);
}

export async function unregisterProviderScripts(providerId: string): Promise<void> {
  const ids = scriptIds(providerId);
  const existing = await browser.scripting.getRegisteredContentScripts({
    ids: [ids.tap, ids.bridge],
  });
  if (existing.length === 0) {
    return;
  }
  await browser.scripting.unregisterContentScripts({ ids: existing.map((script) => script.id) });
}

export async function reconcileScripts(): Promise<void> {
  const settings = await readSettings();
  for (const provider of captureProviders()) {
    const granted = await browser.permissions.contains({ origins: provider.hosts });
    const enabled = settings.enabledProviders.includes(provider.id);
    if (granted && enabled) {
      await registerProviderScripts(provider.id);
    } else {
      await unregisterProviderScripts(provider.id);
      if (enabled && !granted) {
        await disableProvider(provider.id);
      }
    }
  }
}
