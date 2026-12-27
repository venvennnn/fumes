import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { applyPassedReset, headline } from "../../src/engine/pace";
import type { ProviderSnapshot } from "../../src/engine/schema";
import { productionApiProviders, productionProviders, providerById } from "../../src/providers/registry";
import { noReadingMessage, readingCaption, signedOutMessage } from "../../src/ui/copy";

const providers = [...productionProviders(), ...productionApiProviders()];

export default function App() {
  const [snapshots, setSnapshots] = useState<ProviderSnapshot[]>([]);
  const [enabled, setEnabled] = useState<string[]>([]);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    void browser.runtime
      .sendMessage({ type: "list" })
      .then((response: { snapshots?: ProviderSnapshot[]; settings?: { enabledProviders?: string[] } }) => {
        if (response.snapshots) {
          setSnapshots(response.snapshots);
        }
        if (response.settings?.enabledProviders) {
          setEnabled(response.settings.enabledProviders);
        }
      });
  }, []);

  const visible = snapshots
    .filter((snapshot) => providers.some((provider) => provider.id === snapshot.providerId))
    .map((snapshot) => applyPassedReset(snapshot, now));
  const current = visible[0];
  const currentProvider = current ? providerById(current.providerId) : undefined;
  const waiting = providers.find((provider) => enabled.includes(provider.id) && !visible.some((item) => item.providerId === provider.id));
  const figure = current ? headline(current, now) : null;

  function openProvider(providerId: string) {
    void browser.runtime.sendMessage({ type: "open-provider", providerId });
  }

  function openDashboard(hash: string) {
    void browser.tabs.create({ url: browser.runtime.getURL(`/dashboard.html${hash}`) });
  }

  return (
    <div className="box-border min-h-[600px] w-[400px] px-3 pb-3">
      <header className="flex h-14 items-center justify-between px-2">
        <h1 className="m-0 text-[17px] leading-[22px] font-semibold tracking-[-0.01em]">Fumes</h1>
        <button
          type="button"
          aria-label="Settings"
          onClick={() => openDashboard("#settings")}
          className="h-8 rounded-[16px] bg-[var(--card)] px-3 text-[13px] font-medium"
        >
          Settings
        </button>
      </header>

      {current && figure && currentProvider ? (
        <section className="mb-3 rounded-[24px] bg-[var(--card)] px-5 py-[18px]">
          <div className="font-semibold">
            {currentProvider.name}{" "}
            <span className="font-normal text-[var(--dim)]">{current.tierName ?? ""}</span>
          </div>
          <div className="mt-2 text-[34px] leading-10 font-bold tracking-[-0.03em]">
            {figure.kind === "reset" ? "Should have reset" : figure.figure}
          </div>
          <p className="mt-1 mb-0 text-[var(--dim)]">{figure.caption}</p>
          <p className="mt-2 mb-0 text-[13px] text-[var(--dim)]">{readingCaption(current, now)}</p>
          {current.status === "signed_out" ? (
            <p className="mt-2 mb-0">{signedOutMessage(currentProvider.name)}</p>
          ) : null}
          <button
            type="button"
            onClick={() => openProvider(currentProvider.id)}
            className="mt-4 h-10 w-full rounded-[20px] bg-[var(--action)] font-semibold text-white"
          >
            Open
          </button>
        </section>
      ) : waiting ? (
        <section className="mb-3 rounded-[24px] bg-[var(--card)] px-5 py-[18px]">
          <h2 className="m-0 text-[20px] leading-[25px] font-semibold tracking-[-0.015em]">
            {noReadingMessage(waiting.name)}
          </h2>
          <button
            type="button"
            onClick={() => openProvider(waiting.id)}
            className="mt-4 h-10 w-full rounded-[20px] bg-[var(--action)] font-semibold text-white"
          >
            Open
          </button>
        </section>
      ) : (
        <section className="mb-3 rounded-[24px] bg-[var(--card)] px-5 py-[18px]">
          <h2 className="m-0 text-[20px] leading-[25px] font-semibold tracking-[-0.015em]">Nothing tracked yet</h2>
          <p className="mt-2 mb-0 text-[var(--dim)]">
            Sign in to your tools as usual, or add a read-only API key. Fumes reads only your usage numbers, and they stay in this browser.
          </p>
          <button
            type="button"
            onClick={() => openDashboard("#providers")}
            className="mt-4 h-10 w-full rounded-[20px] bg-[var(--action)] font-semibold text-white"
          >
            Choose tools
          </button>
        </section>
      )}
    </div>
  );
}
