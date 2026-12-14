import { describe, expect, it, vi } from "vitest";
import {
  getIntegratedTitlebarWindowOptions,
  resolveDesktopPlatform,
  toggleWindowMaximize
} from "../src/window-chrome.js";

describe("桌面窗口融合标题栏策略", () => {
  it("准确规范化操作系统平台标识", () => {
    expect(resolveDesktopPlatform("darwin")).toBe("darwin");
    expect(resolveDesktopPlatform("win32")).toBe("win32");
    expect(resolveDesktopPlatform("linux")).toBe("linux");
    expect(resolveDesktopPlatform("freebsd")).toBe("linux");
  });

  it("按平台生成原生融合标题栏 BrowserWindow 选项", () => {
    expect(getIntegratedTitlebarWindowOptions("darwin")).toEqual({
      titleBarStyle: "hiddenInset",
      trafficLightPosition: { x: 14, y: 14 }
    });
    expect(getIntegratedTitlebarWindowOptions("win32")).toEqual({
      titleBarStyle: "hidden"
    });
    expect(getIntegratedTitlebarWindowOptions("linux")).toEqual({});
  });

  it("在窗口未销毁时切换最大化状态并在已销毁时安全保护", () => {
    let maximized = false;
    const maximize = vi.fn(() => {
      maximized = true;
    });
    const unmaximize = vi.fn(() => {
      maximized = false;
    });
    const activeTarget = {
      isDestroyed: () => false,
      isMaximized: () => maximized,
      maximize,
      unmaximize
    };

    expect(toggleWindowMaximize(activeTarget)).toBe(true);
    expect(maximize).toHaveBeenCalledTimes(1);
    expect(toggleWindowMaximize(activeTarget)).toBe(false);
    expect(unmaximize).toHaveBeenCalledTimes(1);

    const destroyedTarget = {
      isDestroyed: () => true,
      isMaximized: () => true,
      maximize: vi.fn(),
      unmaximize: vi.fn()
    };
    expect(toggleWindowMaximize(destroyedTarget)).toBe(false);
    expect(destroyedTarget.unmaximize).not.toHaveBeenCalled();
  });
});
