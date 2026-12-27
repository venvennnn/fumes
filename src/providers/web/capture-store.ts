import { browser } from "wxt/browser";
import type { CaptureRow } from "./validate";

const CAPTURE_STORAGE = "captureSession";

export interface CaptureSession {
  providerId: string;
  startedAt: number;
  until: number;
  rows: CaptureRow[];
}

export async function readCaptureSession(): Promise<CaptureSession | null> {
  const stored = await browser.storage.local.get(CAPTURE_STORAGE);
  const value = stored[CAPTURE_STORAGE];
  if (!value || typeof value !== "object") {
    return null;
  }
  return value as CaptureSession;
}

export async function writeCaptureSession(session: CaptureSession | null): Promise<void> {
  if (session === null) {
    await browser.storage.local.remove(CAPTURE_STORAGE);
    return;
  }
  await browser.storage.local.set({ [CAPTURE_STORAGE]: session });
}

export async function addCaptureRow(row: CaptureRow): Promise<void> {
  const session = await readCaptureSession();
  if (!session || Date.now() > session.until) {
    return;
  }
  const exists = session.rows.some((item) => item.path === row.path && item.status === row.status);
  const rows = exists
    ? session.rows.map((item) => (item.path === row.path && item.status === row.status ? row : item))
    : [...session.rows, row].slice(-40);
  await writeCaptureSession({ ...session, rows });
}
