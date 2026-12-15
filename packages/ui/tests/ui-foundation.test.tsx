import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AppTitlebar,
  ExportSettingsDrawer,
  FileDropOverlay,
  HostPlatformProvider,
  LogoMark,
  MarkdownTablePopover,
  MarkdownToolbar,
  PreviewStage,
  PrintDialog,
  Select,
  WorkspaceShell,
  buildLiquidRailPath,
  buildLiquidSatelliteBeads,
  buildPrintPageRanges,
  clampEditorPaneWidth,
  colorTokenGroups,
  computeCenteredScrollLeft,
  defaultUiExportSettings,
  detectDefaultEffectsMode,
  fontTokenList,
  formatSelectedPagesSummary,
  formatShortcut,
  getHostCapabilities,
  logoVariantCatalog,
  resolveSubmenuPlacement,
  type UiExportSettings
} from "../src";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

describe("@tidaltolabs/morphdoc-ui 设计系统基础测试", () => {
  it("提供完整的设计令牌与品牌标志形态元数据", () => {
    expect(colorTokenGroups.length).toBe(4);
    expect(fontTokenList.map((item) => item.name)).toEqual([
      "font-display",
      "font-sans",
      "font-mono"
    ]);
    expect(logoVariantCatalog.map((item) => item.id)).toEqual([
      "mark",
      "tile"
    ]);
  });

  it("按平台返回正确的宿主能力与快捷键格式", () => {
    expect(getHostCapabilities("web")).toMatchObject({
      isDesktop: false,
      hasIntegratedTitlebar: false,
      canSaveAs: false
    });
    expect(getHostCapabilities("macos")).toMatchObject({
      isDesktop: true,
      hasIntegratedTitlebar: true,
      shortcutModifier: "⌘",
      canManageLocalThemes: true
    });
    expect(getHostCapabilities("windows")).toMatchObject({
      isDesktop: true,
      hasIntegratedTitlebar: true,
      shortcutModifier: "Ctrl"
    });
    expect(formatShortcut("Mod+Shift+S", "macos")).toBe("⌘⇧S");
    expect(formatShortcut("Mod+Shift+S", "windows")).toBe("Ctrl+Shift+S");
    expect(["liquid", "reduced"]).toContain(detectDefaultEffectsMode());
  });

  it("LogoMark 在小尺寸与明暗载体模式下均正常渲染", () => {
    act(() => {
      root.render(
        <>
          <LogoMark variant="mark" size={16} />
          <LogoMark variant="tile" size={64} surface="light" />
          <LogoMark variant="mark" size={32} tone="mono" />
        </>
      );
    });

    const marks = container.querySelectorAll('[role="img"]');
    expect(marks).toHaveLength(3);
    expect(marks[0]?.getAttribute("data-logo-compact")).toBe("true");
    expect(marks[1]?.getAttribute("data-logo-compact")).toBe("false");
    expect(marks[1]?.getAttribute("data-logo-variant")).toBe("tile");
    expect(marks[2]?.getAttribute("data-logo-tone")).toBe("mono");
  });

  it("AppTitlebar 在 macOS 与 Windows 下分别渲染融合标题栏特征区及打印入口", () => {
    const onToggleEditor = vi.fn();
    const onPrint = vi.fn();
    const baseProps = {
      documentName: "测试文档.md",
      unsaved: true,
      editorOpen: false,
      onToggleEditor,
      onPrint,
      exportCommands: [
        {
          id: "pdf",
          label: "PDF",
          description: "导出 PDF",
          onSelect: vi.fn()
        }
      ]
    };

    act(() => {
      root.render(
        <HostPlatformProvider platform="macos">
          <AppTitlebar {...baseProps} />
        </HostPlatformProvider>
      );
    });

    expect(container.querySelector(".md-ui-titlebar--macos")).not.toBeNull();
    expect(container.querySelector(".md-ui-titlebar__traffic-lights")).not.toBeNull();
    expect(container.querySelector(".md-ui-unsaved-dot")).not.toBeNull();

    const printBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent?.includes("打印")
    );
    act(() => {
      printBtn?.click();
    });
    expect(onPrint).toHaveBeenCalledTimes(1);

    act(() => {
      root.render(
        <HostPlatformProvider platform="windows">
          <AppTitlebar {...baseProps} />
        </HostPlatformProvider>
      );
    });

    expect(container.querySelector(".md-ui-titlebar--windows")).not.toBeNull();
    expect(container.querySelectorAll(".md-ui-win-btn")).toHaveLength(3);

    // 真实 Electron 宿主（simulateWindowControls=false）的行为验证
    act(() => {
      root.render(
        <HostPlatformProvider platform="macos">
          <AppTitlebar {...baseProps} simulateWindowControls={false} />
        </HostPlatformProvider>
      );
    });
    expect(container.querySelector(".md-ui-titlebar__traffic-lights")).not.toBeNull();
    expect(container.querySelector(".md-ui-macos-dots")).toBeNull();

    const onMinimize = vi.fn();
    const onToggleMaximize = vi.fn();
    const onClose = vi.fn();
    act(() => {
      root.render(
        <HostPlatformProvider platform="windows">
          <AppTitlebar
            {...baseProps}
            simulateWindowControls={false}
            windowMaximized
            onWindowMinimize={onMinimize}
            onWindowToggleMaximize={onToggleMaximize}
            onWindowClose={onClose}
          />
        </HostPlatformProvider>
      );
    });

    const restoreBtn = container.querySelector('button[aria-label="还原窗口"]');
    const minBtn = container.querySelector('button[aria-label="最小化"]');
    const closeBtn = container.querySelector('button[aria-label="关闭窗口"]');
    expect(restoreBtn).not.toBeNull();
    act(() => {
      (minBtn as HTMLButtonElement | null)?.click();
      (restoreBtn as HTMLButtonElement | null)?.click();
      (closeBtn as HTMLButtonElement | null)?.click();
    });
    expect(onMinimize).toHaveBeenCalledTimes(1);
    expect(onToggleMaximize).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("WorkspaceShell 默认隐藏编辑区，按需切换后平滑展开，且支持特效开关", () => {
    const onEditorOpenChange = vi.fn();
    const onToggleUiEffects = vi.fn();
    const commonProps = {
      onEditorOpenChange,
      documentActions: {
        onOpenMarkdown: vi.fn(),
        onNewMarkdown: vi.fn(),
        onSaveMarkdown: vi.fn()
      },
      uiTheme: "light" as const,
      onToggleUiTheme: vi.fn(),
      uiEffects: "liquid" as const,
      onToggleUiEffects,
      onOpenSettings: vi.fn(),
      titlebar: {
        documentName: "沉浸测试.md",
        onPrint: vi.fn(),
        exportCommands: [
          { id: "pdf", label: "PDF", description: "PDF", onSelect: vi.fn() }
        ]
      },
      preview: {
        previewMode: "quick" as const,
        onPreviewModeChange: vi.fn(),
        themeId: "slate",
        themeGroups: [
          {
            category: "modern",
            label: "现代",
            themes: [{ id: "slate", name: "Slate 素简" }]
          }
        ],
        onThemeChange: vi.fn(),
        currentPage: 1,
        totalPages: 4,
        onPageChange: vi.fn(),
        zoomPercent: 100,
        onZoomChange: vi.fn(),
        children: <div>预览正文</div>
      },
      editorContent: <textarea defaultValue="源码内容" />
    };

    act(() => {
      root.render(<WorkspaceShell {...commonProps} editorOpen={false} />);
    });
    expect(
      container
        .querySelector(".md-ui-editor-pane")
        ?.getAttribute("data-editor-open")
    ).toBe("false");
    expect(container.querySelector(".md-ui-liquid-rail")).not.toBeNull();
    expect(container.querySelector(".md-ui-liquid-rail__svg")).not.toBeNull();
    expect(container.querySelector(".md-ui-rail-droplet")).toBeNull();
    expect(container.querySelector(".md-ui-studio-dock")).not.toBeNull();

    const effectBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.getAttribute("aria-label") === "关闭液态玻璃特效"
    );
    act(() => {
      effectBtn?.click();
    });
    expect(onToggleUiEffects).toHaveBeenCalledTimes(1);

    act(() => {
      root.render(<WorkspaceShell {...commonProps} editorOpen={true} />);
    });
    expect(
      container
        .querySelector(".md-ui-editor-pane")
        ?.getAttribute("data-editor-open")
    ).toBe("true");
  });

  it("PreviewStage 支持 Ctrl/⌘ + 滚轮与捏合缩放，普通滚轮保持阅读不触发缩放", () => {
    const onZoomChange = vi.fn();
    act(() => {
      root.render(
        <PreviewStage
          previewMode="quick"
          onPreviewModeChange={vi.fn()}
          themeId="slate"
          themeGroups={[
            {
              category: "modern",
              label: "现代",
              themes: [{ id: "slate", name: "Slate 素简" }]
            }
          ]}
          onThemeChange={vi.fn()}
          currentPage={1}
          totalPages={3}
          onPageChange={vi.fn()}
          zoomPercent={100}
          onZoomChange={onZoomChange}
        >
          <div>内容</div>
        </PreviewStage>
      );
    });

    const scrollEl = container.querySelector(".md-ui-preview-stage__scroll");
    expect(scrollEl).not.toBeNull();

    act(() => {
      scrollEl?.dispatchEvent(
        new WheelEvent("wheel", { deltaY: -40, ctrlKey: false, bubbles: true })
      );
    });
    expect(onZoomChange).not.toHaveBeenCalled();

    act(() => {
      const pinchEvent = Object.assign(
        new WheelEvent("wheel", {
          deltaY: -10,
          cancelable: true,
          bubbles: true
        }),
        { ctrlKey: true }
      );
      scrollEl?.dispatchEvent(pinchEvent);
    });
    expect(onZoomChange).toHaveBeenCalledWith(113);
  });

  it("PreviewStage 支持 rawContent、scrollContainerRef、onScroll 与外部 zoomHudTrigger", () => {
    const scrollContainerRef = { current: null as HTMLDivElement | null };
    const onScroll = vi.fn();

    act(() => {
      root.render(
        <PreviewStage
          rawContent
          scrollContainerRef={scrollContainerRef}
          onScroll={onScroll}
          zoomHudTrigger={1}
          previewMode="quick"
          onPreviewModeChange={vi.fn()}
          themeId="slate"
          themeGroups={[]}
          onThemeChange={vi.fn()}
          currentPage={1}
          totalPages={1}
          onPageChange={vi.fn()}
          zoomPercent={125}
          onZoomChange={vi.fn()}
        >
          <div className="custom-paper">外部纸张</div>
        </PreviewStage>
      );
    });

    expect(scrollContainerRef.current).not.toBeNull();
    expect(container.querySelector(".md-ui-paper-sheet")).toBeNull();
    expect(container.querySelector(".custom-paper")).not.toBeNull();
    expect(
      container.querySelector(".md-ui-zoom-hud")?.classList.contains("is-visible")
    ).toBe(true);

    act(() => {
      scrollContainerRef.current?.dispatchEvent(new Event("scroll"));
    });
    expect(onScroll).toHaveBeenCalledTimes(1);
  });

  it("ExportSettingsDrawer 支持分组切换、边距来源与外置单位输入及恢复默认", () => {
    const onReset = vi.fn();
    const onChange = vi.fn();
    const onClose = vi.fn();
    const settings: UiExportSettings = {
      ...defaultUiExportSettings,
      paperFormat: "A4",
      orientation: "portrait"
    };

    act(() => {
      root.render(
        <ExportSettingsDrawer
          open
          value={settings}
          onChange={onChange}
          onReset={onReset}
          onClose={onClose}
        />
      );
    });

    expect(container.textContent).toContain("mm");
    const customMarginBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent === "自定义数值"
    );
    act(() => {
      customMarginBtn?.click();
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ marginMode: "custom" })
    );

    const headerTab = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent === "页眉与页脚"
    );
    act(() => {
      headerTab?.click();
    });
    expect(container.textContent).toContain("页面装饰来源");
    expect(container.textContent).toContain("起始页码");

    const diagramTab = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent === "图表与渲染"
    );
    expect(diagramTab).toBeDefined();

    act(() => {
      diagramTab?.click();
    });
    expect(container.textContent).toContain("Mermaid 流程图");
    expect(container.textContent).toContain("图表主题（全量 11 套内置风格）");

    const resetBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent === "恢复全局默认"
    );
    act(() => {
      resetBtn?.click();
    });
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("自研 Select 支持分组渲染、点选切换与 Esc 关闭", () => {
    const onChange = vi.fn();
    act(() => {
      root.render(
        <Select
          ariaLabel="测试主题选择"
          value="slate"
          onChange={onChange}
          groups={[
            {
              label: "现代",
              options: [{ value: "slate", label: "Slate 素简" }]
            },
            {
              label: "政企",
              options: [
                { value: "feasibility", label: "可研报告", badge: "本地" }
              ]
            }
          ]}
        />
      );
    });

    const trigger = container.querySelector('[role="combobox"]');
    expect(trigger?.textContent).toContain("Slate 素简");

    act(() => {
      (trigger as HTMLButtonElement | null)?.click();
    });
    expect(container.querySelector('[role="listbox"]')).not.toBeNull();
    expect(container.textContent).toContain("本地");

    const targetOpt = Array.from(
      container.querySelectorAll('[role="option"]')
    ).find((opt) => opt.textContent?.includes("可研报告"));
    act(() => {
      (targetOpt as HTMLButtonElement | null)?.click();
    });
    expect(onChange).toHaveBeenCalledWith("feasibility");
    expect(container.querySelector('[role="listbox"]')).toBeNull();
  });

  it("MarkdownTablePopover 支持展开 10x10 网格并按行列触发插入", () => {
    const onInsertTable = vi.fn();
    act(() => {
      root.render(<MarkdownTablePopover onInsertTable={onInsertTable} />);
    });

    const trigger = container.querySelector("button.command-table");
    act(() => {
      (trigger as HTMLButtonElement | null)?.click();
    });

    const cell = container.querySelector('[data-table-size="4x5"]');
    expect(cell).not.toBeNull();
    act(() => {
      (cell as HTMLButtonElement | null)?.click();
    });
    expect(onInsertTable).toHaveBeenCalledWith(4, 5);
    expect(container.querySelector('[role="grid"]')).toBeNull();
  });

  it("buildLiquidRailPath 与 buildLiquidSatelliteBeads 支持有机垂露、降级规整、多珠波纹及双行并发", () => {
    const collapsedOrganic = buildLiquidRailPath({
      itemCount: 5,
      lobes: [],
      organic: true
    });
    expect(collapsedOrganic.startsWith("M ")).toBe(true);
    expect(collapsedOrganic.endsWith(" Z")).toBe(true);
    expect(collapsedOrganic).not.toContain("NaN");
    expect(collapsedOrganic).not.toContain(" C ");
    expect(collapsedOrganic).toContain(" Q ");

    const collapsedReduced = buildLiquidRailPath({
      itemCount: 5,
      lobes: [],
      organic: false
    });
    expect(collapsedReduced.startsWith("M ")).toBe(true);
    expect(collapsedReduced.endsWith(" Z")).toBe(true);
    expect(collapsedReduced).not.toContain("NaN");
    expect(collapsedReduced).not.toContain(" C ");
    expect(collapsedReduced).not.toContain(" Q ");

    // 单行萌芽过渡态与饱满展开水波态
    for (const idx of [0, 2, 4]) {
      const centerY = 8 + 20 + (idx + 0.5) * 42;
      const budding = buildLiquidRailPath({
        itemCount: 5,
        lobes: [
          {
            centerY,
            protrusion: 12,
            targetProtrusion: 76,
            waveTime: 0.4
          }
        ]
      });
      expect(budding.startsWith("M ")).toBe(true);
      expect(budding.endsWith(" Z")).toBe(true);
      expect(budding).not.toContain("NaN");
      expect(budding).toContain(" C ");

      const expanded = buildLiquidRailPath({
        itemCount: 5,
        lobes: [
          {
            centerY,
            protrusion: 76,
            targetProtrusion: 76,
            waveTime: 1.2,
            phaseOffset: idx * 1.37
          }
        ]
      });
      expect(expanded.startsWith("M ")).toBe(true);
      expect(expanded.endsWith(" Z")).toBe(true);
      expect(expanded).not.toContain("NaN");
      expect(expanded).toContain(" C ");
      expect(expanded).toContain(" Q ");
    }

    // 双行并行：第 0 行正在收回同时第 1 行独立向右展开
    const concurrent = buildLiquidRailPath({
      itemCount: 5,
      lobes: [
        { centerY: 49, protrusion: 32, targetProtrusion: 78, waveTime: 0.9 },
        { centerY: 91, protrusion: 66, targetProtrusion: 72, waveTime: 0.9 }
      ]
    });
    expect(concurrent.startsWith("M ")).toBe(true);
    expect(concurrent.endsWith(" Z")).toBe(true);
    expect(concurrent).not.toContain("NaN");
    expect(concurrent.split(" C ").length - 1).toBe(4);

    // 卫星小水珠：液态运行中展开中期应生成 1-2 颗微珠，reduced 降级模式不生成
    const activeBeads = buildLiquidSatelliteBeads([
      { centerY: 49, protrusion: 42, targetProtrusion: 78, waveTime: 0.8 }
    ]);
    expect(activeBeads.length).toBeGreaterThanOrEqual(1);
    expect(activeBeads.length).toBeLessThanOrEqual(2);
    expect(
      buildLiquidSatelliteBeads([
        { centerY: 41, protrusion: 42, targetProtrusion: 78, waveTime: 0 }
      ])
    ).toEqual([]);
  });

  it("clampEditorPaneWidth 严格限制右侧预览区至少保留 40% 宽度且夹紧最小宽度", () => {
    // 1400px 总宽下最多 840px (60%)，右侧至少剩 560px (40%)
    expect(clampEditorPaneWidth(1400, 1100)).toBe(840);
    // 过窄拖入时不得低于 280px
    expect(clampEditorPaneWidth(1400, 120)).toBe(280);
    expect(clampEditorPaneWidth(1400, 560)).toBe(560);
    // 容器过小时优先让步给 >= 40% 预览约束
    expect(clampEditorPaneWidth(400, 320)).toBe(240);
    expect(clampEditorPaneWidth(0, 200)).toBe(280);
  });

  it("buildPrintPageRanges 与 formatSelectedPagesSummary 准确转换范围与非连续所选页", () => {
    expect(
      buildPrintPageRanges(
        {
          pageRangeMode: "all",
          rangeFrom: 1,
          rangeTo: 5,
          selectedPages: []
        },
        5
      )
    ).toEqual([]);

    expect(
      buildPrintPageRanges(
        {
          pageRangeMode: "range",
          rangeFrom: 4,
          rangeTo: 2,
          selectedPages: []
        },
        5
      )
    ).toEqual([{ from: 1, to: 3 }]);

    expect(
      buildPrintPageRanges(
        {
          pageRangeMode: "selected",
          rangeFrom: 1,
          rangeTo: 5,
          selectedPages: [5, 1, 2, 2, 9]
        },
        5
      )
    ).toEqual([
      { from: 0, to: 1 },
      { from: 4, to: 4 }
    ]);

    expect(formatSelectedPagesSummary([5, 1, 2, 3])).toBe("第 1–3、5 页");
    expect(formatSelectedPagesSummary([])).toBe("未选择页面");
  });

  it("PrintDialog 支持无打印机警告禁用打印、缩略图勾选联动、排版跳转与 Web 模式", () => {
    const onSubmit = vi.fn();
    const onSaveAsPdf = vi.fn();
    const onOpenLayoutSettings = vi.fn();
    const onClose = vi.fn();
    const thumbnails = [
      { pageNumber: 1, imageUrl: "data:image/png;base64,AA==" },
      { pageNumber: 2, imageUrl: "data:image/png;base64,AA==" },
      { pageNumber: 3, imageUrl: "data:image/png;base64,AA==" }
    ];

    // 1. Desktop 无系统打印机时：禁用打印按钮并可点击「另存为 PDF」和「去排版设置」
    act(() => {
      root.render(
        <PrintDialog
          open
          mode="desktop"
          documentName="测试.md"
          layoutSummary={{
            paperFormat: "A4",
            orientation: "portrait",
            themeName: "Slate 素简",
            totalPages: 3
          }}
          thumbnails={thumbnails}
          printers={[]}
          onSaveAsPdf={onSaveAsPdf}
          onOpenLayoutSettings={onOpenLayoutSettings}
          onSubmit={onSubmit}
          onClose={onClose}
        />
      );
    });

    expect(container.textContent).toContain("未检测到可用系统打印机");
    expect(container.textContent).not.toContain("横排");
    expect(container.textContent).not.toContain("竖排");
    const desktopPrintBtn = Array.from(
      container.querySelectorAll("button")
    ).find((btn) => btn.textContent?.trim() === "打印");
    expect(desktopPrintBtn?.disabled).toBe(true);

    const savePdfBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent?.includes("另存为 PDF")
    );
    const settingsBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent?.includes("去排版设置")
    );
    act(() => {
      savePdfBtn?.click();
      settingsBtn?.click();
    });
    expect(onSaveAsPdf).toHaveBeenCalledTimes(1);
    expect(onOpenLayoutSettings).toHaveBeenCalledTimes(1);

    // 2. Desktop 有打印机时：点击第 2 页缩略图自动切换到所选页并提交
    act(() => {
      root.render(
        <PrintDialog
          open
          mode="desktop"
          documentName="测试.md"
          layoutSummary={{
            paperFormat: "A4",
            orientation: "portrait",
            themeName: "Slate 素简",
            totalPages: 3
          }}
          thumbnails={thumbnails}
          printers={[
            { name: "Printer_A", displayName: "办公室激光机", isDefault: true }
          ]}
          onSubmit={onSubmit}
          onClose={onClose}
        />
      );
    });

    const page2Thumb = container.querySelector(
      'button[aria-label^="第 2 页"]'
    ) as HTMLButtonElement | null;
    act(() => {
      page2Thumb?.click();
    });
    const activeSubmitBtn = Array.from(
      container.querySelectorAll("button")
    ).find((btn) => btn.textContent?.trim() === "打印");
    expect(activeSubmitBtn?.disabled).toBe(false);
    act(() => {
      activeSubmitBtn?.click();
    });
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        deviceName: "Printer_A",
        pageRangeMode: "selected",
        selectedPages: [2]
      })
    );

    // 3. Web 模式文案展示与直接调用系统打印
    onSubmit.mockClear();
    act(() => {
      root.render(
        <PrintDialog
          open
          mode="web"
          documentName="测试.md"
          layoutSummary={{
            paperFormat: "Letter",
            orientation: "landscape",
            themeName: "GitHub",
            totalPages: 3
          }}
          thumbnails={thumbnails}
          onSubmit={onSubmit}
          onClose={onClose}
        />
      );
    });
    expect(container.textContent).toContain("浏览器系统打印面板");
    const webPrintBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent?.includes("调用系统打印")
    );
    act(() => {
      webPrintBtn?.click();
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("PreviewStage 严格保持纸张设定物理宽度，支持中线居中计算与选择/手型工具隔离", () => {
    expect(computeCenteredScrollLeft(700, 900)).toBe(0);
    expect(computeCenteredScrollLeft(866, 512)).toBe(177);
    expect(computeCenteredScrollLeft(866, 512, 60)).toBe(237);
    expect(computeCenteredScrollLeft(866, 512, 999)).toBe(354);
    expect(computeCenteredScrollLeft(866, 512, -999)).toBe(0);

    act(() => {
      root.render(
        <PreviewStage
          previewMode="quick"
          onPreviewModeChange={vi.fn()}
          themeId="slate"
          themeGroups={[
            {
              category: "modern",
              label: "现代",
              themes: [{ id: "slate", name: "Slate 素简" }]
            }
          ]}
          onThemeChange={vi.fn()}
          currentPage={1}
          totalPages={3}
          onPageChange={vi.fn()}
          zoomPercent={125}
          onZoomChange={vi.fn()}
          paperWidthPx={794}
        >
          <div>固定宽度纸张正文</div>
        </PreviewStage>
      );
    });

    const frame = container.querySelector(
      ".md-ui-paper-sheet-frame"
    ) as HTMLElement | null;
    const sheet = container.querySelector(
      ".md-ui-paper-sheet"
    ) as HTMLElement | null;
    expect(frame?.style.width).toBe("992.5px");
    expect(sheet?.style.getPropertyValue("--md-ui-paper-width")).toBe("794px");
    expect(sheet?.style.transform).toBe("scale(1.25)");

    const scrollNode = container.querySelector(
      ".md-ui-preview-stage__scroll"
    ) as HTMLDivElement;
    const selectBtn = container.querySelector(
      'button[aria-label="选择工具"]'
    ) as HTMLButtonElement | null;
    const handBtn = container.querySelector(
      'button[aria-label="手型工具"]'
    ) as HTMLButtonElement | null;
    expect(selectBtn?.getAttribute("aria-pressed")).toBe("true");
    expect(handBtn?.getAttribute("aria-pressed")).toBe("false");

    // 选择工具下拖拽不触发滚动平移
    scrollNode.scrollLeft = 40;
    scrollNode.scrollTop = 20;
    act(() => {
      scrollNode.dispatchEvent(
        new MouseEvent("pointerdown", {
          bubbles: true,
          button: 0,
          clientX: 200,
          clientY: 150
        })
      );
      scrollNode.dispatchEvent(
        new MouseEvent("pointermove", {
          bubbles: true,
          clientX: 140,
          clientY: 100
        })
      );
      scrollNode.dispatchEvent(
        new MouseEvent("pointerup", { bubbles: true })
      );
    });
    expect(scrollNode.scrollLeft).toBe(40);
    expect(scrollNode.scrollTop).toBe(20);

    // 切换至手型工具后拖拽准确平移
    act(() => {
      handBtn?.click();
    });
    expect(handBtn?.getAttribute("aria-pressed")).toBe("true");
    expect(scrollNode.classList.contains("is-hand-tool")).toBe(true);
    act(() => {
      scrollNode.dispatchEvent(
        new MouseEvent("pointerdown", {
          bubbles: true,
          button: 0,
          clientX: 200,
          clientY: 150
        })
      );
      scrollNode.dispatchEvent(
        new MouseEvent("pointermove", {
          bubbles: true,
          clientX: 160,
          clientY: 120
        })
      );
      scrollNode.dispatchEvent(
        new MouseEvent("pointerup", { bubbles: true })
      );
    });
    expect(scrollNode.scrollLeft).toBe(80);
    expect(scrollNode.scrollTop).toBe(50);

    // 切回选择工具后再次停止拖拽平移
    act(() => {
      selectBtn?.click();
    });
    expect(scrollNode.classList.contains("is-hand-tool")).toBe(false);
    act(() => {
      scrollNode.dispatchEvent(
        new MouseEvent("pointerdown", {
          bubbles: true,
          button: 0,
          clientX: 200,
          clientY: 150
        })
      );
      scrollNode.dispatchEvent(
        new MouseEvent("pointermove", {
          bubbles: true,
          clientX: 100,
          clientY: 80
        })
      );
      scrollNode.dispatchEvent(
        new MouseEvent("pointerup", { bubbles: true })
      );
    });
    expect(scrollNode.scrollLeft).toBe(80);
    expect(scrollNode.scrollTop).toBe(50);
  });

  it("resolveSubmenuPlacement 根据视窗左右与底边可视距离自动翻转二级菜单方向", () => {
    // 左侧窄轨菜单项右侧空间充足时应向右展开
    const fromLeftRail = resolveSubmenuPlacement(
      { left: 60, right: 290, top: 200, bottom: 236 },
      { width: 220, height: 180 },
      { width: 1280, height: 820 },
      "left"
    );
    expect(fromLeftRail.side).toBe("right");
    expect(fromLeftRail.topOffset).toBe(-6);

    // 右侧触发菜单项右侧空间不足时应向左翻转
    const nearRightEdge = resolveSubmenuPlacement(
      { left: 1020, right: 1250, top: 200, bottom: 236 },
      { width: 220, height: 180 },
      { width: 1280, height: 820 },
      "right"
    );
    expect(nearRightEdge.side).toBe("left");

    // 贴近底部溢出时应向上平移修正 topOffset
    const nearBottom = resolveSubmenuPlacement(
      { left: 60, right: 290, top: 700, bottom: 736 },
      { width: 220, height: 220 },
      { width: 1280, height: 820 },
      "right"
    );
    expect(nearBottom.side).toBe("right");
    expect(nearBottom.topOffset).toBeLessThan(-6);
  });

  it("FileDropOverlay 按 open 状态受控渲染并展示提示文字", () => {
    act(() => {
      root.render(<FileDropOverlay open={false} />);
    });
    expect(container.querySelector(".md-ui-file-drop-overlay")).toBeNull();

    act(() => {
      root.render(
        <FileDropOverlay
          open
          fileHint="示例文档.md"
        />
      );
    });
    const overlay = container.querySelector(".md-ui-file-drop-overlay");
    expect(overlay).not.toBeNull();
    expect(overlay?.textContent).toContain("松开鼠标以打开 Markdown 文档");
    expect(overlay?.textContent).toContain("示例文档.md");
  });

  it("MarkdownToolbar 在 WorkspaceShell 折叠容器内通过 Portal 弹出标题与表格浮层且不抢焦点", () => {
    const onCommand = vi.fn();
    const onInsertTable = vi.fn();
    const externalInput = document.createElement("input");
    document.body.appendChild(externalInput);
    externalInput.focus();

    try {
      act(() => {
        root.render(
          <div className="md-ui-root" data-md-theme="light">
            <HostPlatformProvider platform="web">
              <WorkspaceShell
                editorOpen
                onEditorOpenChange={() => undefined}
                documentActions={{
                  onOpenMarkdown: () => undefined,
                  onNewMarkdown: () => undefined,
                  onSaveMarkdown: () => undefined
                }}
                uiTheme="light"
                onToggleUiTheme={() => undefined}
                onOpenSettings={() => undefined}
                editorToolbar={
                  <MarkdownToolbar
                    onCommand={onCommand}
                    onInsertTable={onInsertTable}
                  />
                }
                editorContent={<div />}
                titlebar={{
                  documentName: "测试.md",
                  unsaved: false,
                  statusText: "就绪",
                  exportCommands: []
                }}
                preview={{
                  previewMode: "quick",
                  onPreviewModeChange: () => undefined,
                  themeId: "typora-github",
                  themeGroups: [],
                  onThemeChange: () => undefined,
                  currentPage: 1,
                  totalPages: 1,
                  onPageChange: () => undefined,
                  zoomPercent: 100,
                  onZoomChange: () => undefined
                }}
              />
            </HostPlatformProvider>
          </div>
        );
      });

      const uiRoot = container.querySelector(".md-ui-root");
      const collapseInner = container.querySelector(".md-ui-collapse-box__inner");
      const headingTrigger = container.querySelector<HTMLButtonElement>(
        'button[aria-label="设置标题级别"]'
      );
      expect(headingTrigger).not.toBeNull();

      act(() => {
        headingTrigger?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });

      const listbox = uiRoot?.querySelector<HTMLElement>(
        '[role="listbox"][aria-label="设置标题级别"]'
      );
      expect(listbox).not.toBeNull();
      expect(listbox?.classList.contains("is-portaled")).toBe(true);
      expect(collapseInner?.contains(listbox ?? null)).toBe(false);

      const clearHeadingOption = listbox?.querySelector<HTMLButtonElement>(
        '[data-option-value="heading-0"]'
      );
      expect(clearHeadingOption).not.toBeNull();
      act(() => {
        clearHeadingOption?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onCommand).toHaveBeenCalledWith("heading-0");
      expect(document.activeElement).not.toBe(headingTrigger);

      const tableTrigger = container.querySelector<HTMLButtonElement>(
        "button.command-table"
      );
      act(() => {
        tableTrigger?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });

      const tablePanel = uiRoot?.querySelector<HTMLElement>(
        ".md-ui-table-popover__panel"
      );
      expect(tablePanel).not.toBeNull();
      expect(tablePanel?.classList.contains("is-portaled")).toBe(true);
      expect(collapseInner?.contains(tablePanel ?? null)).toBe(false);

      const cell = tablePanel?.querySelector<HTMLButtonElement>(
        '[data-table-size="3x4"]'
      );
      act(() => {
        cell?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onInsertTable).toHaveBeenCalledWith(3, 4);
      expect(document.activeElement).not.toBe(tableTrigger);
    } finally {
      externalInput.remove();
    }
  });

  it("WorkspaceShell 在 fileDropActive 为真时标记 is-file-dragging 以阻断预览穿透", () => {
    act(() => {
      root.render(
        <HostPlatformProvider platform="web">
          <WorkspaceShell
            fileDropActive
            fileDropHint="example.md"
            onEditorOpenChange={() => undefined}
            documentActions={{
              onOpenMarkdown: () => undefined,
              onNewMarkdown: () => undefined,
              onSaveMarkdown: () => undefined
            }}
            uiTheme="light"
            onToggleUiTheme={() => undefined}
            onOpenSettings={() => undefined}
            editorContent={<div />}
            titlebar={{
              documentName: "测试.md",
              unsaved: false,
              statusText: "就绪",
              exportCommands: []
            }}
            preview={{
              previewMode: "quick",
              onPreviewModeChange: () => undefined,
              themeId: "typora-github",
              themeGroups: [],
              onThemeChange: () => undefined,
              currentPage: 1,
              totalPages: 1,
              onPageChange: () => undefined,
              zoomPercent: 100,
              onZoomChange: () => undefined
            }}
          />
        </HostPlatformProvider>
      );
    });

    const workspace = container.querySelector(".md-ui-workspace");
    expect(workspace?.classList.contains("is-file-dragging")).toBe(true);
    expect(container.querySelector('[data-file-drop-overlay="true"]')).not.toBeNull();
  });
});
