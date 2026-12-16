import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createPagedDocumentPayload,
  defaultExportConfig
} from "@tidaltolabs/markdown-document/config";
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
  DESKTOP_WINDOW_IS_MAXIMIZED,
  DESKTOP_WINDOW_MINIMIZE,
  DESKTOP_WINDOW_TOGGLE_MAXIMIZE
} from "../src/channels.js";

(globalThis as Record<string, unknown>).__APP_WINDOW_TITLE__ = "墨呈";

const {
  ipcHandlers,
  browserWindows,
  mockDialogOpen,
  mockDialogSave,
  mockDialogMsg,
  mockClipboardWriteImage,
  mockShellOpenExternal,
  mockShellOpenPath,
  mockPdfGenerate,
  mockPdfPrint,
  mockDocxGetCapability,
  mockDocxGenerate
} = vi.hoisted(() => ({
  ipcHandlers: new Map<string, (...args: unknown[]) => unknown>(),
  browserWindows: [] as Array<MockWin>,
  mockDialogOpen: vi.fn(),
  mockDialogSave: vi.fn(),
  mockDialogMsg: vi.fn(async () => ({ response: 0 })),
  mockClipboardWriteImage: vi.fn(),
  mockShellOpenExternal: vi.fn(async () => undefined),
  mockShellOpenPath: vi.fn(async () => ""),
  mockPdfGenerate: vi.fn(async () => ({
    pdf: new Uint8Array([37, 80, 68, 70]),
    pageCount: 2,
    echartsErrors: [],
    mermaidErrors: []
  })),
  mockPdfPrint: vi.fn(async () => ({
    printed: true,
    pageCount: 2,
    printerName: "MockPrinter"
  })),
  mockDocxGetCapability: vi.fn(async () => ({
    supported: true,
    version: "3.1"
  })),
  mockDocxGenerate: vi.fn(async () => ({
    docx: new Uint8Array([80, 75, 3, 4]),
    fileName: "report.docx",
    diagnostics: [],
    timings: { totalMs: 12 }
  }))
}));

interface MockWin {
  id: number;
  destroyed: boolean;
  maximized: boolean;
  listeners: Map<string, Array<(...args: unknown[]) => void>>;
  webContents: {
    id: number;
    send: ReturnType<typeof vi.fn>;
    isDestroyed: () => boolean;
    setWindowOpenHandler: ReturnType<typeof vi.fn>;
    setVisualZoomLevelLimits: ReturnType<typeof vi.fn>;
    on: ReturnType<typeof vi.fn>;
    once: ReturnType<typeof vi.fn>;
    removeListener: ReturnType<typeof vi.fn>;
    getPrintersAsync: ReturnType<typeof vi.fn>;
    session: {
      setPermissionCheckHandler: ReturnType<typeof vi.fn>;
      setPermissionRequestHandler: ReturnType<typeof vi.fn>;
    };
  };
  once: (event: string, fn: (...args: unknown[]) => void) => void;
  on: (event: string, fn: (...args: unknown[]) => void) => void;
  emit: (event: string, ...args: unknown[]) => void;
  show: ReturnType<typeof vi.fn>;
  focus: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
  destroy: ReturnType<typeof vi.fn>;
  isDestroyed: () => boolean;
  isMaximized: () => boolean;
  isMinimized: () => boolean;
  restore: ReturnType<typeof vi.fn>;
  maximize: ReturnType<typeof vi.fn>;
  unmaximize: ReturnType<typeof vi.fn>;
  minimize: ReturnType<typeof vi.fn>;
  getNormalBounds: () => { x: number; y: number; width: number; height: number };
  loadURL: ReturnType<typeof vi.fn>;
}

let nextWebContentsId = 10;

vi.mock("electron", () => {
  class MockBrowserWindow {
    id: number;
    destroyed = false;
    maximized = false;
    listeners = new Map<string, Array<(...args: unknown[]) => void>>();
    webContents;
    show = vi.fn();
    focus = vi.fn();
    restore = vi.fn();
    isMinimized = () => false;
    maximize = vi.fn(() => {
      this.maximized = true;
    });
    unmaximize = vi.fn(() => {
      this.maximized = false;
    });
    minimize = vi.fn();
    close = vi.fn(() => {
      const event = {
        defaultPrevented: false,
        preventDefault() {
          this.defaultPrevented = true;
        }
      };
      this.emit("close", event);
      if (!event.defaultPrevented) {
        this.destroyed = true;
        this.emit("closed");
      }
    });
    destroy = vi.fn(() => {
      this.destroyed = true;
    });
    isDestroyed = () => this.destroyed;
    isMaximized = () => this.maximized;
    getNormalBounds = () => ({ x: 40, y: 40, width: 1200, height: 800 });
    loadURL = vi.fn(async () => undefined);

    constructor() {
      const id = nextWebContentsId++;
      this.id = id;
      this.webContents = {
        id,
        send: vi.fn(),
        isDestroyed: () => this.destroyed,
        setWindowOpenHandler: vi.fn(),
        setVisualZoomLevelLimits: vi.fn(),
        on: vi.fn(),
        once: vi.fn(),
        removeListener: vi.fn(),
        getPrintersAsync: vi.fn(async () => [
          { name: "HP-Laser", displayName: "HP Laser", status: 0, description: "办公打印机" }
        ]),
        session: {
          setPermissionCheckHandler: vi.fn(),
          setPermissionRequestHandler: vi.fn()
        }
      };
      browserWindows.push(this as unknown as MockWin);
    }

    on(event: string, fn: (...args: unknown[]) => void) {
      const list = this.listeners.get(event) ?? [];
      list.push(fn);
      this.listeners.set(event, list);
    }

    once(event: string, fn: (...args: unknown[]) => void) {
      this.on(event, fn);
    }

    emit(event: string, ...args: unknown[]) {
      for (const fn of this.listeners.get(event) ?? []) {
        fn(...args);
      }
    }

    static getFocusedWindow() {
      return browserWindows[0] ?? null;
    }
  }

  return {
    app: {
      getVersion: () => "0.0.0-test"
    },
    BrowserWindow: MockBrowserWindow,
    clipboard: {
      writeImage: mockClipboardWriteImage
    },
    dialog: {
      showOpenDialog: mockDialogOpen,
      showSaveDialog: mockDialogSave,
      showMessageBox: mockDialogMsg
    },
    ipcMain: {
      handle: (channel: string, handler: (...args: unknown[]) => unknown) => {
        ipcHandlers.set(channel, handler);
      }
    },
    nativeImage: {
      createFromBuffer: (buf: Buffer) => ({
        isEmpty: () => buf.length === 0
      })
    },
    screen: {
      getPrimaryDisplay: () => ({
        workArea: { x: 0, y: 0, width: 1920, height: 1080 }
      }),
      getAllDisplays: () => [
        { workArea: { x: 0, y: 0, width: 1920, height: 1080 } }
      ]
    },
    shell: {
      openExternal: mockShellOpenExternal,
      openPath: mockShellOpenPath
    }
  };
});

vi.mock("../src/electron-pdf-generator.js", () => ({
  ElectronPdfGenerator: class {
    generate = mockPdfGenerate;
    print = mockPdfPrint;
    close = vi.fn(async () => undefined);
  }
}));

vi.mock("../src/electron-docx-media-engine.js", () => ({
  ElectronDocxMediaEngine: class {
    themeStyleBaseUrl = "morphdoc://app/preview-frame.html?target=continuous";
    close = vi.fn(async () => undefined);
  }
}));

vi.mock("@tidaltolabs/morphdoc-application", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@tidaltolabs/morphdoc-application")
  >();
  return {
    ...actual,
    DocxExportService: class {
      getCapability = mockDocxGetCapability;
      generate = mockDocxGenerate;
      close = vi.fn(async () => undefined);
    },
    DocxThemeTokenService: class {}
  };
});

vi.mock("@tidaltolabs/markdown-docx/engine", () => ({
  PandocRuntime: class {},
  PandocDocxConverter: class {}
}));

import { DesktopApplicationController } from "../src/desktop-application-controller.js";

describe("DesktopApplicationController IPC 全通道与窗口生命周期回归", () => {
  let tempDir: string;
  let controller: DesktopApplicationController;
  let win: MockWin;
  let fakeEvent: { sender: MockWin["webContents"]; senderFrame: { url: string } };
  const mockAppService = {
    render: vi.fn(async () => ({ articleHtml: "<p>ok</p>" })),
    listThemes: vi.fn(() => [{ id: "slate", name: "Slate" }]),
    getThemeCss: vi.fn(async (id: string) =>
      id === "slate" ? "#write { color: #000; }" : undefined
    ),
    invalidateThemes: vi.fn()
  };

  beforeEach(async () => {
    ipcHandlers.clear();
    browserWindows.length = 0;
    vi.clearAllMocks();
    tempDir = realpathSync.native(
      mkdtempSync(path.join(os.tmpdir(), "morphdoc-ctrl-test-"))
    );

    controller = new DesktopApplicationController({
      applicationService: mockAppService as never,
      applicationUrl: "morphdoc://app/index.html",
      renderUrl: "morphdoc://app/preview-frame.html?target=pdf",
      preloadPath: path.join(tempDir, "app-preload.cjs"),
      pdfPreloadPath: path.join(tempDir, "pdf-preload.cjs"),
      docxRenderUrl: "morphdoc://app/preview-frame.html?target=continuous",
      desktopResourcesPath: tempDir,
      iconPath: path.join(tempDir, "icon.png"),
      themeDirectory: path.join(tempDir, "themes"),
      windowStatePath: path.join(tempDir, "window-state.json"),
      saveLocationStatePath: path.join(tempDir, "save-location.json"),
      documentsDirectory: tempDir
    });
    await controller.initialize();
    await controller.createWindow();
    win = browserWindows[0]!;
    fakeEvent = {
      sender: win.webContents,
      senderFrame: { url: "morphdoc://app/index.html" }
    };
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("拒绝未授权来源或非当前窗口 webContents 的 IPC 请求", async () => {
    const listThemesHandler = ipcHandlers.get(DESKTOP_LIST_THEMES)!;
    await expect(
      listThemesHandler({
        sender: win.webContents,
        senderFrame: { url: "https://evil.example.com/index.html" }
      })
    ).rejects.toThrow("拒绝未授权的桌面请求");
  });

  it("覆盖文件打开、拖拽打开、挂起消费/丢弃、保存/另存为、新窗口与脏关闭决策", async () => {
    const sampleMdPath = path.join(tempDir, "note.md");
    writeFileSync(sampleMdPath, "# 笔记内容", "utf8");

    // 1. 对话框打开 Markdown 并提交快照
    mockDialogOpen.mockResolvedValueOnce({ canceled: false, filePaths: [sampleMdPath] });
    const openRes = (await ipcHandlers.get(DESKTOP_OPEN_MARKDOWN)!(fakeEvent)) as {
      fileName: string;
    };
    expect(openRes.fileName).toBe("note.md");

    // 2. 在已绑定文件路径上直接保存、再另存为到新文件
    await expect(
      ipcHandlers.get(DESKTOP_SAVE_MARKDOWN)!(fakeEvent, "note.md", "# 更新后")
    ).resolves.toEqual({ fileName: "note.md" });
    expect(readFileSync(sampleMdPath, "utf8")).toBe("# 更新后");

    const saveAsPath = path.join(tempDir, "copy");
    mockDialogSave.mockResolvedValueOnce({ canceled: false, filePath: saveAsPath });
    await expect(
      ipcHandlers.get(DESKTOP_SAVE_MARKDOWN_AS)!(fakeEvent, "copy", "# 另存内容")
    ).resolves.toEqual({ fileName: "copy.md" });

    // 3. 拖拽非法格式拒绝 & 合法拖拽打开新文件
    await expect(
      ipcHandlers.get(DESKTOP_OPEN_DROPPED_MARKDOWN)!(fakeEvent, path.join(tempDir, "a.txt"))
    ).rejects.toThrow("仅支持");

    const dropMd = path.join(tempDir, "dropped.md");
    writeFileSync(dropMd, "# 拖入", "utf8");
    const dropRes = (await ipcHandlers.get(DESKTOP_OPEN_DROPPED_MARKDOWN)!(
      fakeEvent,
      dropMd
    )) as { focusedExistingWindow: boolean; document: { fileName: string } };
    expect(dropRes.focusedExistingWindow).toBe(false);
    expect(dropRes.document.fileName).toBe("dropped.md");

    // 4. 新建空文档、多窗口与挂起文档消费/丢弃
    await ipcHandlers.get(DESKTOP_START_NEW_MARKDOWN)!(fakeEvent);
    await ipcHandlers.get(DESKTOP_CREATE_NEW_WINDOW)!(fakeEvent);
    expect(browserWindows).toHaveLength(2);
    expect(controller.focusMostRecentWindow()).toBe(true);

    // 通过外部文件启动新窗口并消费挂起文档
    const extMd = path.join(tempDir, "external.md");
    writeFileSync(extMd, "# 外部启动", "utf8");
    await controller.openExternalMarkdown(extMd);
    const thirdWin = browserWindows[2]!;
    const thirdEvent = {
      sender: thirdWin.webContents,
      senderFrame: { url: "morphdoc://app/index.html" }
    };
    const consumed = (await ipcHandlers.get(DESKTOP_CONSUME_PENDING_MARKDOWN)!(
      thirdEvent
    )) as { fileName: string };
    expect(consumed.fileName).toBe("external.md");
    await ipcHandlers.get(DESKTOP_DISCARD_PENDING_MARKDOWN)!(thirdEvent);

    // 5. 窗口最小化、最大化切换、脏关闭拦截与确认关闭
    await ipcHandlers.get(DESKTOP_WINDOW_MINIMIZE)!(fakeEvent);
    await expect(
      ipcHandlers.get(DESKTOP_WINDOW_TOGGLE_MAXIMIZE)!(fakeEvent)
    ).resolves.toBe(true);
    await expect(
      ipcHandlers.get(DESKTOP_WINDOW_IS_MAXIMIZED)!(fakeEvent)
    ).resolves.toBe(true);

    await ipcHandlers.get(DESKTOP_SET_DOCUMENT_DIRTY)!(fakeEvent, true);
    await ipcHandlers.get(DESKTOP_WINDOW_CLOSE)!(fakeEvent);
    expect(win.isDestroyed()).toBe(false);
    await ipcHandlers.get(DESKTOP_RESOLVE_WINDOW_CLOSE)!(fakeEvent, true);
    expect(win.isDestroyed()).toBe(true);
  });

  it("覆盖主题、渲染、PDF、打印机、DOCX、外链与贴图导出全部通道", async () => {
    await ipcHandlers.get(DESKTOP_OPEN_THEME_DIRECTORY)!(fakeEvent);
    expect(mockShellOpenPath).toHaveBeenCalledOnce();

    await ipcHandlers.get(DESKTOP_REFRESH_THEMES)!(fakeEvent);
    expect(mockAppService.invalidateThemes).toHaveBeenCalledOnce();

    await ipcHandlers.get(DESKTOP_RENDER_MARKDOWN)!(fakeEvent, {
      markdown: "# 渲染测试",
      themeId: "slate"
    });
    expect(mockAppService.render).toHaveBeenCalledOnce();

    await expect(
      ipcHandlers.get(DESKTOP_GET_THEME_CSS)!(fakeEvent, "slate")
    ).resolves.toContain("#write");
    await expect(
      ipcHandlers.get(DESKTOP_GET_THEME_CSS)!(fakeEvent, "unknown-theme")
    ).rejects.toThrow("未找到指定主题");

    // PDF 生成、保存与打印参数校验
    const validPdfPayload = createPagedDocumentPayload({
      document: {
        rendererVersion: 1,
        articleHtml: "<article id='write'><p>Hi</p></article>",
        bodyHtml: "<p>Hi</p>",
        metadata: {
          title: "文档",
          author: "",
          subject: "",
          keywords: [],
          language: "zh-CN"
        },
        semanticDocument: {
          schemaVersion: 1,
          titlePolicy: {
            metadataTitle: "suppress",
            firstBodyHeading: "keep"
          },
          regions: []
        },
        features: [],
        warnings: []
      },
      fileName: "文档.md",
      themeCss: "",
      exportConfig: defaultExportConfig
    });
    const pdfRes = (await ipcHandlers.get(DESKTOP_GENERATE_PDF)!(
      fakeEvent,
      validPdfPayload
    )) as { pageCount: number };
    expect(pdfRes.pageCount).toBe(2);

    const printers = (await ipcHandlers.get(DESKTOP_LIST_PRINTERS)!(
      fakeEvent
    )) as Array<{ name: string; statusLabel?: string }>;
    expect(printers[0]?.name).toBe("HP-Laser");
    expect(printers[0]?.statusLabel).toBe("就绪");

    await ipcHandlers.get(DESKTOP_PRINT_DOCUMENT)!(fakeEvent, validPdfPayload, {
      printerName: "HP-Laser",
      copies: 2,
      color: false,
      duplexMode: "longEdge"
    });
    expect(mockPdfPrint).toHaveBeenCalledOnce();

    const savePdfPath = path.join(tempDir, "out.pdf");
    mockDialogSave.mockResolvedValueOnce({ canceled: false, filePath: savePdfPath });
    await expect(
      ipcHandlers.get(DESKTOP_SAVE_PDF)!(
        fakeEvent,
        "out",
        new Uint8Array([37, 80, 68, 70])
      )
    ).resolves.toBe(true);
    expect(readFileSync(savePdfPath).byteLength).toBe(4);

    // DOCX 能力查询与导出保存
    await expect(
      ipcHandlers.get(DESKTOP_GET_DOCX_CAPABILITY)!(fakeEvent)
    ).resolves.toEqual({ supported: true, version: "3.1" });

    const docxSavePath = path.join(tempDir, "report.docx");
    mockDialogSave.mockResolvedValueOnce({ canceled: false, filePath: docxSavePath });
    const docxRes = (await ipcHandlers.get(DESKTOP_EXPORT_DOCX)!(fakeEvent, {
      markdown: "# Docx",
      themeId: "slate"
    })) as { ok: boolean; saved: boolean; fileName: string };
    expect(docxRes.ok).toBe(true);
    expect(docxRes.saved).toBe(true);
    expect(docxRes.fileName).toBe("report.docx");

    // 贴图落盘（先打开文档建立 documentRoot）+ 剪贴板 PNG + 另存图片 + 外链跳转
    const docPath = path.join(tempDir, "host.md");
    writeFileSync(docPath, "# Host", "utf8");
    await ipcHandlers.get(DESKTOP_OPEN_DROPPED_MARKDOWN)!(fakeEvent, docPath);

    // 最小有效 1x1 PNG 头部 + IHDR
    const validPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89
    ]);
    const pasted = (await ipcHandlers.get(DESKTOP_SAVE_PASTED_IMAGE)!(
      fakeEvent,
      {
        mimeType: "image/png",
        dataBase64: Buffer.from(validPng).toString("base64")
      }
    )) as { relativePath: string };
    expect(pasted.relativePath).toMatch(/^\.\/assets\/.+\.png$/u);

    await ipcHandlers.get(DESKTOP_COPY_IMAGE_PNG)!(fakeEvent, validPng);
    expect(mockClipboardWriteImage).toHaveBeenCalledOnce();

    const assetTarget = path.join(tempDir, "chart.svg");
    mockDialogSave.mockResolvedValueOnce({ canceled: false, filePath: assetTarget });
    await expect(
      ipcHandlers.get(DESKTOP_SAVE_IMAGE_ASSET)!(fakeEvent, {
        format: "svg",
        fileName: "chart.svg",
        bytes: new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>')
      })
    ).resolves.toBe(true);

    await ipcHandlers.get(DESKTOP_OPEN_DOCUMENT_LINK)!(
      fakeEvent,
      "https://example.com"
    );
    expect(mockShellOpenExternal).toHaveBeenCalledWith("https://example.com");
  });

  it("覆盖文档内链跳转、外部变更检测、主题目录、DOCX 失败回退与窗口状态防抖", async () => {
    const hostPath = path.join(tempDir, "main.md");
    const subMdPath = path.join(tempDir, "sub.md");
    const noteTxtPath = path.join(tempDir, "note.txt");
    writeFileSync(hostPath, "# Main", "utf8");
    writeFileSync(subMdPath, "# Sub", "utf8");
    writeFileSync(noteTxtPath, "plain text", "utf8");

    // 通过拖拽绑定 main.md（再通过 createWindow(hostPath) 命中已打开聚焦分支）
    await ipcHandlers.get(DESKTOP_OPEN_DROPPED_MARKDOWN)!(fakeEvent, hostPath);
    await ipcHandlers.get(DESKTOP_CONSUME_PENDING_MARKDOWN)!(fakeEvent);
    await controller.createWindow(hostPath);
    expect(win.focus).toHaveBeenCalled();

    // 1. 主题目录与窗口状态防抖保存
    await ipcHandlers.get(DESKTOP_OPEN_THEME_DIRECTORY)!(fakeEvent);
    expect(mockShellOpenPath).toHaveBeenCalledWith(path.join(tempDir, "themes"));

    win.emit("move");
    win.emit("resize");
    win.emit("maximize");
    win.emit("unmaximize");

    // 2. 文档链接：锚点、非法 URL、缺失文件、存在 Markdown（当前窗口与新窗口）、普通文件
    await ipcHandlers.get(DESKTOP_OPEN_DOCUMENT_LINK)!(fakeEvent, "#section-1");
    await expect(
      ipcHandlers.get(DESKTOP_OPEN_DOCUMENT_LINK)!(fakeEvent, "")
    ).rejects.toThrow("文档链接无效");

    await ipcHandlers.get(DESKTOP_OPEN_DOCUMENT_LINK)!(fakeEvent, "./missing.md");
    expect(mockDialogMsg).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ title: "找不到文件" })
    );

    mockDialogMsg.mockResolvedValueOnce({ response: 1 });
    await ipcHandlers.get(DESKTOP_OPEN_DOCUMENT_LINK)!(fakeEvent, "./sub.md");
    expect(win.webContents.send).toHaveBeenCalledWith(
      DESKTOP_MARKDOWN_OPENED,
      "replace"
    );
    await ipcHandlers.get(DESKTOP_CONSUME_PENDING_MARKDOWN)!(fakeEvent);

    // 再次打开同一文档会聚焦已有窗口而非弹窗
    await ipcHandlers.get(DESKTOP_OPEN_DOCUMENT_LINK)!(fakeEvent, "./sub.md");
    expect(win.focus).toHaveBeenCalled();

    // 切回 main.md 后选择在新窗口打开 sub.md
    await ipcHandlers.get(DESKTOP_OPEN_DROPPED_MARKDOWN)!(fakeEvent, hostPath);
    await ipcHandlers.get(DESKTOP_CONSUME_PENDING_MARKDOWN)!(fakeEvent);
    mockDialogMsg.mockResolvedValueOnce({ response: 2 });
    await ipcHandlers.get(DESKTOP_OPEN_DOCUMENT_LINK)!(fakeEvent, "./sub.md");
    expect(browserWindows).toHaveLength(2);

    await ipcHandlers.get(DESKTOP_OPEN_DOCUMENT_LINK)!(fakeEvent, "./note.txt");
    expect(mockShellOpenPath).toHaveBeenCalledWith(
      realpathSync.native(noteTxtPath)
    );

    // 3. 外部文件变更检测（修改重载与删除报错）
    const baseNow = Date.now();
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(baseNow + 60_000);
    try {
      writeFileSync(hostPath, "# Main Updated Externally", "utf8");
      mockDialogMsg.mockResolvedValueOnce({ response: 1 });
      win.emit("focus");
      await new Promise((resolve) => setTimeout(resolve, 30));
      expect(win.webContents.send).toHaveBeenCalledWith(
        DESKTOP_MARKDOWN_OPENED,
        "reload"
      );

      // 推进模拟时间越过 suppressFocusCheckUntil 冷却期，再删除文件触发 focus
      nowSpy.mockReturnValue(baseNow + 120_000);
      rmSync(hostPath);
      win.emit("focus");
      await new Promise((resolve) => setTimeout(resolve, 30));
      expect(mockDialogMsg).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ title: "无法检查文件" })
      );
    } finally {
      nowSpy.mockRestore();
    }

    // 4. DOCX 导出取消与异常回退
    mockDialogSave.mockResolvedValueOnce({ canceled: true });
    const cancelledDocx = (await ipcHandlers.get(DESKTOP_EXPORT_DOCX)!(fakeEvent, {
      markdown: "# Docx",
      themeId: "slate"
    })) as { ok: boolean; saved: boolean };
    expect(cancelledDocx).toMatchObject({ ok: true, saved: false });

    mockDocxGenerate.mockRejectedValueOnce(new Error("pandoc crashed"));
    const failedDocx = (await ipcHandlers.get(DESKTOP_EXPORT_DOCX)!(fakeEvent, {
      markdown: "# Docx",
      themeId: "slate"
    })) as { ok: boolean };
    expect(failedDocx.ok).toBe(false);

    // 5. 外部文件唤起、窗口聚焦、主窗口提升、状态刷盘与资源释放
    const extPath = path.join(tempDir, "ext.md");
    writeFileSync(extPath, "# Ext", "utf8");
    await controller.openExternalMarkdown(extPath);
    await controller.openExternalMarkdown(extPath);
    expect(controller.focusMostRecentWindow()).toBe(true);
    await controller.flushWindowState();

    // 依次关闭全部窗口（先关主窗口以覆盖 #promotePrimarySession）
    (browserWindows[0]!.close as unknown as () => void)();
    (browserWindows[1]!.close as unknown as () => void)();
    (browserWindows[2]!.close as unknown as () => void)();
    expect(controller.focusMostRecentWindow()).toBe(false);
    await controller.closeResources();
  });
});
