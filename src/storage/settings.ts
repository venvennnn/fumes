import { browser } from "wxt/browser";

const SETTINGS_STORAGE = "settings";

export interface Settings {
  enabledProviders: string[];
  monthlyBudgets: Record<string, number>;
  firstWarning: number;
  lastWarning: number;
}

export const defaultSettings: Settings = {
  enabledProviders: [],
  monthlyBudgets: {},
  firstWarning: 80,
  lastWarning: 95,
};

export async function readSettings(): Promise<Settings> {
  const stored = await browser.storage.local.get(SETTINGS_STORAGE);
  const value = stored[SETTINGS_STORAGE];
  if (!value || typeof value !== "object") {
    return { ...defaultSettings, monthlyBudgets: {} };
  }
  const raw = value as Partial<Settings>;
  return {
    enabledProviders: Array.isArray(raw.enabledProviders)
      ? raw.enabledProviders.filter((id): id is string => typeof id === "string")
      : [],
    monthlyBudgets:
      raw.monthlyBudgets && typeof raw.monthlyBudgets === "object" ? raw.monthlyBudgets : {},
    firstWarning: typeof raw.firstWarning === "number" ? raw.firstWarning : 80,
    lastWarning: typeof raw.lastWarning === "number" ? raw.lastWarning : 95,
  };
}

export async function writeSettings(settings: Settings): Promise<void> {
  await browser.storage.local.set({ [SETTINGS_STORAGE]: settings });
}

export async function enableProvider(providerId: string): Promise<Settings> {
  const settings = await readSettings();
  if (!settings.enabledProviders.includes(providerId)) {
    settings.enabledProviders = [...settings.enabledProviders, providerId];
    await writeSettings(settings);
  }
  return settings;
}

export async function disableProvider(providerId: string): Promise<Settings> {
  const settings = await readSettings();
  settings.enabledProviders = settings.enabledProviders.filter((id) => id !== providerId);
  await writeSettings(settings);
  return settings;
}

export async function setMonthlyBudget(providerId: string, budget: number | null): Promise<void> {
  const settings = await readSettings();
  if (budget === null) {
    delete settings.monthlyBudgets[providerId];
  } else {
    settings.monthlyBudgets[providerId] = budget;
  }
  await writeSettings(settings);
}
