// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App";

vi.mock("../src/application-backend", () => ({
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
  getThemeCss: vi.fn(async () => "#write { color: #1c2022; }")
}));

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

import { executeWebDirectPrint } from "../src/direct-print";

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

  it("Web 端可通过标题栏打印按钮与 Ctrl+P 直接拉起 PDF 引擎打印并显示异常提示", async () => {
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
    expect(container.textContent).toContain("浏览器阻止打印弹出");
  });

  it("Desktop 端通过 DESKTOP_PRINT_DOCUMENT 直连打印并在用户取消时不弹错误", async () => {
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
    expect(printDocument).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain("打印对话已完成（4 页）");

    // 再次点击由桌面返回 printed: false（用户主动取消），不应报错误 Toast
    await act(async () => {
      printBtn?.click();
    });
    expect(printDocument).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("已取消打印");
    expect(container.textContent).not.toContain("打印失败");
  });
});
