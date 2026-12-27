const ID_SEGMENT =
  /^(?:[0-9]+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{16,}|[A-Za-z0-9_-]{20,})$/i;

export type RedactedValue =
  | null
  | boolean
  | number
  | "<string>"
  | RedactedValue[]
  | { [key: string]: RedactedValue };

export function redactPath(pathname: string): string {
  return pathname
    .split("/")
    .map((segment) => (segment.length > 0 && ID_SEGMENT.test(segment) ? "{id}" : segment))
    .join("/");
}

export function redactValue(value: unknown, depth = 0): RedactedValue {
  if (depth > 8) {
    return null;
  }
  if (value === null) {
    return null;
  }
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    return "<string>";
  }
  if (Array.isArray(value)) {
    return value.slice(0, 40).map((item) => redactValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const output: { [key: string]: RedactedValue } = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>).slice(0, 80)) {
      output[key] = redactValue(nested, depth + 1);
    }
    return output;
  }
  return null;
}

export function keepTickedNumbers(
  value: RedactedValue,
  ticked: ReadonlySet<string>,
  path = "",
): RedactedValue {
  if (typeof value === "number") {
    return ticked.has(path) ? value : null;
  }
  if (Array.isArray(value)) {
    return value.map((item, index) => keepTickedNumbers(item, ticked, `${path}[${index}]`));
  }
  if (value && typeof value === "object") {
    const output: { [key: string]: RedactedValue } = {};
    for (const [key, nested] of Object.entries(value)) {
      const next = path ? `${path}.${key}` : key;
      output[key] = keepTickedNumbers(nested, ticked, next);
    }
    return output;
  }
  return value;
}

export function collectNumberPaths(value: RedactedValue, path = "", into: string[] = []): string[] {
  if (typeof value === "number") {
    into.push(path);
    return into;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectNumberPaths(item, `${path}[${index}]`, into));
    return into;
  }
  if (value && typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      collectNumberPaths(nested, path ? `${path}.${key}` : key, into);
    }
  }
  return into;
}

const CHAT_PATH = /\/(chat|chats|message|messages|conversation|conversations|completion|completions|prompt|prompts)(\/|$)/i;

export function isChatPath(pathname: string): boolean {
  return CHAT_PATH.test(pathname);
}

export function isJsonContentType(contentType: string | null): boolean {
  if (!contentType) {
    return false;
  }
  const value = contentType.toLowerCase();
  return value.includes("application/json") || value.includes("+json");
}
