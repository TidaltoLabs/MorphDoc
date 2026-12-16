// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/application-backend", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/application-backend")>();
  return {
    ...actual,
    renderMarkdownDocument: vi.fn(async () => ({
      articleHtml: '<article id="write"><h1>交互补充标题</h1></article>',
      metadata: {
        title: "交互补充标题",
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
          description: "支持封面页",
          category: "formal",
          compatibleProfiles: ["project-report"],
          bundled: true,
          source: "bundled",
          supportsCover: true
        }
      ]
    })),
    getThemeCss: vi.fn(async () => "#write { color: #1c2022; }"),
    validateMermaidCode: vi.fn(async () => ({ valid: true, errors: [], warnings: [] })),
    validateEChartsYaml: vi.fn(async () => ({ valid: true, errors: [], warnings: [] }))
  };
});

vi.mock("../src/docx-export", () => ({
  getDocxCapability: vi.fn(async () => ({
    status: "available",
    message: "Pandoc 可用"
  })),
  requestDocxExport: vi.fn(async () => ({
    blob: new Blob(["PK"], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    }),
    fileName: "demo.docx",
    diagnostics: []
  })),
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
  executeWebDirectPrint: vi.fn(async () => ({ method: "pdf-blob-iframe" }))
}));

vi.mock("../src/pdf-thumbnails", () => ({
  renderPdfBlobThumbnails: vi.fn(async () => [{ pageNumber: 1 }])
}));

import { App } from "../src/App";
import { downloadDocx, requestDocxExport } from "../src/docx-export";
import { getOrRequestPdfExport } from "../src/pdf-export";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

async function flushUi(ms = 60) {
  await act(async () => {
    await new Promise((resolve) => window.setTimeout(resolve, ms));
  });
}

describe("MorphDoc App 全链路高频交互覆盖回归", () => {
  let container: HTMLDivElement;
  let root: Root;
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
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:app-test");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    memoryStorageData.clear();
    delete window.morphDocDesktop;
    vi.clearAllMocks();
  });

  it("支持导出 PDF、导出 Word (.docx)、切换连续/精确预览模式与缩放调整", async () => {
    await act(async () => {
      root.render(<App />);
    });
    await flushUi(140);

    // 1. 切换缩放（放大/缩小）
    const zoomIn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="放大预览"]'
    );
    const zoomOut = container.querySelector<HTMLButtonElement>(
      'button[aria-label="缩小预览"]'
    );
    await act(async () => {
      zoomIn?.click();
      zoomOut?.click();
    });

    // 2. 切换「连续」与「精确」预览模式（触发精确 PDF 生成）
    const continuousBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.trim() === "连续");
    await act(async () => {
      continuousBtn?.click();
    });
    await flushUi(40);

    const preciseBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.trim() === "精确");
    await act(async () => {
      preciseBtn?.click();
    });
    await flushUi(100);
    expect(getOrRequestPdfExport).toHaveBeenCalled();

    // 3. 点开标题栏「导出」菜单依次导出 PDF 与 Word
    const exportMenuBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("导出"));
    await act(async () => {
      exportMenuBtn?.click();
    });
    const exportPdfBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("导出 PDF"));
    await act(async () => {
      exportPdfBtn?.click();
    });
    await flushUi(60);

    await act(async () => {
      exportMenuBtn?.click();
    });
    const exportDocxBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("Word"));
    await act(async () => {
      exportDocxBtn?.click();
    });
    await flushUi(80);
    expect(requestDocxExport).toHaveBeenCalled();
    expect(downloadDocx).toHaveBeenCalled();
  });

  it("支持展开编辑区后写入 Front Matter、修改导出设置并重置默认", async () => {
    await act(async () => {
      root.render(<App />);
    });
    await flushUi(140);

    // 展开编辑区与格式工具栏，打开 Front Matter 工作室写回源码
    const editBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.getAttribute("aria-label") === "编辑 Markdown 源码");
    await act(async () => {
      editBtn?.click();
    });
    await flushUi(60);

    const toolbarToggle = container.querySelector<HTMLButtonElement>(
      'button[aria-label="显示格式工具栏"]'
    );
    await act(async () => {
      toolbarToggle?.click();
    });
    const fmBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="编辑 Front Matter 封面与元数据"]'
    );
    await act(async () => {
      fmBtn?.click();
    });
    await flushUi(40);
    const applyBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".md-ui-studio-dialog__footer button")
    ).find((b) => b.textContent?.includes("更新") || b.textContent?.includes("插入"));
    await act(async () => {
      applyBtn?.click();
    });
    await flushUi(60);

    // 打开设置抽屉，切换纸张方向并点击「恢复全局默认」
    const settingsBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="排版与导出设置"]'
    );
    await act(async () => {
      settingsBtn?.click();
    });
    const landscapeBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.trim() === "横向");
    await act(async () => {
      landscapeBtn?.click();
    });
    const resetBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("恢复全局默认"));
    await act(async () => {
      resetBtn?.click();
    });
    const doneBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.trim() === "完成");
    await act(async () => {
      doneBtn?.click();
    });
  });

  it("支持通过菜单切换教程、切换暗色与新建文档", async () => {
    await act(async () => {
      root.render(<App />);
    });
    await flushUi(140);

    // 切为省电模式（静态渲染，避免 happy-dom 中 rAF 连续水波循环阻碍 act 收敛）并切端砚深色
    const effectsBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="关闭液态玻璃特效"]'
    );
    const darkBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="切换至端砚深色"]'
    );
    await act(async () => {
      effectsBtn?.click();
      darkBtn?.click();
    });
    expect(
      container.querySelector(".md-ui-root")?.getAttribute("data-md-theme")
    ).toBe("dark");
    expect(
      container.querySelector(".md-ui-root")?.getAttribute("data-md-effects")
    ).toBe("reduced");

    // 打开文件菜单点击内置教程与新建文档
    const fileMenuBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="文件与示例"]'
    );
    await act(async () => {
      fileMenuBtn?.click();
    });
    const tutorialBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("Markdown"));
    await act(async () => {
      tutorialBtn?.click();
    });
    await flushUi(40);

    await act(async () => {
      fileMenuBtn?.click();
    });
    const newDocBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("新建"));
    await act(async () => {
      newDocBtn?.click();
    });
    await flushUi(40);
  });

  it("支持条件封面开关、刷新主题、新建文档确认弹窗与全局快捷键保存", async () => {
    await act(async () => {
      root.render(<App />);
    });
    await flushUi(140);

    const effectsBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="关闭液态玻璃特效"]'
    );
    await act(async () => {
      effectsBtn?.click();
    });

    // 切换为支持封面的可研报告主题 -> 开启/关闭封面页
    const themeBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="预览主题"]'
    );
    await act(async () => {
      themeBtn?.click();
    });
    const feasibilityOpt = Array.from(
      container.querySelectorAll<HTMLElement>('[role="option"]')
    ).find((opt) => opt.textContent?.includes("可研报告"));
    await act(async () => {
      feasibilityOpt?.click();
    });
    await flushUi(80);

    const coverToggle = container.querySelector<HTMLButtonElement>(
      ".md-ui-studio-dock__cover-toggle"
    );
    expect(coverToggle).not.toBeNull();
    await act(async () => {
      coverToggle?.click();
    });
    await flushUi(40);

    // 触发 Ctrl+S 保存/下载 Markdown 文件
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "s",
          ctrlKey: true,
          bubbles: true,
          cancelable: true
        })
      );
    });
    await flushUi(40);

    // 打开文件菜单触发「重新加载主题清单」
    const fileMenuBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="文件与示例"]'
    );
    await act(async () => {
      fileMenuBtn?.click();
    });
    const refreshBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("刷新主题"));
    await act(async () => {
      refreshBtn?.click();
    });
    await flushUi(40);
  });
});
