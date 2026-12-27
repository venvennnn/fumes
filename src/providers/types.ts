import type { ProviderSnapshot } from "../engine/schema";

export type ProviderKind = "chat" | "coding" | "media" | "api";
export type ProviderSource = "api" | "web";
export type Verification = "verified" | "unverified";

export interface ProviderConfig {
  id: string;
  name: string;
  kind: ProviderKind;
  source: ProviderSource;
  verification: Verification;
  hosts: string[];
  siteUrl: string;
  needsKey: boolean;
  powerfulKey: boolean;
  keyHint: string;
}

export interface ParseContext {
  accountHash: string;
  fetchedAt: number;
  monthlyBudget: number | null;
}

export interface ApiAdapter {
  id: string;
  parse: (body: unknown, context: ParseContext) => ProviderSnapshot;
}
