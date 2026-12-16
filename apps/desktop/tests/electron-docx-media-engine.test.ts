import { afterEach, describe, expect, it, vi } from "vitest";

const {
  createdWindows,
  mockCaptureMedia,
  mockCaptureThemeStyle
} = vi.hoisted(() => ({
  createdWindows: [] as Array<Record<string, unknown>>,
  mockCaptureMedia: vi.fn(async () => ({ items: [] })),
  mockCaptureThemeStyle: vi.fn(async () => ({ styles: {} }))
}));

vi.mock("electron", () => ({
  BrowserWindow: class MockBrowserWindow {
    webContents = {
      setWindowOpenHandler: vi.fn(),
      on: vi.fn(),
      session: {
        webRequest: {
          onBeforeRequest: vi.fn()
        }
      },
      setZoomFactor: vi.fn(),
      executeJavaScript: vi.fn(async () => undefined)
    };
    private destroyed = false;
    loadURL = vi.fn(async () => undefined);
    showInactive = vi.fn();
    hide = vi.fn();
    isDestroyed = vi.fn(() => this.destroyed);
    destroy = vi.fn(() => {
      this.destroyed = true;
    });
    constructor() {
      createdWindows.push(this as unknown as Record<string, unknown>);
    }
  }
}));

vi.mock("../src/electron-docx-media-capture.js", () => ({
  captureDocxMediaWithElectronWebContents: mockCaptureMedia
}));

vi.mock("../src/electron-docx-theme-style.js", () => ({
  captureDocxThemeStyleWithElectronWebContents: mockCaptureThemeStyle
}));

import {
  ElectronDocxMediaEngine,
  withActiveDocxCaptureSurface
} from "../src/electron-docx-media-engine.js";

function createWindow() {
  let destroyed = false;
  return {
    showInactive: vi.fn(),
    hide: vi.fn(),
    isDestroyed: vi.fn(() => destroyed),
    destroy: () => {
      destroyed = true;
    }
  };
}

describe("Electron DOCX 捕获合成表面", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("截图期间无焦点显示窗口并在完成后隐藏", async () => {
    const window = createWindow();
    const operation = vi.fn(async () => "captured");

    await expect(
      withActiveDocxCaptureSurface(window, operation, 0)
    ).resolves.toBe("captured");

    expect(window.showInactive).toHaveBeenCalledOnce();
    expect(operation).toHaveBeenCalledOnce();
    expect(window.hide).toHaveBeenCalledOnce();
  });

  it("窗口在失败期间销毁时不再隐藏", async () => {
    const window = createWindow();

    await expect(
      withActiveDocxCaptureSurface(
        window,
        async () => {
          window.destroy();
          throw new Error("capture failed");
        },
        0
      )
    ).rejects.toThrow("capture failed");

    expect(window.showInactive).toHaveBeenCalledOnce();
    expect(window.hide).not.toHaveBeenCalled();
  });

  it("ElectronDocxMediaEngine 支持串行 capture、同源校验 captureThemeStyle 及关闭清理", async () => {
    const engine = new ElectronDocxMediaEngine({
      renderUrl: "morphdoc://app/preview-frame.html?target=continuous"
    });

    await expect(
      engine.capture({ payload: {} } as never)
    ).resolves.toEqual({ items: [] });
    expect(mockCaptureMedia).toHaveBeenCalledOnce();

    await expect(
      engine.captureThemeStyle({
        baseUrl: "morphdoc://app/preview-frame.html",
        themeCss: ""
      } as never)
    ).resolves.toEqual({ styles: {} });
    expect(mockCaptureThemeStyle).toHaveBeenCalledOnce();

    // 非同源 baseUrl 拒绝主题样式捕获
    await expect(
      engine.captureThemeStyle({
        baseUrl: "https://evil.example.com/",
        themeCss: ""
      } as never)
    ).rejects.toThrow("同源");

    await engine.close();
    await expect(
      engine.capture({ payload: {} } as never)
    ).rejects.toThrow("已关闭");
    await expect(
      engine.captureThemeStyle({
        baseUrl: "morphdoc://app/index.html"
      } as never)
    ).rejects.toThrow("已关闭");
  });
});
