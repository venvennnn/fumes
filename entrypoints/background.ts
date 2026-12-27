import { browser, defineBackground } from "#imports";

export default defineBackground(() => {
  void browser.storage.local.setAccessLevel({
    accessLevel: "TRUSTED_CONTEXTS",
  });
});
