export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface HttpSuccess {
  ok: true;
  status: number;
  body: unknown;
}

export interface HttpFailure {
  ok: false;
  status: SnapshotHttpStatus;
  retryAfterMs: number | null;
}

export type SnapshotHttpStatus =
  | "key_rejected"
  | "rate_limited"
  | "offline"
  | "unreadable";

export type HttpResult = HttpSuccess | HttpFailure;

const MAX_ATTEMPTS = 3;

export function retryAfterMs(header: string | null, now: number): number | null {
  if (!header) {
    return null;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }
  const date = Date.parse(header);
  if (Number.isFinite(date)) {
    return Math.max(0, date - now);
  }
  return null;
}

function backoffMs(attempt: number): number {
  return 500 * 2 ** attempt;
}

function statusFromHttp(status: number): SnapshotHttpStatus {
  if (status === 401 || status === 403) {
    return "key_rejected";
  }
  if (status === 429) {
    return "rate_limited";
  }
  return "unreadable";
}

export async function requestJson(
  url: string,
  headers: Record<string, string>,
  fetchImpl: FetchLike = fetch,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now: () => number = () => Date.now(),
): Promise<HttpResult> {
  let lastFailure: HttpFailure = { ok: false, status: "offline", retryAfterMs: null };

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    let response: Response;
    try {
      response = await fetchImpl(url, { method: "GET", headers });
    } catch {
      lastFailure = { ok: false, status: "offline", retryAfterMs: null };
      if (attempt < MAX_ATTEMPTS - 1) {
        await sleep(backoffMs(attempt));
        continue;
      }
      return lastFailure;
    }

    if (response.ok) {
      try {
        return { ok: true, status: response.status, body: await response.json() };
      } catch {
        return { ok: false, status: "unreadable", retryAfterMs: null };
      }
    }

    const wait = retryAfterMs(response.headers.get("Retry-After"), now());
    lastFailure = {
      ok: false,
      status: statusFromHttp(response.status),
      retryAfterMs: wait,
    };

    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt === MAX_ATTEMPTS - 1) {
      return lastFailure;
    }
    await sleep(wait ?? backoffMs(attempt));
  }

  return lastFailure;
}
