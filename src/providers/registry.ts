import { apiProviderById, apiProviders } from "./api/registry";
import type { ProviderConfig } from "./types";

export const CAPTURE_HOSTS = [
  "https://claude.ai/*",
  "https://grok.com/*",
  "https://www.grok.com/*",
  "https://cursor.com/*",
  "https://www.cursor.com/*",
  "https://gemini.google.com/*",
  "https://elevenlabs.io/*",
  "https://www.elevenlabs.io/*",
] as const;

export const providers: ProviderConfig[] = [
  {
    id: "claude",
    name: "Claude",
    kind: "chat",
    source: "web",
    verification: "unverified",
    hosts: ["https://claude.ai/*"],
    siteUrl: "https://claude.ai/",
    needsKey: false,
    powerfulKey: false,
    keyHint: "",
  },
  {
    id: "grok",
    name: "Grok",
    kind: "chat",
    source: "web",
    verification: "unverified",
    hosts: ["https://grok.com/*", "https://www.grok.com/*"],
    siteUrl: "https://grok.com/",
    needsKey: false,
    powerfulKey: false,
    keyHint: "",
  },
  {
    id: "cursor",
    name: "Cursor",
    kind: "coding",
    source: "web",
    verification: "unverified",
    hosts: ["https://cursor.com/*", "https://www.cursor.com/*"],
    siteUrl: "https://cursor.com/",
    needsKey: false,
    powerfulKey: false,
    keyHint: "",
  },
  {
    id: "gemini",
    name: "Gemini",
    kind: "chat",
    source: "web",
    verification: "unverified",
    hosts: ["https://gemini.google.com/*"],
    siteUrl: "https://gemini.google.com/",
    needsKey: false,
    powerfulKey: false,
    keyHint: "",
  },
  {
    id: "elevenlabs",
    name: "ElevenLabs",
    kind: "media",
    source: "web",
    verification: "unverified",
    hosts: ["https://elevenlabs.io/*", "https://www.elevenlabs.io/*"],
    siteUrl: "https://elevenlabs.io/",
    needsKey: false,
    powerfulKey: false,
    keyHint: "",
  },
];

export function productionProviders(): ProviderConfig[] {
  return providers.filter((provider) => provider.verification === "verified");
}

export function productionApiProviders(): ProviderConfig[] {
  return apiProviders.filter((provider) => provider.verification === "verified");
}

export function captureProviders(): ProviderConfig[] {
  return providers;
}

export function providerById(id: string): ProviderConfig | undefined {
  return providers.find((provider) => provider.id === id) ?? apiProviderById(id);
}

export function providerForHost(hostname: string): ProviderConfig | undefined {
  const host = hostname.toLowerCase();
  return providers.find((provider) =>
    provider.hosts.some((pattern) => {
      const expected = pattern.replace("https://", "").replace("/*", "");
      return host === expected;
    }),
  );
}
