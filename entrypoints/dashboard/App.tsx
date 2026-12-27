import { useEffect, useMemo, useState } from "react";
import { browser } from "wxt/browser";
import { captureProviders, productionApiProviders, providerById } from "../../src/providers/registry";
import {
  collectNumberPaths,
  keepTickedNumbers,
  type RedactedValue,
} from "../../src/providers/web/redact";
import type { CaptureRow } from "../../src/providers/web/validate";

const signedIn = captureProviders();
const apiChoices = productionApiProviders();
const captureChoices = captureProviders();

interface CaptureSession {
  providerId: string;
  until: number;
  rows: CaptureRow[];
}

export default function App() {
  const [page, setPage] = useState<"providers" | "settings">(
    location.hash === "#settings" ? "settings" : "providers",
  );

  useEffect(() => {
    const onHash = () => setPage(location.hash === "#settings" ? "settings" : "providers");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  return (
    <div className="min-h-screen bg-[var(--ground)] text-[var(--ink)]">
      <header className="mx-auto flex max-w-[1040px] flex-wrap items-center justify-between gap-3 px-6 py-5">
        <strong className="min-w-[160px] text-[17px] leading-[22px] font-semibold tracking-[-0.01em]">Fumes</strong>
        <nav className="flex rounded-[20px] bg-[var(--segment)] p-[3px]">
          <a
            href="#providers"
            aria-current={page === "providers" ? "page" : undefined}
            className={`rounded-[17px] px-[18px] py-[7px] text-[14px] font-medium text-[var(--ink)] no-underline ${page === "providers" ? "bg-[var(--card)]" : ""}`}
          >
            Providers
          </a>
          <a
            href="#settings"
            aria-current={page === "settings" ? "page" : undefined}
            className={`rounded-[17px] px-[18px] py-[7px] text-[14px] font-medium text-[var(--ink)] no-underline ${page === "settings" ? "bg-[var(--card)]" : ""}`}
          >
            Settings
          </a>
        </nav>
        <div className="min-w-[160px]" />
      </header>
      {page === "providers" ? <ProvidersPage /> : <SettingsPage />}
    </div>
  );
}

function ProvidersPage() {
  const [enabled, setEnabled] = useState<string[]>([]);
  const [keyed, setKeyed] = useState<string[]>([]);
  const [selectedApi, setSelectedApi] = useState(apiChoices[0]?.id ?? "elevenlabs-api");
  const [key, setKey] = useState("");
  const [budget, setBudget] = useState("");
  const [status, setStatus] = useState("");
  const apiProvider = apiChoices.find((item) => item.id === selectedApi) ?? apiChoices[0];

  useEffect(() => {
    void browser.runtime
      .sendMessage({ type: "list" })
      .then((response: { settings?: { enabledProviders?: string[] }; keyedProviders?: string[] }) => {
        setEnabled(response.settings?.enabledProviders ?? []);
        setKeyed(response.keyedProviders ?? []);
      });
  }, []);

  function toggle(providerId: string, on: boolean) {
    const provider = providerById(providerId);
    if (!provider) {
      return;
    }
    if (!on) {
      void browser.runtime.sendMessage({ type: "disable-provider", providerId }).then(() => {
        setEnabled((current) => current.filter((id) => id !== providerId));
      });
      return;
    }
    const permission = browser.permissions.request({ origins: provider.hosts });
    void permission.then(async (granted) => {
      if (!granted) {
        return;
      }
      await browser.runtime.sendMessage({ type: "enable-provider", providerId });
      setEnabled((current) => (current.includes(providerId) ? current : [...current, providerId]));
    });
  }

  return (
    <main className="mx-auto max-w-[1040px] px-6 pt-9 pb-16">
      <h1 className="m-0 text-[34px] leading-[41px] font-bold tracking-[-0.025em]">Choose your tools</h1>
      <p className="mt-1.5 mb-8 text-[var(--dim)]">
        Sign in to your tools as usual. Fumes reads only your usage numbers, and they stay in this browser.
      </p>
      <h2 className="mb-2 px-5 text-[13px] leading-[18px] font-semibold text-[var(--dim)]">Signed in</h2>
      <div className="rounded-[24px] bg-[var(--card)] py-1">
        {signedIn.map((provider) => {
          const on = enabled.includes(provider.id);
          return (
            <button
              key={provider.id}
              type="button"
              role="switch"
              aria-checked={on}
              onClick={() => toggle(provider.id, !on)}
              className="flex h-[52px] w-full items-center justify-between border-0 bg-transparent px-5 text-left text-[15px] font-medium"
            >
              {provider.name}
              <span
                aria-hidden="true"
                className="flex h-7 w-12 rounded-[14px] p-[3px]"
                style={{
                  background: on ? "var(--action)" : "#B4B9C2",
                  justifyContent: on ? "flex-end" : "flex-start",
                }}
              >
                <span className="h-[22px] w-[22px] rounded-[11px] bg-white" />
              </span>
            </button>
          );
        })}
      </div>

      <h2 className="mt-8 mb-2 px-5 text-[13px] leading-[18px] font-semibold text-[var(--dim)]">Read-only keys</h2>
      <div className="rounded-[24px] bg-[var(--card)] px-5 py-4">
        <label className="block font-medium" htmlFor="api-provider">
          Tool
        </label>
        <select
          id="api-provider"
          className="mt-2 h-10 w-full rounded-[20px] bg-[var(--ground)] px-3"
          value={selectedApi}
          onChange={(event) => setSelectedApi(event.target.value)}
        >
          {apiChoices.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
              {keyed.includes(item.id) ? " · key saved" : ""}
            </option>
          ))}
        </select>
        {apiProvider?.powerfulKey ? (
          <p className="mt-3 mb-0 text-[13px] text-[var(--low-text)]">
            This key is powerful. It is stored unencrypted on this device and is sent only to {apiProvider.name}.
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
          placeholder={apiProvider?.keyHint ?? "Paste key"}
          className="mt-2 h-10 w-full rounded-[20px] bg-[var(--ground)] px-3"
        />
        {apiProvider?.id === "openai" || apiProvider?.id === "anthropic" ? (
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
          onClick={() => {
            if (!apiProvider) {
              return;
            }
            const permission = browser.permissions.request({ origins: apiProvider.hosts });
            void permission.then(async (granted) => {
              if (!granted) {
                setStatus("Site access was not granted.");
                return;
              }
              const monthlyBudget = budget.trim() === "" ? undefined : Number(budget);
              const response = (await browser.runtime.sendMessage({
                type: "save-and-refresh",
                providerId: apiProvider.id,
                key,
                monthlyBudget: Number.isFinite(monthlyBudget) ? monthlyBudget : undefined,
              })) as { ok?: boolean; snapshot?: { status?: string } };
              setKey("");
              if (response.ok) {
                setKeyed((current) => (current.includes(apiProvider.id) ? current : [...current, apiProvider.id]));
                setStatus(response.snapshot?.status === "ok" ? "Reading saved." : "The key was saved. The reading could not be updated.");
              } else {
                setStatus("The key could not be saved.");
              }
            });
          }}
          className="mt-4 h-10 w-full rounded-[20px] bg-[var(--action)] font-semibold text-white"
        >
          Save and refresh
        </button>
        <p className="mt-3 mb-0 text-[13px] text-[var(--dim)]">{status}</p>
      </div>
    </main>
  );
}

function SettingsPage() {
  const [providerId, setProviderId] = useState(captureChoices[0]?.id ?? "claude");
  const [tabs, setTabs] = useState<Array<{ id: number; url: string }>>([]);
  const [tabId, setTabId] = useState<number | null>(null);
  const [capture, setCapture] = useState<CaptureSession | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [ticked, setTicked] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const provider = providerById(providerId);

  const selected = useMemo(
    () => capture?.rows.find((row) => row.path === selectedPath) ?? null,
    [capture, selectedPath],
  );
  const numberPaths = selected ? collectNumberPaths(selected.shape) : [];
  const preview = selected ? keepTickedNumbers(selected.shape, new Set(ticked)) : null;

  async function refreshCapture() {
    const response = (await browser.runtime.sendMessage({ type: "list" })) as { capture?: CaptureSession | null };
    setCapture(response.capture ?? null);
  }

  function allowProvider() {
    if (!provider) {
      return;
    }
    const permission = browser.permissions.request({ origins: provider.hosts });
    void permission.then(async (granted) => {
      if (!granted) {
        setStatus("Site access was not granted.");
        return;
      }
      await browser.runtime.sendMessage({ type: "enable-provider", providerId: provider.id });
      const listed = (await browser.runtime.sendMessage({ type: "list-tabs", providerId: provider.id })) as {
        tabs?: Array<{ id: number; url: string }>;
      };
      setTabs(listed.tabs ?? []);
      setStatus(`${provider.name} is on.`);
    });
  }

  async function startCapture() {
    if (!provider || tabId === null) {
      setStatus("Open the site in a tab first.");
      return;
    }
    await browser.runtime.sendMessage({ type: "capture-start", providerId: provider.id, tabId });
    setStatus("Capture is running for up to 60 seconds.");
    window.setTimeout(() => {
      void refreshCapture();
    }, 1000);
  }

  function saveCapture() {
    if (!provider || !selected || !preview) {
      return;
    }
    const fixture = {
      providerId: provider.id,
      host: new URL(provider.siteUrl).host,
      path: selected.path,
      status: selected.status,
      capturedAt: new Date().toISOString(),
      shape: preview,
      tickedFields: ticked,
    };
    const blob = new Blob([JSON.stringify(fixture, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fumes-capture-${provider.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setStatus("Saved a redacted capture on this device.");
  }

  return (
    <main className="mx-auto max-w-[688px] px-6 pt-9 pb-16">
      <h1 className="mb-6 px-5 text-[34px] leading-[41px] font-bold tracking-[-0.025em]">Settings</h1>
      <section className="mb-7">
        <h2 className="mb-2 px-5 text-[13px] leading-[18px] font-semibold text-[var(--dim)]">
          Capture data from a broken site
        </h2>
        <div className="rounded-[24px] bg-[var(--card)] px-5 py-4">
          <label className="block font-medium" htmlFor="capture-provider">
            Site
          </label>
          <select
            id="capture-provider"
            className="mt-2 h-10 w-full rounded-[20px] bg-[var(--ground)] px-3"
            value={providerId}
            onChange={(event) => {
              setProviderId(event.target.value);
              setTabs([]);
              setTabId(null);
              setSelectedPath(null);
              setTicked([]);
            }}
          >
            {captureChoices.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={allowProvider}
            className="mt-4 h-10 w-full rounded-[20px] bg-[var(--action)] font-semibold text-white"
          >
            Turn on {provider?.name ?? "site"}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!provider) {
                return;
              }
              void browser.runtime.sendMessage({ type: "list-tabs", providerId: provider.id }).then(
                (response: { tabs?: Array<{ id: number; url: string }> }) => {
                  setTabs(response.tabs ?? []);
                },
              );
            }}
            className="mt-3 h-10 w-full rounded-[20px] bg-[var(--row-muted)] font-semibold"
          >
            Find open tabs
          </button>
          {tabs.length > 0 ? (
            <label className="mt-3 block font-medium" htmlFor="capture-tab">
              Open tab
              <select
                id="capture-tab"
                className="mt-2 h-10 w-full rounded-[20px] bg-[var(--ground)] px-3"
                value={tabId ?? ""}
                onChange={(event) => setTabId(Number(event.target.value))}
              >
                <option value="">Choose a tab</option>
                {tabs.map((tab) => (
                  <option key={tab.id} value={tab.id}>
                    {tab.url}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <button
            type="button"
            onClick={() => void startCapture()}
            className="mt-3 h-10 w-full rounded-[20px] bg-[var(--action)] font-semibold text-white"
          >
            Start capture
          </button>
          <button
            type="button"
            onClick={() => void refreshCapture()}
            className="mt-3 h-10 w-full rounded-[20px] bg-[var(--row-muted)] font-semibold"
          >
            Show captured responses
          </button>
          {capture?.rows.length ? (
            <ul className="mt-3 mb-0 list-none p-0">
              {capture.rows.map((row) => (
                <li key={`${row.path}-${row.status}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPath(row.path);
                      setTicked([]);
                    }}
                    className="mt-2 w-full rounded-[16px] bg-[var(--ground)] px-3 py-2 text-left"
                  >
                    {row.path} ({row.status})
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {preview ? (
            <div className="mt-4">
              <p className="mt-0 mb-2 font-medium">Redacted response</p>
              <pre className="overflow-auto rounded-[16px] bg-[var(--ground)] p-3 text-[13px]">
                {JSON.stringify(preview, null, 2)}
              </pre>
              {numberPaths.map((path) => (
                <label key={path} className="mt-2 flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={ticked.includes(path)}
                    onChange={(event) => {
                      setTicked((current) =>
                        event.target.checked ? [...current, path] : current.filter((item) => item !== path),
                      );
                    }}
                  />
                  Keep {path || "value"}
                </label>
              ))}
              <button
                type="button"
                onClick={saveCapture}
                className="mt-4 h-10 w-full rounded-[20px] bg-[var(--action)] font-semibold text-white"
              >
                Save
              </button>
            </div>
          ) : null}
          <p className="mt-3 mb-0 text-[13px] text-[var(--dim)]">{status}</p>
        </div>
        <p className="mt-2 mb-0 px-5 text-[13px] leading-[18px] text-[var(--dim)]">
          Capture redacts all text and IDs. Nothing is saved until you press Save.
        </p>
      </section>
    </main>
  );
}

export type { RedactedValue };
