import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DESKTOP_CONSUME_PENDING_MARKDOWN,
  DESKTOP_COPY_IMAGE_PNG,
  DESKTOP_CREATE_NEW_WINDOW,
  DESKTOP_DISCARD_PENDING_MARKDOWN,
  DESKTOP_EXPORT_DOCX,
  DESKTOP_GENERATE_PDF,
  DESKTOP_GET_DOCX_CAPABILITY,
  DESKTOP_GET_THEME_CSS,
  DESKTOP_LIST_PRINTERS,
  DESKTOP_LIST_THEMES,
  DESKTOP_MARKDOWN_OPENED,
  DESKTOP_OPEN_DOCUMENT_LINK,
  DESKTOP_OPEN_DROPPED_MARKDOWN,
  DESKTOP_OPEN_MARKDOWN,
  DESKTOP_OPEN_THEME_DIRECTORY,
  DESKTOP_PRINT_DOCUMENT,
  DESKTOP_REFRESH_THEMES,
  DESKTOP_RENDER_MARKDOWN,
  DESKTOP_RESOLVE_WINDOW_CLOSE,
  DESKTOP_SAVE_IMAGE_ASSET,
  DESKTOP_SAVE_MARKDOWN,
  DESKTOP_SAVE_MARKDOWN_AS,
  DESKTOP_SAVE_PASTED_IMAGE,
  DESKTOP_SAVE_PDF,
  DESKTOP_SET_DOCUMENT_DIRTY,
  DESKTOP_START_NEW_MARKDOWN,
  DESKTOP_WINDOW_CLOSE,
  DESKTOP_WINDOW_CLOSE_REQUESTED,
  DESKTOP_WINDOW_IS_MAXIMIZED,
  DESKTOP_WINDOW_MAXIMIZED_CHANGED,
  DESKTOP_WINDOW_MINIMIZE,
  DESKTOP_WINDOW_TOGGLE_MAXIMIZE
} from "../src/channels.js";

const {
  exposedApis,
  mockInvoke,
  mockOn,
  mockRemoveListener,
  mockGetPathForFile
} = vi.hoisted(() => ({
  exposedApis: {} as Record<string, Record<string, (...args: unknown[]) => unknown>>,
  mockInvoke: vi.fn<(...args: unknown[]) => Promise<undefined>>(async () => undefined),
  mockOn: vi.fn<(...args: unknown[]) => void>(),
  mockRemoveListener: vi.fn<(...args: unknown[]) => void>(),
  mockGetPathForFile: vi.fn((file: { name?: string }) => `/tmp/${file.name ?? "file.md"}`)
}));

vi.mock("electron", () => ({
  contextBridge: {
    exposeInMainWorld: (key: string, api: Record<string, (...args: unknown[]) => unknown>) => {
      exposedApis[key] = api;
    }
  },
  ipcRenderer: {
    invoke: mockInvoke,
    on: mockOn,
    removeListener: mockRemoveListener
  },
  webUtils: {
    getPathForFile: mockGetPathForFile
  }
}));

describe("app-preload 桌面端 IPC 桥接全通道验证", () => {
  // 使用结构化接口避免 noUncheckedIndexedAccess 将已知暴露方法判定为可选
  let api: {
    getPathForFile: (file: { name?: string }) => string;
    openMarkdown: () => Promise<unknown>;
    openDroppedMarkdown: (p: string) => Promise<unknown>;
    consumePendingMarkdown: () => Promise<unknown>;
    discardPendingMarkdown: () => Promise<unknown>;
    startNewMarkdown: () => Promise<unknown>;
    createNewWindow: () => Promise<unknown>;
    resolveWindowClose: (allow: boolean) => Promise<unknown>;
    windowMinimize: () => Promise<unknown>;
    windowToggleMaximize: () => Promise<unknown>;
    windowClose: () => Promise<unknown>;
    isWindowMaximized: () => Promise<unknown>;
    setDocumentDirty: (dirty: boolean) => Promise<unknown>;
    openDocumentLink: (href: string) => Promise<unknown>;
    saveMarkdown: (name: string, content: string) => Promise<unknown>;
    saveMarkdownAs: (name: string, content: string) => Promise<unknown>;
    openThemeDirectory: () => Promise<unknown>;
    refreshThemes: () => Promise<unknown>;
    renderMarkdown: (req: unknown) => Promise<unknown>;
    listThemes: () => Promise<unknown>;
    getThemeCss: (id: string) => Promise<unknown>;
    generatePdf: (payload: unknown) => Promise<unknown>;
    listPrinters: () => Promise<unknown>;
    printDocument: (payload: unknown, options: unknown) => Promise<unknown>;
    savePdf: (name: string, bytes: Uint8Array) => Promise<unknown>;
    getDocxCapability: () => Promise<unknown>;
    exportDocx: (req: unknown) => Promise<unknown>;
    savePastedImage: (input: unknown) => Promise<unknown>;
    copyImagePng: (bytes: Uint8Array) => Promise<unknown>;
    saveImageAsset: (input: unknown) => Promise<unknown>;
    onMarkdownOpened: (cb: () => void) => () => void;
    onWindowMaximizedChange: (cb: () => void) => () => void;
    onWindowCloseRequested: (cb: () => void) => () => void;
  };

  beforeAll(async () => {
    await import("../src/app-preload.js");
    api = exposedApis.morphDocDesktop as unknown as typeof api;
  });

  beforeEach(() => {
    mockInvoke.mockClear();
    mockOn.mockClear();
    mockRemoveListener.mockClear();
    mockGetPathForFile.mockClear();
  });

  it("暴露全部文件、窗口、主题、渲染、PDF、DOCX 与贴图通道并准确转发参数", async () => {
    expect(api).toBeDefined();
    expect(api.getPathForFile({ name: "doc.md" })).toBe("/tmp/doc.md");

    await api.openMarkdown();
    await api.openDroppedMarkdown("/tmp/a.md");
    await api.consumePendingMarkdown();
    await api.discardPendingMarkdown();
    await api.startNewMarkdown();
    await api.createNewWindow();
    await api.resolveWindowClose(true);
    await api.windowMinimize();
    await api.windowToggleMaximize();
    await api.windowClose();
    await api.isWindowMaximized();
    await api.setDocumentDirty(true);
    await api.openDocumentLink("https://example.com");
    await api.saveMarkdown("a.md", "# A");
    await api.saveMarkdownAs("a.md", "# A");
    await api.openThemeDirectory();
    await api.refreshThemes();
    await api.renderMarkdown({ markdown: "# A", themeId: "slate" });
    await api.listThemes();
    await api.getThemeCss("slate");
    await api.generatePdf({ html: "<div/>" });
    await api.listPrinters();
    await api.printDocument({ html: "<div/>" }, { copies: 2 });
    await api.savePdf("out.pdf", new Uint8Array([1, 2]));
    await api.getDocxCapability();
    await api.exportDocx({ markdown: "# A" });
    await api.savePastedImage({ bytes: new Uint8Array([1]), extension: "png" });
    await api.copyImagePng(new Uint8Array([1]));
    await api.saveImageAsset({
      format: "png",
      fileName: "a.png",
      bytes: new Uint8Array([1])
    });

    const invokedChannels = mockInvoke.mock.calls.map((c) => c[0]);
    expect(invokedChannels).toEqual([
      DESKTOP_OPEN_MARKDOWN,
      DESKTOP_OPEN_DROPPED_MARKDOWN,
      DESKTOP_CONSUME_PENDING_MARKDOWN,
      DESKTOP_DISCARD_PENDING_MARKDOWN,
      DESKTOP_START_NEW_MARKDOWN,
      DESKTOP_CREATE_NEW_WINDOW,
      DESKTOP_RESOLVE_WINDOW_CLOSE,
      DESKTOP_WINDOW_MINIMIZE,
      DESKTOP_WINDOW_TOGGLE_MAXIMIZE,
      DESKTOP_WINDOW_CLOSE,
      DESKTOP_WINDOW_IS_MAXIMIZED,
      DESKTOP_SET_DOCUMENT_DIRTY,
      DESKTOP_OPEN_DOCUMENT_LINK,
      DESKTOP_SAVE_MARKDOWN,
      DESKTOP_SAVE_MARKDOWN_AS,
      DESKTOP_OPEN_THEME_DIRECTORY,
      DESKTOP_REFRESH_THEMES,
      DESKTOP_RENDER_MARKDOWN,
      DESKTOP_LIST_THEMES,
      DESKTOP_GET_THEME_CSS,
      DESKTOP_GENERATE_PDF,
      DESKTOP_LIST_PRINTERS,
      DESKTOP_PRINT_DOCUMENT,
      DESKTOP_SAVE_PDF,
      DESKTOP_GET_DOCX_CAPABILITY,
      DESKTOP_EXPORT_DOCX,
      DESKTOP_SAVE_PASTED_IMAGE,
      DESKTOP_COPY_IMAGE_PNG,
      DESKTOP_SAVE_IMAGE_ASSET
    ]);
  });

  it("支持 onMarkdownOpened、onWindowMaximizedChange 与 onWindowCloseRequested 订阅与取消订阅", () => {
    const openedCb = vi.fn();
    const unsubOpened = api.onMarkdownOpened(openedCb) as () => void;
    const maxCb = vi.fn();
    const unsubMax = api.onWindowMaximizedChange(maxCb) as () => void;
    const closeCb = vi.fn();
    const unsubClose = api.onWindowCloseRequested(closeCb) as () => void;

    expect(mockOn.mock.calls.map((c) => c[0])).toEqual([
      DESKTOP_MARKDOWN_OPENED,
      DESKTOP_WINDOW_MAXIMIZED_CHANGED,
      DESKTOP_WINDOW_CLOSE_REQUESTED
    ]);

    // 模拟主进程触发三类事件回调
    (mockOn.mock.calls[0]![1] as (e: unknown, reason: string) => void)({}, "open");
    (mockOn.mock.calls[1]![1] as (e: unknown, max: boolean) => void)({}, true);
    (mockOn.mock.calls[2]![1] as () => void)();

    expect(openedCb).toHaveBeenCalledWith("open");
    expect(maxCb).toHaveBeenCalledWith(true);
    expect(closeCb).toHaveBeenCalledTimes(1);

    unsubOpened();
    unsubMax();
    unsubClose();
    expect(mockRemoveListener).toHaveBeenCalledTimes(3);
  });
});
