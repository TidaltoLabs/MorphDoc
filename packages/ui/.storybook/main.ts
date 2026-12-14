import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { StorybookConfig } from "@storybook/react-vite";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

const config: StorybookConfig = {
  stories: ["../stories/**/*.stories.@(ts|tsx)"],
  framework: {
    name: "@storybook/react-vite",
    options: {}
  },
  core: {
    disableTelemetry: true,
    disableWhatsNewNotifications: true,
    allowedHosts: ["localhost", "127.0.0.1", "192.168.50.146"]
  },
  features: {
    sidebarOnboardingChecklist: false,
    menuOnboardingChecklist: false
  },
  viteFinal(viteConfig) {
    viteConfig.server = viteConfig.server ?? {};
    viteConfig.server.fs = viteConfig.server.fs ?? {};
    viteConfig.server.fs.allow = [
      ...(viteConfig.server.fs.allow ?? []),
      repoRoot
    ];
    return viteConfig;
  }
};

export default config;
