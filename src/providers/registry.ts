import type { ProviderConfig } from "./types";

export const API_HOSTS = [
  "https://api.elevenlabs.io/*",
  "https://openrouter.ai/*",
  "https://api.deepseek.com/*",
  "https://api.openai.com/*",
  "https://api.anthropic.com/*",
] as const;

export const providers: ProviderConfig[] = [
  {
    id: "elevenlabs",
    name: "ElevenLabs",
    kind: "media",
    source: "api",
    verification: "verified",
    hosts: ["https://api.elevenlabs.io/*"],
    needsKey: true,
    powerfulKey: false,
    keyHint: "xi-api-key from ElevenLabs",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    kind: "api",
    source: "api",
    verification: "verified",
    hosts: ["https://openrouter.ai/*"],
    needsKey: true,
    powerfulKey: true,
    keyHint: "Management key, or a normal key",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    kind: "api",
    source: "api",
    verification: "verified",
    hosts: ["https://api.deepseek.com/*"],
    needsKey: true,
    powerfulKey: false,
    keyHint: "DeepSeek API key",
  },
  {
    id: "openai",
    name: "OpenAI API",
    kind: "api",
    source: "api",
    verification: "verified",
    hosts: ["https://api.openai.com/*"],
    needsKey: true,
    powerfulKey: true,
    keyHint: "Admin key",
  },
  {
    id: "anthropic",
    name: "Anthropic API",
    kind: "api",
    source: "api",
    verification: "verified",
    hosts: ["https://api.anthropic.com/*"],
    needsKey: true,
    powerfulKey: true,
    keyHint: "Admin API key",
  },
];

export function productionProviders(): ProviderConfig[] {
  return providers.filter((provider) => provider.verification === "verified");
}

export function providerById(id: string): ProviderConfig | undefined {
  return providers.find((provider) => provider.id === id);
}
