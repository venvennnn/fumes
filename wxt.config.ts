import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";
import { API_HOSTS } from "./src/providers/api/registry";
import { CAPTURE_HOSTS } from "./src/providers/registry";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  imports: false,
  manifest: {
    name: "Fumes",
    description: "Know before you run out.",
    permissions: ["storage", "alarms", "notifications", "scripting", "sidePanel"],
    host_permissions: [],
    optional_host_permissions: [...CAPTURE_HOSTS, ...API_HOSTS],
    action: {
      default_title: "Fumes",
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
