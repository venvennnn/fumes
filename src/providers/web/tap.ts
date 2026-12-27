import {
  isChatPath,
  isJsonContentType,
  redactPath,
  redactValue,
  type RedactedValue,
} from "./redact";

const TAP_SOURCE = "fumes-tap";
const MAX_BODY_BYTES = 262_144;

export interface TapState {
  captureUntil: number;
}

export function createTapState(): TapState {
  return { captureUntil: 0 };
}

function sameOriginUrl(raw: string): URL | null {
  try {
    const url = new URL(raw, location.href);
    if (url.origin !== location.origin) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

function post(payload: unknown): void {
  window.postMessage(payload, location.origin);
}

async function inspectResponse(response: Response, requestUrl: string, state: TapState): Promise<void> {
  if (Date.now() > state.captureUntil) {
    return;
  }
  const url = sameOriginUrl(requestUrl);
  if (!url || isChatPath(url.pathname)) {
    return;
  }
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.toLowerCase().includes("text/event-stream")) {
    return;
  }
  if (contentType && !isJsonContentType(contentType) && !contentType.toLowerCase().includes("text/plain")) {
    return;
  }
  const text = await response.text();
  if (text.length === 0 || text.length > MAX_BODY_BYTES) {
    return;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return;
  }
  if (parsed === null || typeof parsed !== "object") {
    return;
  }
  const shape: RedactedValue = redactValue(parsed);
  post({
    source: TAP_SOURCE,
    type: "capture-row",
    path: redactPath(url.pathname),
    status: response.status,
    shape,
  });
}

export function installTap(state: TapState): void {
  const originalFetch = window.fetch.bind(window);
  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const pending = originalFetch(input, init);
    void pending
      .then((response) => {
        const requestUrl =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.href
              : input.url;
        void inspectResponse(response.clone(), requestUrl, state).catch(() => undefined);
      })
      .catch(() => undefined);
    return pending;
  }) as typeof window.fetch;

  const xhrUrl = new WeakMap<XMLHttpRequest, string>();
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (
    this: XMLHttpRequest,
    method: string,
    url: string | URL,
    async?: boolean,
    username?: string | null,
    password?: string | null,
  ) {
    xhrUrl.set(this, String(url));
    return originalOpen.call(this, method, url, async ?? true, username, password);
  };

  XMLHttpRequest.prototype.send = function (this: XMLHttpRequest, body?: Document | XMLHttpRequestBodyInit | null) {
    this.addEventListener("load", () => {
      try {
        if (Date.now() > state.captureUntil) {
          return;
        }
        const requestUrl = xhrUrl.get(this);
        if (!requestUrl) {
          return;
        }
        const url = sameOriginUrl(requestUrl);
        if (!url || isChatPath(url.pathname)) {
          return;
        }
        const contentType = this.getResponseHeader("content-type");
        if (contentType && contentType.toLowerCase().includes("text/event-stream")) {
          return;
        }
        const text = this.responseText;
        if (!text || text.length > MAX_BODY_BYTES) {
          return;
        }
        const parsed = JSON.parse(text) as unknown;
        if (parsed === null || typeof parsed !== "object") {
          return;
        }
        post({
          source: TAP_SOURCE,
          type: "capture-row",
          path: redactPath(url.pathname),
          status: this.status,
          shape: redactValue(parsed),
        });
      } catch {
        // Leave the page working.
      }
    });
    return originalSend.call(this, body);
  };

  window.addEventListener("message", (event: MessageEvent) => {
    if (event.source !== window || event.origin !== location.origin) {
      return;
    }
    const data = event.data as { source?: unknown; type?: unknown; until?: unknown };
    if (!data || data.source !== "fumes-bridge") {
      return;
    }
    if (data.type === "capture-start" && typeof data.until === "number") {
      state.captureUntil = data.until;
    }
    if (data.type === "capture-stop") {
      state.captureUntil = 0;
    }
  });
}
