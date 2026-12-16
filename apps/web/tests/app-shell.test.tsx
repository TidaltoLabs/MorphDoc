// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App";

vi.mock("../src/application-backend", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/application-backend")>();
  return {
    ...actual,
    renderMarkdownDocument: vi.fn(async () => ({
      articleHtml: '<article id="write"><h1>集成测试标题</h1></article>',
      metadata: {
        title: "集成测试标题",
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
      features: []
    })),
    listThemes: vi.fn(async () => ({
      themes: [
        {
          id: "typora-github",
          name: "GitHub 简洁",
          version: "1.0.0",
          description: "默认现代主题",
          category: "modern",
          compatibleProfiles: ["standard"],
          bundled: true,
          source: "bundled"
        },
        {
          id: "formal-feasibility",
          name: "可研报告",
          version: "1.0.0",
          description: "支持封面页的工程可研主题",
          category: "formal",
          compatibleProfiles: ["project-report"],
          bundled: true,
          source: "bundled"
        },
        {
          id: "slate",
          name: "Slate 素简",
          version: "1.0.0",
          description: "素简文档风格",
          category: "modern",
          compatibleProfiles: ["standard"],
          bundled: true,
          source: "bundled"
        }
      ]
    })),
    getThemeCss: vi.fn(async () => "#write { color: #1c2022; }"),
    validateMermaidCode: vi.fn(async () => ({
      valid: true,
      errors: [],
      warnings: [],
      diagramType: "flowchart",
      layout: "elk"
    })),
    validateEChartsYaml: vi.fn(async () => ({
      valid: true,
      errors: [],
      warnings: []
    })),
    renderMermaidAsset: vi.fn(async () => ({
      blob: new Blob(["PNG"], { type: "image/png" }),
      contentType: "image/png",
      format: "png",
      width: 1200,
      height: 600,
      scale: 2,
      fileName: "mermaid-export.png"
    })),
    renderEChartsAsset: vi.fn(async () => ({
      blob: new Blob(["PNG"], { type: "image/png" }),
      contentType: "image/png",
      format: "png",
      width: 1200,
      height: 600,
      scale: 2,
      fileName: "echarts-export.png"
    }))
  };
});

vi.mock("../src/docx-export", () => ({
  getDocxCapability: vi.fn(async () => ({
    status: "available",
    message: "Pandoc 可用"
  })),
  requestDocxExport: vi.fn(),
  requestDesktopDocxExport: vi.fn(),
  downloadDocx: vi.fn(),
  createDocxDiagnosticsMessage: vi.fn(() => "DOCX 已生成")
}));

vi.mock("../src/pdf-export", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/pdf-export")>();
  return {
    ...actual,
    getOrRequestPdfExport: vi.fn(async (request) => ({
      key: actual.createPdfExportCacheKey(request),
      result: {
        blob: new Blob(["%PDF-1.7"], { type: "application/pdf" }),
        fileName: "测试文档.pdf",
        pageCount: 3,
        echartsErrorCount: 0,
        mermaidErrorCount: 0
      }
    }))
  };
});

vi.mock("../src/direct-print", () => ({
  executeWebDirectPrint: vi.fn(async () => ({
    method: "pdf-blob-iframe"
  }))
}));

vi.mock("../src/pdf-thumbnails", () => ({
  renderPdfBlobThumbnails: vi.fn(async (_blob, options) => {
    const count = options?.fallbackPageCount ?? 3;
    return Array.from({ length: count }, (_, index) => ({
      pageNumber: index + 1
    }));
  })
}));

import { executeWebDirectPrint } from "../src/direct-print";
import { renderMermaidAsset } from "../src/application-backend";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLDivElement;
let root: Root | undefined;
let memoryStorageData: Map<string, string>;

beforeEach(() => {
  memoryStorageData = new Map();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => memoryStorageData.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memoryStorageData.set(key, value);
      },
      removeItem: (key: string) => {
        memoryStorageData.delete(key);
      },
      clear: () => {
        memoryStorageData.clear();
      }
    }
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  const currentRoot = root;
  if (currentRoot) {
    act(() => {
      currentRoot.unmount();
    });
  }
  root = undefined;
  delete window.morphDocDesktop;
  container.remove();
  vi.clearAllMocks();
});

async function flushUi(ms = 40) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

describe("Web 同构工作台外壳集成测试", () => {
  it("默认折叠编辑区居中呈现预览，并支持快捷切换源码、明暗主题、省电降级与设置抽屉", async () => {
    await act(async () => {
      root.render(<App />);
    });
    await flushUi();

    const uiRoot = container.querySelector(".md-ui-root");
    expect(uiRoot).not.toBeNull();
    expect(uiRoot?.getAttribute("data-md-theme")).toBe("light");
    expect(uiRoot?.getAttribute("data-md-platform")).toBe("web");

    const editorPane = container.querySelector(".md-ui-editor-pane");
    expect(editorPane?.getAttribute("data-editor-open")).toBe("false");
    expect(container.querySelector(".md-ui-liquid-rail")).not.toBeNull();
    expect(container.querySelector(".md-ui-studio-dock")).not.toBeNull();

    // 通过 Mod+E 快捷键展开源码编辑区
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "e",
          ctrlKey: true,
          cancelable: true
        })
      );
    });
    expect(editorPane?.getAttribute("data-editor-open")).toBe("true");

    // 切换端砚深色与省电降级态
    const toggleThemeBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.getAttribute("aria-label") === "切换至端砚深色"
    );
    await act(async () => {
      toggleThemeBtn?.click();
    });
    expect(uiRoot?.getAttribute("data-md-theme")).toBe("dark");
    expect(window.localStorage.getItem("morphdoc.ui-theme")).toBe("dark");

    const toggleEffectsBtn = Array.from(
      container.querySelectorAll("button")
    ).find((btn) =>
      ["关闭液态玻璃特效", "开启液态玻璃特效"].includes(
        btn.getAttribute("aria-label") ?? ""
      )
    );
    const initialEffects = uiRoot?.getAttribute("data-md-effects");
    await act(async () => {
      toggleEffectsBtn?.click();
    });
    expect(uiRoot?.getAttribute("data-md-effects")).toBe(
      initialEffects === "liquid" ? "reduced" : "liquid"
    );

    // 打开新版导出与排版设置抽屉并切换纸张方向
    const openSettingsBtn = Array.from(
      container.querySelectorAll("button")
    ).find((btn) => btn.getAttribute("aria-label") === "排版与导出设置");
    await act(async () => {
      openSettingsBtn?.click();
    });
    expect(
      container.querySelector('[role="dialog"][aria-label="导出与排版设置"]')
    ).not.toBeNull();

    const landscapeBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent === "横向"
    );
    await act(async () => {
      landscapeBtn?.click();
    });
    expect(container.textContent).toContain("导出与排版设置");
  });

  it("Desktop macOS 平台隐藏模拟彩点但保留红绿灯安全区", async () => {
    window.morphDocDesktop = {
      platform: "darwin",
      openMarkdown: vi.fn(),
      consumePendingMarkdown: vi.fn(async () => undefined),
      discardPendingMarkdown: vi.fn(),
      onMarkdownOpened: vi.fn(() => () => undefined),
      startNewMarkdown: vi.fn(),
      createNewWindow: vi.fn(),
      resolveWindowClose: vi.fn(),
      onWindowCloseRequested: vi.fn(() => () => undefined),
      setDocumentDirty: vi.fn(async () => undefined),
      openDocumentLink: vi.fn(),
      saveMarkdown: vi.fn(),
      saveMarkdownAs: vi.fn(),
      openThemeDirectory: vi.fn(),
      refreshThemes: vi.fn(),
      renderMarkdown: vi.fn(),
      listThemes: vi.fn(),
      getThemeCss: vi.fn(),
      generatePdf: vi.fn(),
      savePdf: vi.fn(),
      getDocxCapability: vi.fn(),
      exportDocx: vi.fn()
    };

    await act(async () => {
      root.render(<App />);
    });
    await flushUi();

    expect(
      container.querySelector(".md-ui-root")?.getAttribute("data-md-platform")
    ).toBe("macos");
    expect(container.querySelector(".md-ui-titlebar__traffic-lights")).not.toBeNull();
    expect(container.querySelector(".md-ui-macos-dots")).toBeNull();
    expect(container.querySelector(".md-ui-titlebar__win-controls")).toBeNull();
  });

  it("Desktop Windows 平台渲染窗口控制按钮并同步最大化状态与 IPC", async () => {
    const windowMinimize = vi.fn(async () => undefined);
    const windowToggleMaximize = vi.fn(async () => true);
    const windowClose = vi.fn(async () => undefined);
    let maximizeListener: ((maximized: boolean) => void) | undefined;

    window.morphDocDesktop = {
      platform: "win32",
      openMarkdown: vi.fn(),
      consumePendingMarkdown: vi.fn(async () => undefined),
      discardPendingMarkdown: vi.fn(),
      onMarkdownOpened: vi.fn(() => () => undefined),
      startNewMarkdown: vi.fn(),
      createNewWindow: vi.fn(),
      resolveWindowClose: vi.fn(),
      windowMinimize,
      windowToggleMaximize,
      windowClose,
      isWindowMaximized: vi.fn(async () => false),
      onWindowMaximizedChange: vi.fn((listener) => {
        maximizeListener = listener;
        return () => {
          maximizeListener = undefined;
        };
      }),
      onWindowCloseRequested: vi.fn(() => () => undefined),
      setDocumentDirty: vi.fn(async () => undefined),
      openDocumentLink: vi.fn(),
      saveMarkdown: vi.fn(),
      saveMarkdownAs: vi.fn(),
      openThemeDirectory: vi.fn(),
      refreshThemes: vi.fn(),
      renderMarkdown: vi.fn(),
      listThemes: vi.fn(),
      getThemeCss: vi.fn(),
      generatePdf: vi.fn(),
      savePdf: vi.fn(),
      getDocxCapability: vi.fn(),
      exportDocx: vi.fn()
    };

    await act(async () => {
      root.render(<App />);
    });
    await flushUi();

    expect(
      container.querySelector(".md-ui-root")?.getAttribute("data-md-platform")
    ).toBe("windows");

    const minBtn = container.querySelector('button[aria-label="最小化"]');
    const maxBtn = container.querySelector('button[aria-label="最大化窗口"]');
    const closeBtn = container.querySelector('button[aria-label="关闭窗口"]');
    expect(minBtn).not.toBeNull();
    expect(maxBtn).not.toBeNull();
    expect(closeBtn).not.toBeNull();

    await act(async () => {
      (minBtn as HTMLButtonElement | null)?.click();
      (maxBtn as HTMLButtonElement | null)?.click();
      (closeBtn as HTMLButtonElement | null)?.click();
    });
    expect(windowMinimize).toHaveBeenCalledTimes(1);
    expect(windowToggleMaximize).toHaveBeenCalledTimes(1);
    expect(windowClose).toHaveBeenCalledTimes(1);

    await act(async () => {
      maximizeListener?.(true);
    });
    expect(
      container.querySelector('button[aria-label="还原窗口"]')
    ).not.toBeNull();

    await act(async () => {
      maximizeListener?.(false);
    });
    expect(
      container.querySelector('button[aria-label="最大化窗口"]')
    ).not.toBeNull();
  });

  it("Web 端可通过标题栏打印按钮与 Ctrl+P 打开 PrintDialog 并拉起系统打印与异常处理", async () => {
    await act(async () => {
      root.render(<App />);
    });
    // 等待 useMarkdownRender 250ms 防抖渲染完成，使 previewPayload 就绪
    await flushUi(320);

    const printBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent?.includes("打印")
    );
    expect(printBtn).not.toBeNull();

    await act(async () => {
      printBtn?.click();
    });
    await flushUi();
    expect(container.querySelector(".md-ui-print-dialog")).not.toBeNull();
    expect(container.textContent).toContain("当前排版摘要");

    const webSubmitBtn = Array.from(
      container.querySelectorAll(".md-ui-print-dialog button")
    ).find((btn) => btn.textContent?.includes("调用系统打印"));
    expect(webSubmitBtn).not.toBeNull();

    await act(async () => {
      (webSubmitBtn as HTMLButtonElement | undefined)?.click();
    });
    await flushUi();
    expect(executeWebDirectPrint).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain("已拉起系统打印（3 页）");

    vi.mocked(executeWebDirectPrint).mockRejectedValueOnce(
      new Error("浏览器阻止打印弹出")
    );
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "p",
          ctrlKey: true,
          cancelable: true
        })
      );
    });
    await flushUi();
    const retryWebSubmitBtn = Array.from(
      container.querySelectorAll(".md-ui-print-dialog button")
    ).find((btn) => btn.textContent?.includes("调用系统打印"));
    await act(async () => {
      (retryWebSubmitBtn as HTMLButtonElement | undefined)?.click();
    });
    await flushUi();
    expect(container.textContent).toContain("浏览器阻止打印弹出");
  });

  it("Desktop 端通过 PrintDialog 加载打印机、参数化投递直连打印并处理无打印机态", async () => {
    const printDocument = vi
      .fn()
      .mockResolvedValueOnce({
        printed: true,
        pageCount: 4,
        echartsErrors: [],
        mermaidErrors: []
      })
      .mockResolvedValueOnce({
        printed: false,
        pageCount: 4,
        echartsErrors: [],
        mermaidErrors: []
      });
    const listPrinters = vi
      .fn()
      .mockResolvedValueOnce([
        {
          name: "HP_LaserJet_M404dn",
          displayName: "办公室激光机 M404dn",
          isDefault: true
        }
      ])
      .mockResolvedValueOnce([]);

    window.morphDocDesktop = {
      platform: "darwin",
      openMarkdown: vi.fn(),
      consumePendingMarkdown: vi.fn(async () => undefined),
      discardPendingMarkdown: vi.fn(),
      onMarkdownOpened: vi.fn(() => () => undefined),
      startNewMarkdown: vi.fn(),
      createNewWindow: vi.fn(),
      resolveWindowClose: vi.fn(),
      onWindowCloseRequested: vi.fn(() => () => undefined),
      setDocumentDirty: vi.fn(async () => undefined),
      openDocumentLink: vi.fn(),
      saveMarkdown: vi.fn(),
      saveMarkdownAs: vi.fn(),
      openThemeDirectory: vi.fn(),
      refreshThemes: vi.fn(),
      renderMarkdown: vi.fn(),
      listThemes: vi.fn(),
      getThemeCss: vi.fn(),
      generatePdf: vi.fn(),
      listPrinters,
      printDocument,
      savePdf: vi.fn(),
      getDocxCapability: vi.fn(),
      exportDocx: vi.fn()
    };

    await act(async () => {
      root.render(<App />);
    });
    // 等待 useMarkdownRender 250ms 防抖渲染完成，使 previewPayload 就绪
    await flushUi(320);

    const printBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent?.includes("打印")
    );
    await act(async () => {
      printBtn?.click();
    });
    await flushUi();
    expect(listPrinters).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain("办公室激光机 M404dn");

    const desktopSubmitBtn = Array.from(
      container.querySelectorAll(".md-ui-print-dialog button")
    ).find((btn) => btn.textContent?.trim() === "打印");
    expect((desktopSubmitBtn as HTMLButtonElement | undefined)?.disabled).toBe(
      false
    );

    await act(async () => {
      (desktopSubmitBtn as HTMLButtonElement | undefined)?.click();
    });
    await flushUi();
    expect(printDocument).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        deviceName: "HP_LaserJet_M404dn",
        copies: 1,
        silent: true
      })
    );
    expect(container.textContent).toContain("已投递打印作业（4 页）");

    // 无系统打印机时再次打开弹窗，打印按钮应自动禁用并展示友好中文警示
    await act(async () => {
      printBtn?.click();
    });
    await flushUi();
    expect(listPrinters).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("未检测到可用系统打印机");
    const disabledSubmitBtn = Array.from(
      container.querySelectorAll(".md-ui-print-dialog button")
    ).find((btn) => btn.textContent?.trim() === "打印");
    expect((disabledSubmitBtn as HTMLButtonElement | undefined)?.disabled).toBe(
      true
    );
  });

  it("支持拖拽 .md 文件展示全局遮罩并打开文档，非法格式给予友好提示", async () => {
    await act(async () => {
      root.render(<App />);
    });
    await flushUi(320);

    const mdFile = new File(["# 拖入标题\n\n正文内容"], "dropped-doc.md", {
      type: "text/markdown"
    });
    Object.defineProperty(mdFile, "text", {
      value: async () => "# 拖入标题\n\n正文内容"
    });

    const dragEnterEvent = new Event("dragenter", { cancelable: true });
    Object.defineProperty(dragEnterEvent, "dataTransfer", {
      value: { types: ["Files"], items: [{ kind: "file" }] }
    });
    await act(async () => {
      window.dispatchEvent(dragEnterEvent);
    });
    expect(container.querySelector(".md-ui-file-drop-overlay")).not.toBeNull();

    const dropEvent = new Event("drop", { cancelable: true });
    Object.defineProperty(dropEvent, "dataTransfer", {
      value: { types: ["Files"], files: [mdFile] }
    });
    await act(async () => {
      window.dispatchEvent(dropEvent);
    });
    await flushUi();

    expect(container.querySelector(".md-ui-file-drop-overlay")).toBeNull();
    expect(container.textContent).toContain("dropped-doc.md");

    // 拖入不受支持的文件扩展名应弹出错误提示且不替换当前文档名
    const txtFile = new File(["plain"], "note.txt", { type: "text/plain" });
    const badDropEvent = new Event("drop", { cancelable: true });
    Object.defineProperty(badDropEvent, "dataTransfer", {
      value: { types: ["Files"], files: [txtFile] }
    });
    await act(async () => {
      window.dispatchEvent(badDropEvent);
    });
    await flushUi();
    expect(container.textContent).toContain("不支持的文件格式");
    expect(container.textContent).toContain("note.txt");
    expect(container.textContent).toContain("dropped-doc.md");
  });

  it("预览 iframe 转发的文件拖拽消息可唤醒全局遮罩并兜底打开 Markdown", async () => {
    await act(async () => {
      root.render(<App />);
    });
    await flushUi(320);

    const frame = container.querySelector<HTMLIFrameElement>(
      'iframe[title="文档内容预览"]'
    );
    expect(frame?.contentWindow).not.toBeNull();

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: window.location.origin,
          source: frame?.contentWindow ?? null,
          data: {
            scope: "morphdoc:paged-preview",
            type: "file-drag-enter",
            itemCount: 2
          }
        })
      );
    });
    expect(container.querySelector(".md-ui-file-drop-overlay")).not.toBeNull();
    expect(
      container
        .querySelector(".md-ui-workspace")
        ?.classList.contains("is-file-dragging")
    ).toBe(true);

    const droppedFromFrame = new File(["# 预览区直拖\n\n成功"], "frame-drop.md", {
      type: "text/markdown"
    });
    Object.defineProperty(droppedFromFrame, "text", {
      value: async () => "# 预览区直拖\n\n成功"
    });
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: window.location.origin,
          source: frame?.contentWindow ?? null,
          data: {
            scope: "morphdoc:paged-preview",
            type: "file-drop",
            files: [droppedFromFrame]
          }
        })
      );
    });
    await flushUi();

    expect(container.querySelector(".md-ui-file-drop-overlay")).toBeNull();
    expect(container.textContent).toContain("frame-drop.md");
  });

  it("支持单向同步滚动开关、悬浮文档大纲、围栏块直达隐藏与条件封面开关", async () => {
    await act(async () => {
      root.render(<App />);
    });
    await flushUi(320);

    // 1. 默认编辑区收起时，墨水柱不显示同步滚动按钮
    expect(
      container.querySelector('button[aria-label="开启源码跟随同步滚动"]')
    ).toBeNull();

    // 2. 非封面主题（typora-github）完全不显示封面开关，且不渲染封面元数据横幅
    expect(container.querySelector(".md-ui-studio-dock__cover-toggle")).toBeNull();
    expect(container.textContent).not.toContain("封面元数据");

    // 3. 切换至支持封面的主题（formal-feasibility）后出现封面开关，切回非封面主题（slate）再度隐藏
    const themeSelectBtn = container.querySelector(
      'button[aria-label="预览主题"]'
    );
    expect(themeSelectBtn).not.toBeNull();
    await act(async () => {
      (themeSelectBtn as HTMLButtonElement | null)?.click();
    });
    await flushUi();
    const feasibilityOption = Array.from(
      container.querySelectorAll('[role="option"]')
    ).find((opt) => opt.textContent?.includes("可研报告"));
    await act(async () => {
      (feasibilityOption as HTMLElement | undefined)?.click();
    });
    await flushUi();
    expect(
      container.querySelector(".md-ui-studio-dock__cover-toggle")
    ).not.toBeNull();

    // 4. 展开编辑区后：显示单向同步滚动按钮（默认未激活）、文档统计底栏、围栏块直达水滴
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "e",
          ctrlKey: true,
          cancelable: true
        })
      );
    });
    await flushUi();

    const syncToggleBtn = container.querySelector(
      'button[aria-label="开启源码跟随同步滚动"]'
    );
    expect(syncToggleBtn).not.toBeNull();
    expect(syncToggleBtn?.getAttribute("aria-pressed")).toBe("false");
    expect(container.querySelector(".editor-footer-stats")).not.toBeNull();

    await act(async () => {
      (syncToggleBtn as HTMLButtonElement | null)?.click();
    });
    expect(
      container
        .querySelector('button[aria-label="关闭源码与预览同步滚动"]')
        ?.getAttribute("aria-pressed")
    ).toBe("true");

    // 5. 示例文档包含 Mermaid/ECharts/公式围栏，围栏块直达水滴显现
    expect(
      container.querySelector('button[aria-label="展开围栏块快捷编辑"]')
    ).not.toBeNull();

    // 6. 打开文档大纲水滴面板，显示标题条目
    const outlineBtn = container.querySelector(
      'button[aria-label="展开文档大纲"]'
    );
    await act(async () => {
      (outlineBtn as HTMLButtonElement | null)?.click();
    });
    expect(
      container.querySelector('button[aria-label="展开悬浮文档大纲"]')
    ).not.toBeNull();

    // 7. 载入无任何可编辑围栏块的纯文本 .md 文件后，围栏块直达水滴自动完全隐藏
    const plainMd = new File(["# 纯文本文档\n\n没有任何围栏。"], "plain.md", {
      type: "text/markdown"
    });
    Object.defineProperty(plainMd, "text", {
      value: async () => "# 纯文本文档\n\n没有任何围栏。"
    });
    const dropEvent = new Event("drop", { cancelable: true });
    Object.defineProperty(dropEvent, "dataTransfer", {
      value: { types: ["Files"], files: [plainMd] }
    });
    await act(async () => {
      window.dispatchEvent(dropEvent);
    });
    await flushUi();
    expect(
      container.querySelector('button[aria-label="展开围栏块快捷编辑"]')
    ).toBeNull();
  });

  it("支持从围栏直达进入工作室写回源码，并响应预览图表右键菜单、高清导出与剪贴板粘贴图片", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: vi.fn(async () => undefined),
        write: vi.fn(async () => undefined)
      }
    });

    await act(async () => {
      root.render(<App />);
    });
    await flushUi(320);

    // 1. 展开编辑区并在格式工具栏打开 Front Matter 封面工作室，应用后写回源码
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "e",
          ctrlKey: true,
          cancelable: true
        })
      );
    });
    await flushUi();

    const formatToggleBtn = container.querySelector(
      'button[aria-label="显示格式工具栏"]'
    );
    await act(async () => {
      (formatToggleBtn as HTMLButtonElement | null)?.click();
    });
    const studioEntryBtn = container.querySelector(
      'button[aria-label="编辑 Front Matter 封面与元数据"]'
    );
    expect(studioEntryBtn).not.toBeNull();
    await act(async () => {
      (studioEntryBtn as HTMLButtonElement | null)?.click();
    });
    await flushUi();

    const studioDialog = container.querySelector(
      '.md-ui-studio-dialog[role="dialog"]'
    );
    expect(studioDialog).not.toBeNull();
    expect(studioDialog?.textContent).toContain("Front Matter");
    const applyBtn = Array.from(
      container.querySelectorAll(".md-ui-studio-dialog button")
    ).find((btn) => btn.textContent?.includes("写回源码"));
    expect(applyBtn).not.toBeUndefined();
    await act(async () => {
      (applyBtn as HTMLButtonElement | undefined)?.click();
    });
    await flushUi();
    expect(container.textContent).toContain("已更新可视化块并同步预览");

    // 2. 模拟预览 iframe 右键点击 Mermaid 图表 -> 弹出菜单 -> 复制 SVG / 高清导出 / 直达工作室
    const frame = container.querySelector<HTMLIFrameElement>(
      'iframe[title="文档内容预览"]'
    );
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: window.location.origin,
          source: frame?.contentWindow ?? null,
          data: {
            scope: "morphdoc:paged-preview",
            type: "media-context-menu",
            kind: "mermaid",
            clientX: 160,
            clientY: 200,
            fenceIndex: 0,
            title: "核心流程图",
            svgMarkup: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240"></svg>'
          }
        })
      );
    });
    await flushUi();

    expect(
      container.querySelector('.md-ui-context-menu[data-media-kind="mermaid"]')
    ).not.toBeNull();

    // 触发另存为高清图片弹窗并调用 Web BFF /api/render/mermaid
    const saveAsItem = Array.from(
      container.querySelectorAll('.md-ui-context-menu [role="menuitem"]')
    ).find((item) => item.textContent?.includes("另存为高清图片"));
    await act(async () => {
      (saveAsItem as HTMLElement | undefined)?.click();
    });
    await flushUi();
    expect(container.querySelector(".md-ui-asset-export")).not.toBeNull();

    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined
    );
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:asset");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);

    const exportSubmitBtn = Array.from(
      container.querySelectorAll(".md-ui-asset-export button")
    ).find((btn) => btn.textContent?.trim() === "导出图片");
    await act(async () => {
      (exportSubmitBtn as HTMLButtonElement | undefined)?.click();
    });
    await flushUi();
    expect(renderMermaidAsset).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain("图片已导出");

    // 3. 再次右键触发「在工作室中编辑此图表」直达 Mermaid 工作室
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: window.location.origin,
          source: frame?.contentWindow ?? null,
          data: {
            scope: "morphdoc:paged-preview",
            type: "media-context-menu",
            kind: "mermaid",
            clientX: 180,
            clientY: 210,
            fenceIndex: 0,
            svgMarkup: '<svg xmlns="http://www.w3.org/2000/svg"></svg>'
          }
        })
      );
    });
    await flushUi();
    const editInStudioBtn = Array.from(
      container.querySelectorAll('.md-ui-context-menu [role="menuitem"]')
    ).find((item) => item.textContent?.includes("在工作室中编辑此图表"));
    await act(async () => {
      (editInStudioBtn as HTMLElement | undefined)?.click();
    });
    await flushUi();
    const mermaidStudioDialog = container.querySelector(
      '.md-ui-studio-dialog[role="dialog"]'
    );
    expect(mermaidStudioDialog).not.toBeNull();
    expect(mermaidStudioDialog?.textContent).toContain("Mermaid");

    const closeStudioBtn = container.querySelector(
      '.md-ui-studio-dialog button[aria-label="关闭工作室弹窗"]'
    );
    await act(async () => {
      (closeStudioBtn as HTMLButtonElement | null)?.click();
    });
    await flushUi();

    // 4. 在编辑器粘贴 PNG 图片文件，插入 ./pasted-images/... 相对引用并更新状态栏
    const editorSurface = container.querySelector(".cm-content");
    expect(editorSurface).not.toBeNull();
    const pastedPng = new File(
      [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])],
      "clipboard-shot.png",
      { type: "image/png" }
    );
    Object.defineProperty(pastedPng, "arrayBuffer", {
      value: async () => new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]).buffer
    });
    const pasteEvent = new Event("paste", {
      bubbles: true,
      cancelable: true
    });
    Object.defineProperty(pasteEvent, "clipboardData", {
      value: {
        items: [
          {
            kind: "file",
            type: "image/png",
            getAsFile: () => pastedPng
          }
        ],
        files: [pastedPng]
      }
    });
    await act(async () => {
      editorSurface?.dispatchEvent(pasteEvent);
    });
    await flushUi();
    expect(container.textContent).toContain("pasted-images/image-");
  });
});
