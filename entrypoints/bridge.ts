import { defineUnlistedScript } from "wxt/utils/define-unlisted-script";
import { browser } from "wxt/browser";
import {
  captureRowSchema,
  createRateLimiter,
  isImpossibleReading,
  MAX_CAPTURE_BYTES,
  MAX_READING_BYTES,
  messageSize,
  readingMessageSchema,
} from "../src/providers/web/validate";

export default defineUnlistedScript(() => {
  const allow = createRateLimiter();

  window.addEventListener("message", (event: MessageEvent) => {
    if (event.source !== window || event.origin !== location.origin) {
      return;
    }
    if (!allow()) {
      return;
    }
    const capture = captureRowSchema.safeParse(event.data);
    if (capture.success) {
      if (messageSize(capture.data) > MAX_CAPTURE_BYTES) {
        return;
      }
      void browser.runtime.sendMessage({ type: "capture-row", row: capture.data });
      return;
    }
    const reading = readingMessageSchema.safeParse(event.data);
    if (!reading.success) {
      return;
    }
    if (messageSize(reading.data) > MAX_READING_BYTES || isImpossibleReading(reading.data)) {
      return;
    }
    void browser.runtime.sendMessage({ type: "page-reading", reading: reading.data });
  });

  browser.runtime.onMessage.addListener((message: unknown) => {
    if (!message || typeof message !== "object") {
      return;
    }
    const payload = message as { type?: unknown; until?: unknown };
    if (payload.type === "capture-start" && typeof payload.until === "number") {
      window.postMessage(
        { source: "fumes-bridge", type: "capture-start", until: payload.until },
        location.origin,
      );
    }
    if (payload.type === "capture-stop") {
      window.postMessage({ source: "fumes-bridge", type: "capture-stop" }, location.origin);
    }
  });
});
