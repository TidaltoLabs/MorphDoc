import type { Preview } from "@storybook/react-vite";
import "../src/styles.css";
import {
  HostPlatformProvider,
  type HostPlatform,
  type UiEffectsMode,
  type UiTheme
} from "../src";

const preview: Preview = {
  globalTypes: {
    theme: {
      name: "主题外观",
      description: "切换浅色（宣纸素笺）与深色（端砚松烟）设计令牌",
      defaultValue: "light",
      toolbar: {
        icon: "contrast",
        items: [
          { value: "light", title: "宣纸 · 浅色", icon: "sun" },
          { value: "dark", title: "端砚 · 深色", icon: "moon" }
        ],
        dynamicTitle: true
      }
    },
    platform: {
      name: "宿主平台",
      description: "切换 Web 与桌面端融合标题栏及快捷键规范",
      defaultValue: "macos",
      toolbar: {
        icon: "browser",
        items: [
          { value: "web", title: "Web 浏览器端" },
          { value: "macos", title: "Desktop · macOS" },
          { value: "windows", title: "Desktop · Windows" }
        ],
        dynamicTitle: true
      }
    },
    effects: {
      name: "动效材质",
      description: "切换水滴液态玻璃动效与极简省电模式（低端 GPU 降级）",
      defaultValue: "liquid",
      toolbar: {
        icon: "lightning",
        items: [
          { value: "liquid", title: "水滴液态玻璃（默认）" },
          { value: "reduced", title: "极简省电（关闭模糊与动画）" }
        ],
        dynamicTitle: true
      }
    }
  },
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i
      }
    },
    layout: "padded"
  },
  decorators: [
    (Story, context) => {
      const theme = (context.globals.theme as UiTheme | undefined) ?? "light";
      const platform =
        (context.globals.platform as HostPlatform | undefined) ?? "macos";
      const effects =
        (context.globals.effects as UiEffectsMode | undefined) ?? "liquid";
      const isFullscreen = context.parameters.layout === "fullscreen";

      return (
        <HostPlatformProvider platform={platform}>
          <div
            className="md-ui-root"
            data-md-theme={theme}
            data-md-platform={platform}
            data-md-effects={effects}
            style={{
              minHeight: isFullscreen ? "100vh" : "auto",
              padding: isFullscreen ? 0 : "24px",
              background: "var(--md-ui-bg-canvas)",
              color: "var(--md-ui-fg-primary)"
            }}
          >
            <Story />
          </div>
        </HostPlatformProvider>
      );
    }
  ]
};

export default preview;
