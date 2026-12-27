import { defineUnlistedScript } from "wxt/utils/define-unlisted-script";
import { createTapState, installTap } from "../src/providers/web/tap";

export default defineUnlistedScript(() => {
  try {
    installTap(createTapState());
  } catch {
    // Leave the page working.
  }
});
