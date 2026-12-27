import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { headline } from "../../src/engine/pace";
import type { ProviderSnapshot } from "../../src/engine/schema";
import { productionProviders } from "../../src/providers/registry";

const providers = productionProviders();

export default function App() {
  const [snapshots, setSnapshots] = useState<ProviderSnapshot[]>([]);
  const [selected, setSelected] = useState(providers[0]?.id ?? "elevenlabs");
  const [key, setKey] = useState("");
  const [budget, setBudget] = useState("");
  const [status, setStatus] = useState("Nothing tracked yet");
  const [now] = useState(() => Date.now());
  const provider = providers.find((item) => item.id === selected) ?? providers[0];

  useEffect(() => {
    void browser.runtime.sendMessage({ type: "list" }).then((response: { snapshots?: ProviderSnapshot[] }) => {
      if (response.snapshots) {
        setSnapshots(response.snapshots);
      }
    });
  }, []);

  function requestAndSave() {
    if (!provider) {
      return;
    }
    const origins = provider.hosts;
    const permission = browser.permissions.request({ origins });
    void permission.then(async (granted) => {
      if (!granted) {
        setStatus("Site access was not granted.");
        return;
      }
      const monthlyBudget = budget.trim() === "" ? undefined : Number(budget);
      const response = (await browser.runtime.sendMessage({
        type: "save-and-refresh",
        providerId: provider.id,
        key,
        monthlyBudget: Number.isFinite(monthlyBudget) ? monthlyBudget : undefined,
      })) as { snapshot?: ProviderSnapshot };
      setKey("");
      if (response.snapshot) {
        setSnapshots((current) => {
          const next = current.filter((item) => item.providerId !== response.snapshot?.providerId);
          return response.snapshot ? [...next, response.snapshot] : next;
        });
        setStatus(statusText(response.snapshot));
      }
    });
  }

  const current = snapshots.find((item) => item.providerId === selected) ?? snapshots[0];
  const figure = current ? headline(current, now) : null;

  return (
    <div className="box-border min-h-[600px] w-[400px] px-3 pb-3">
      <header className="flex h-14 items-center px-2">
        <h1 className="m-0 text-[17px] leading-[22px] font-semibold tracking-[-0.01em]">Fumes</h1>
      </header>

      {current && figure ? (
        <section className="mb-3 rounded-[24px] bg-[var(--card)] px-5 py-[18px]">
          <div className="font-semibold">
            {providers.find((item) => item.id === current.providerId)?.name ?? current.providerId}{" "}
            <span className="font-normal text-[var(--dim)]">{current.tierName ?? ""}</span>
          </div>
          <div className="mt-2 text-[34px] leading-10 font-bold tracking-[-0.03em]">{figure.figure}</div>
          <p className="mt-1 mb-0 text-[var(--dim)]">{figure.caption || statusText(current)}</p>
          <p className="mt-2 mb-0 text-[13px] text-[var(--dim)]">
            Exact reading, {new Date(current.fetchedAt).toLocaleString()}
          </p>
        </section>
      ) : (
        <section className="mb-3 rounded-[24px] bg-[var(--card)] px-5 py-[18px]">
          <h2 className="m-0 text-[20px] leading-[25px] font-semibold tracking-[-0.015em]">Nothing tracked yet</h2>
          <p className="mt-2 mb-0 text-[var(--dim)]">Add a key for an official API to read what is left.</p>
        </section>
      )}

      <section className="rounded-[24px] bg-[var(--card)] px-5 py-[18px]">
        <label className="block font-medium" htmlFor="provider">
          Tool
        </label>
        <select
          id="provider"
          className="mt-2 h-10 w-full rounded-[20px] bg-[var(--ground)] px-3"
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
        >
          {providers.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>

        {provider?.powerfulKey ? (
          <p className="mt-3 mb-0 text-[13px] text-[var(--low-text)]">
            This key is powerful. It is stored unencrypted on this device and is sent only to {provider.name}.
          </p>
        ) : null}

        <label className="mt-3 block font-medium" htmlFor="api-key">
          API key
        </label>
        <input
          id="api-key"
          type="password"
          autoComplete="off"
          value={key}
          onChange={(event) => setKey(event.target.value)}
          placeholder={provider?.keyHint ?? "Paste key"}
          className="mt-2 h-10 w-full rounded-[20px] bg-[var(--ground)] px-3"
        />

        {provider?.id === "openai" || provider?.id === "anthropic" ? (
          <>
            <label className="mt-3 block font-medium" htmlFor="budget">
              Optional monthly budget
            </label>
            <input
              id="budget"
              inputMode="decimal"
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
              placeholder="Your budget"
              className="mt-2 h-10 w-full rounded-[20px] bg-[var(--ground)] px-3"
            />
          </>
        ) : null}

        <button
          type="button"
          onClick={requestAndSave}
          className="mt-4 h-10 w-full rounded-[20px] bg-[var(--action)] font-semibold text-white"
        >
          Save and refresh
        </button>
        <p className="mt-3 mb-0 text-[13px] text-[var(--dim)]">{status}</p>
      </section>
    </div>
  );
}

function statusText(snapshot: ProviderSnapshot): string {
  if (snapshot.status === "ok") {
    const window = snapshot.windows[0];
    if (!window) {
      return "No reading yet";
    }
    if (window.unit === "characters" && window.used !== null && window.limit !== null) {
      return `${window.used.toLocaleString()} of ${window.limit.toLocaleString()} characters`;
    }
    return "Exact reading";
  }
  if (snapshot.status === "key_rejected") {
    return "The key was rejected.";
  }
  if (snapshot.status === "rate_limited") {
    return "The provider asked to wait before another reading.";
  }
  if (snapshot.status === "offline") {
    return "The provider could not be reached.";
  }
  if (snapshot.status === "unreadable") {
    return "The reading could not be read.";
  }
  return "No reading yet";
}
