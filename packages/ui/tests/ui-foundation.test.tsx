import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AppTitlebar,
  AssetExportDialog,
  DocumentOutlinePanel,
  ExportSettingsDrawer,
  FenceBlockActionChip,
  FenceBlockNavigator,
  FileDropOverlay,
  FloatingDropletPanel,
  HostPlatformProvider,
  LiquidRail,
  LogoMark,
  MarkdownTablePopover,
  MarkdownToolbar,
  PreviewMediaContextMenu,
  PreviewStage,
  PrintDialog,
  Select,
  VisualBlockStudioDialog,
  WorkspaceShell,
  appendEChartsSampleSeries,
  buildLiquidRailPath,
  buildLiquidSatelliteBeads,
  buildPrintPageRanges,
  clampContextMenuPosition,
  clampEditorPaneWidth,
  colorTokenGroups,
  computeCenteredScrollLeft,
  defaultUiExportSettings,
  detectDefaultEffectsMode,
  detectMermaidDiagramType,
  fontTokenList,
  formatSelectedPagesSummary,
  formatShortcut,
  getHostCapabilities,
  inspectEChartsYaml,
  logoVariantCatalog,
  parseFrontMatterYaml,
  patchEChartsYaml,
  resolveSubmenuPlacement,
  serializeFrontMatterYaml,
  setMermaidFlowchartDirection,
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

  it("WorkspaceShell 仅在编辑区展开时显示默认关闭的同步滚动开关，并支持大纲卡片与状态栏", () => {
    const onToggleScrollSync = vi.fn();
    const onOutlineOpenChange = vi.fn();
    const onSelectOutlineItem = vi.fn();

    const baseProps = {
      onEditorOpenChange: () => undefined,
      documentActions: {
        onOpenMarkdown: () => undefined,
        onNewMarkdown: () => undefined,
        onSaveMarkdown: () => undefined
      },
      uiTheme: "light" as const,
      onToggleUiTheme: () => undefined,
      onOpenSettings: () => undefined,
      editorContent: <div />,
      editorFooter: <span>120 字 · 12 行</span>,
      onToggleScrollSync,
      onOutlineOpenChange,
      outlineItems: [
        { id: "sec-1", text: "引言", level: 1 as const, pageNumber: 1 },
        { id: "sec-2", text: "架构设计", level: 2 as const, pageNumber: 2 }
      ],
      activeOutlineId: "sec-1",
      onSelectOutlineItem,
      titlebar: {
        documentName: "大纲测试.md",
        unsaved: false,
        statusText: "就绪",
        exportCommands: []
      },
      preview: {
        previewMode: "quick" as const,
        onPreviewModeChange: () => undefined,
        themeId: "slate",
        themeGroups: [],
        onThemeChange: () => undefined,
        currentPage: 1,
        totalPages: 2,
        onPageChange: () => undefined,
        zoomPercent: 100,
        onZoomChange: () => undefined
      }
    };

    act(() => {
      root.render(
        <HostPlatformProvider platform="web">
          <WorkspaceShell {...baseProps} editorOpen={false} outlineOpen={false} />
        </HostPlatformProvider>
      );
    });
    expect(
      container.querySelector('button[aria-label="开启源码跟随同步滚动"]')
    ).toBeNull();
    expect(
      container.querySelector('button[aria-label="展开文档大纲"]')
    ).not.toBeNull();

    act(() => {
      root.render(
        <HostPlatformProvider platform="web">
          <WorkspaceShell
            {...baseProps}
            editorOpen
            scrollSyncEnabled={false}
            outlineOpen
            outlinePinned={false}
          />
        </HostPlatformProvider>
      );
    });

    const syncBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="开启源码跟随同步滚动"]'
    );
    expect(syncBtn).not.toBeNull();
    expect(syncBtn?.getAttribute("aria-pressed")).toBe("false");
    act(() => {
      syncBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onToggleScrollSync).toHaveBeenCalledTimes(1);

    expect(
      container.querySelector(".md-ui-editor-pane__footer")?.textContent
    ).toContain("120 字");

    const dropletBtn = container.querySelector<HTMLButtonElement>(
      "button.md-ui-outline-droplet"
    );
    expect(dropletBtn).not.toBeNull();
    expect(container.querySelector(".md-ui-outline-panel")).toBeNull();

    // 展开左上角水滴胶囊
    act(() => {
      dropletBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const outlineHeading = container.querySelector<HTMLButtonElement>(
      ".md-ui-outline-panel__item.is-level-2"
    );
    expect(outlineHeading?.textContent).toContain("架构设计");
    act(() => {
      outlineHeading?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onSelectOutlineItem).toHaveBeenCalledTimes(1);
    // 非固定状态下点击条目自动回落为左上角水滴胶囊，而非彻底关闭
    expect(onOutlineOpenChange).not.toHaveBeenCalledWith(false);
    expect(container.querySelector("button.md-ui-outline-droplet")).not.toBeNull();
  });

  it("DocumentOutlinePanel 支持 Esc 关闭且空文档给出引导", () => {
    const onClose = vi.fn();
    act(() => {
      root.render(
        <DocumentOutlinePanel
          open
          items={[]}
          pinned
          onSelectItem={() => undefined}
          onClose={onClose}
        />
      );
    });
    expect(container.textContent).toContain("暂无结构化标题");
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ECharts 与 Mermaid 工作室协议纯函数可无损读写图表元素与识别图类型", () => {
    const baseYaml = [
      "version: 1",
      "height: 80mm",
      "theme: editorial",
      "option:",
      "  title:",
      "    text: 原标题",
      "  legend:",
      "    show: true",
      "    top: 8",
      "  xAxis:",
      "    type: category",
      "    name: 季度",
      "    data: [Q1, Q2, Q3, Q4]",
      "  yAxis:",
      "    type: value",
      "    name: 万元",
      "  series:",
      "    - name: 收入",
      "      type: bar",
      "      data: [10, 20, 30, 40]"
    ].join("\n");

    const updated = patchEChartsYaml(baseYaml, {
      titleText: "季度营收",
      caption: "图 1 · 营收总览",
      legendPosition: "bottom",
      xAxisName: "财季",
      yAxisName: "亿元",
      dualYAxis: true,
      yAxisRightName: "增速（%）",
      dataLabelShow: true,
      height: "100mm",
      theme: "tech-blue"
    });
    const inspected = inspectEChartsYaml(updated);
    expect(inspected.titleText).toBe("季度营收");
    expect(inspected.caption).toBe("图 1 · 营收总览");
    expect(inspected.legendPosition).toBe("bottom");
    expect(inspected.xAxisName).toBe("财季");
    expect(inspected.yAxisName).toBe("亿元");
    expect(inspected.dualYAxis).toBe(true);
    expect(inspected.yAxisRightName).toBe("增速（%）");
    expect(inspected.dataLabelShow).toBe(true);
    expect(inspected.height).toBe("100mm");
    expect(inspected.theme).toBe("tech-blue");
    expect(updated).toContain("data: [10, 20, 30, 40]");

    const withMoreSeries = appendEChartsSampleSeries(updated);
    expect(inspectEChartsYaml(withMoreSeries).seriesCount).toBe(2);

    expect(detectMermaidDiagramType("sequenceDiagram\n  A->>B: hi")).toBe("sequenceDiagram");
    expect(detectMermaidDiagramType("classDiagram\n  class A")).toBe("classDiagram");
    expect(detectMermaidDiagramType("stateDiagram-v2\n  [*] --> A")).toBe("stateDiagram-v2");
    expect(detectMermaidDiagramType("gantt\n  title X")).toBe("gantt");
    expect(detectMermaidDiagramType("erDiagram\n  A ||--o{ B : x")).toBe("erDiagram");
    const flipped = setMermaidFlowchartDirection("flowchart LR\n  A --> B", "TD");
    expect(flipped).toContain("flowchart TD");

    // 回归验证：Mermaid 在光标默认处于索引 0 处插入行级图元时，不破坏首行 `erDiagram` 声明
    const mermaidApply = vi.fn();
    act(() => {
      root.render(
        <VisualBlockStudioDialog
          open
          kind="mermaid"
          initialCode={"erDiagram\n    DOCUMENT ||--o{ CHAPTER : has"}
          onApply={mermaidApply}
          onClose={() => undefined}
        />
      );
    });
    const erTextarea = container.querySelector<HTMLTextAreaElement>("textarea.md-ui-studio-dialog__code");
    erTextarea?.setSelectionRange(0, 0);
    const oneToManyBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".md-ui-chip")
    ).find((btn) => btn.textContent?.includes("一对多"));
    expect(oneToManyBtn).not.toBeUndefined();
    act(() => {
      oneToManyBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(erTextarea?.value.startsWith("erDiagram")).toBe(true);
    expect(erTextarea?.value).toContain("DOCUMENT ||--o{ CHAPTER : has");
  });

  it("MarkdownToolbar 保留既有选择符并发射链接/图片与四大工作室入口", () => {
    const onCommand = vi.fn();
    const onOpenStudio = vi.fn();
    act(() => {
      root.render(
        <MarkdownToolbar
          activeCommands={{ bold: true, mermaid: true }}
          onCommand={onCommand}
          onOpenStudio={onOpenStudio}
          onInsertTable={() => undefined}
        />
      );
    });

    expect(container.querySelector("button.command-bold.is-active")).not.toBeNull();
    expect(container.querySelector("button.command-undo")).not.toBeNull();
    expect(container.querySelector("button.command-table")).not.toBeNull();
    expect(container.querySelector('button[aria-label="插入链接"]')).not.toBeNull();
    expect(container.querySelector('button[aria-label="插入图片"]')).not.toBeNull();
    expect(container.querySelector("button.command-front-matter")).not.toBeNull();
    expect(container.querySelector("button.command-math")).not.toBeNull();
    expect(container.querySelector("button.command-echarts")).not.toBeNull();

    const mermaidBtn = container.querySelector<HTMLButtonElement>(
      "button.command-mermaid"
    );
    expect(mermaidBtn?.classList.contains("is-active")).toBe(true);
    act(() => {
      mermaidBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onOpenStudio).toHaveBeenCalledWith("mermaid");
  });

  it("VisualBlockStudioDialog 支持四类工作室、分组工具条与 Front Matter 无损往返", () => {
    const parsed = parseFrontMatterYaml(
      [
        "title: 专项验收",
        "customTag: keep-me",
        "document:",
        "  profile: official",
        "  issuer: 办公室",
        "  number: 文〔2026〕1号",
        "  customNested: stay"
      ].join("\n")
    );
    expect(parsed.profile).toBe("official");
    expect(parsed.officialNumber).toBe("文〔2026〕1号");
    const serialized = serializeFrontMatterYaml(parsed);
    expect(serialized).toContain("customTag: keep-me");
    expect(serialized).toContain("profile: official");
    expect(serialized).toContain("customNested: stay");

    const onApply = vi.fn();
    const onClose = vi.fn();
    act(() => {
      root.render(
        <VisualBlockStudioDialog
          open
          kind="math"
          initialCode="E = mc^2"
          onApply={onApply}
          onClose={onClose}
        />
      );
    });

    const snippetBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".md-ui-chip")
    ).find((btn) => btn.textContent === "分式");
    expect(snippetBtn).not.toBeUndefined();
    act(() => {
      snippetBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    // 切换到「矩阵与环境」分组插入分段函数
    const envTab = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button.md-ui-segmented__item")
    ).find((btn) => btn.textContent?.includes("矩阵与环境"));
    act(() => {
      envTab?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    const casesBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".md-ui-chip")
    ).find((btn) => btn.textContent === "分段函数");
    act(() => {
      casesBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true })
      );
    });
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply.mock.calls[0]?.[0]?.code).toContain("\\frac{a}{b}");
    expect(onApply.mock.calls[0]?.[0]?.code).toContain("\\begin{cases}");

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("DocumentOutlinePanel 取消固定时若指针仍在面板内则保持展开，移出后播放平滑收拢动画", () => {
    vi.useFakeTimers();
    try {
      const renderOutline = (pinned: boolean) => {
        act(() => {
          root.render(
            <DocumentOutlinePanel
              open
              pinned={pinned}
              effects="liquid"
              items={[{ id: "h1", text: "第一章", level: 1, pageNumber: 1 }]}
              onPinnedChange={(nextPinned) => renderOutline(nextPinned)}
              onSelectItem={() => undefined}
              onClose={() => undefined}
            />
          );
        });
      };

      renderOutline(true);
      const anchor = container.querySelector<HTMLElement>(".md-ui-outline-anchor");
      expect(anchor).not.toBeNull();
      act(() => {
        anchor?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
      });

      const unpinBtn = container.querySelector<HTMLButtonElement>(
        'button[aria-label="取消固定大纲"]'
      );
      expect(unpinBtn).not.toBeNull();
      act(() => {
        unpinBtn?.dispatchEvent(
          new MouseEvent("click", { bubbles: true, detail: 1 })
        );
      });

      // 指针仍在展开卡片有效区域内，绝不瞬收，且不进入 collapsing
      const panelAfterUnpin = container.querySelector(".md-ui-outline-panel");
      expect(panelAfterUnpin).not.toBeNull();
      expect(panelAfterUnpin?.classList.contains("is-collapsing")).toBe(false);
      expect(container.querySelector("button.md-ui-outline-droplet")).toBeNull();

      // 指针真正移出后：220ms 触发平滑收拢过渡态，再过 240ms 完全收拢为水滴
      act(() => {
        anchor?.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
      });
      act(() => {
        vi.advanceTimersByTime(230);
      });
      expect(
        container.querySelector(".md-ui-outline-panel")?.classList.contains("is-collapsing")
      ).toBe(true);
      expect(
        container.querySelector(".md-ui-outline-droplet.is-underlay")
      ).not.toBeNull();

      // 收缩动画期间即便再次收到 mouseout，也应严格幂等，不重新延迟退场
      act(() => {
        anchor?.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
      });
      act(() => {
        vi.advanceTimersByTime(260);
      });
      expect(container.querySelector(".md-ui-outline-panel")).toBeNull();
      const settledDroplet = container.querySelector(
        "button.md-ui-outline-droplet"
      );
      expect(settledDroplet).not.toBeNull();
      expect(settledDroplet?.classList.contains("is-initial-enter")).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("primitives.css 与 shell.css 严禁使用暗色后代穿透选择器，保证嵌套主题作用域隔离", () => {
    const primitivesCss = readFileSync(
      resolve(__dirname, "../src/primitives/primitives.css"),
      "utf8"
    );
    const shellCss = readFileSync(
      resolve(__dirname, "../src/shell/shell.css"),
      "utf8"
    );
    const descendantThemeRegex =
      /\.md-ui-root\[data-md-theme="(?:dark|light)"\]\s+\.md-ui-/;
    expect(descendantThemeRegex.test(primitivesCss)).toBe(false);
    expect(descendantThemeRegex.test(shellCss)).toBe(false);
  });

  it("LiquidRail 增删条目时支持连续浮点水柱高度且离场幽灵节点隔离无障碍查询", () => {
    const floatPath = buildLiquidRailPath({
      itemCount: 4.35,
      lobes: [],
      organic: true
    });
    expect(floatPath.startsWith("M ")).toBe(true);
    expect(floatPath.endsWith(" Z")).toBe(true);

    const baseItems = [
      { id: "files", label: "文件", icon: <span>F</span>, ariaLabel: "文件" },
      { id: "editor", label: "源码", icon: <span>E</span>, ariaLabel: "源码" },
      { id: "theme", label: "主题", icon: <span>T</span>, ariaLabel: "主题" }
    ];
    const withSync = [
      baseItems[0]!,
      baseItems[1]!,
      {
        id: "scroll-sync",
        label: "同步滚动",
        icon: <span>S</span>,
        ariaLabel: "开启源码跟随同步滚动"
      },
      baseItems[2]!
    ];

    act(() => {
      root.render(<LiquidRail items={baseItems} uiEffects="liquid" />);
    });
    expect(
      container.querySelector('button[aria-label="开启源码跟随同步滚动"]')
    ).toBeNull();

    // 展开编辑区：新增 scroll-sync
    act(() => {
      root.render(<LiquidRail items={withSync} uiEffects="liquid" />);
    });
    expect(
      container.querySelector('button[aria-label="开启源码跟随同步滚动"]')
    ).not.toBeNull();

    // 收起编辑区：scroll-sync 进入纯视觉离场幽灵槽位，按钮语义已清理
    act(() => {
      root.render(<LiquidRail items={baseItems} uiEffects="liquid" />);
    });
    expect(
      container.querySelector('button[aria-label="开启源码跟随同步滚动"]')
    ).toBeNull();
    expect(
      container.querySelector('.md-ui-liquid-rail__ghost[aria-hidden="true"]')
    ).not.toBeNull();
  });

  it("VisualBlockStudioDialog 从 open=false 切换为四类 studio open=true 再关闭不触发 Hooks 顺序异常", () => {
    const kinds = ["front-matter", "mermaid", "echarts", "math"] as const;
    for (const kind of kinds) {
      act(() => {
        root.render(
          <VisualBlockStudioDialog
            open={false}
            kind={kind}
            onApply={() => undefined}
            onClose={() => undefined}
          />
        );
      });
      expect(container.querySelector(".md-ui-studio-dialog")).toBeNull();

      act(() => {
        root.render(
          <VisualBlockStudioDialog
            open
            kind={kind}
            onApply={() => undefined}
            onClose={() => undefined}
          />
        );
      });
      expect(container.querySelector(".md-ui-studio-dialog")).not.toBeNull();

      act(() => {
        root.render(
          <VisualBlockStudioDialog
            open={false}
            kind={kind}
            onApply={() => undefined}
            onClose={() => undefined}
          />
        );
      });
      expect(container.querySelector(".md-ui-studio-dialog")).toBeNull();
    }
  });

  it("FenceBlockActionChip 支持展示围栏类型行号并响应点击直达工作室", () => {
    const onClick = vi.fn();
    act(() => {
      root.render(
        <FenceBlockActionChip
          kind="echarts"
          lineNumber={42}
          summary="季度指标趋势"
          onClick={onClick}
        />
      );
    });
    const chip = container.querySelector<HTMLButtonElement>(
      'button[data-fence-kind="echarts"]'
    );
    expect(chip).not.toBeNull();
    expect(chip?.textContent).toContain("编辑 ECharts");
    expect(chip?.textContent).toContain("L42");
    act(() => {
      chip?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("FloatingDropletPanel 支持左右锚定及可选关闭按钮控制，且不生成重型 SVG 噪点滤镜", () => {
    vi.useFakeTimers();
    try {
      act(() => {
        root.render(
          <FloatingDropletPanel
            open
            align="right"
            dropletIcon={<span>I</span>}
            dropletLabel="测试"
            badgeCount={3}
            dropletAriaLabel="展开右侧测试水滴"
            panelAriaLabel="右侧测试卡片"
            panelTitle="右侧悬浮卡片"
          >
            {({ requestCollapse }) => (
              <button type="button" onClick={requestCollapse}>
                触发收拢
              </button>
            )}
          </FloatingDropletPanel>
        );
      });

      const trigger = container.querySelector<HTMLButtonElement>(
        'button[aria-label="展开右侧测试水滴"]'
      );
      expect(trigger).not.toBeNull();
      // 验证液态模式下使用纯双层柔晕，不渲染 feTurbulence / feDisplacementMap
      expect(trigger?.querySelector("filter, feTurbulence, feDisplacementMap")).toBeNull();

      act(() => {
        trigger?.click();
      });

      const anchor = container.querySelector(".md-ui-droplet-anchor--right");
      const card = container.querySelector(".md-ui-droplet-card--right");
      expect(anchor).not.toBeNull();
      expect(card).not.toBeNull();
      expect(container.querySelector(".md-ui-droplet-ink-beads--right")).not.toBeNull();
      // 未传 onClose 时不渲染关闭按钮
      expect(container.querySelector('button[aria-label="关闭面板"]')).toBeNull();

      // 点击列表动作后应在 190ms 动画窗口内先置 is-collapsing，并在窗口结束后卸载卡片
      const collapseBtn = Array.from(
        container.querySelectorAll<HTMLButtonElement>("button")
      ).find((b) => b.textContent === "触发收拢");
      act(() => {
        collapseBtn?.click();
      });
      expect(
        container.querySelector(".md-ui-droplet-card--right.is-collapsing")
      ).not.toBeNull();

      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(container.querySelector(".md-ui-droplet-card--right")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("FenceBlockNavigator 在无围栏时自动彻底隐藏，有围栏时呈现右上角水滴且点击直达后平滑收拢", () => {
    vi.useFakeTimers();
    try {
      const onSelectBlock = vi.fn();
      const blocks = [
        {
          id: "b-1",
          kind: "mermaid" as const,
          lineNumber: 15,
          summary: "flowchart LR"
        },
        {
          id: "b-2",
          kind: "echarts" as const,
          lineNumber: 28,
          summary: "营收趋势"
        }
      ];

      // 0 围栏块时完全隐藏
      act(() => {
        root.render(
          <FenceBlockNavigator blocks={[]} onSelectBlock={onSelectBlock} />
        );
      });
      expect(container.innerHTML).toBe("");

      // 渲染围栏水滴（默认收起在右上角）
      const renderNav = (pinned: boolean) => {
        act(() => {
          root.render(
            <FenceBlockNavigator
              blocks={blocks}
              pinned={pinned}
              effects="liquid"
              onPinnedChange={(nextPinned) => renderNav(nextPinned)}
              onSelectBlock={onSelectBlock}
            />
          );
        });
      };

      renderNav(false);
      const trigger = container.querySelector<HTMLButtonElement>(
        "button.md-ui-fence-nav-droplet"
      );
      expect(trigger).not.toBeNull();
      expect(trigger?.textContent).toContain("围栏");
      expect(trigger?.textContent).toContain("2");
      expect(container.querySelector(".md-ui-fence-nav-panel")).toBeNull();

      // 点击水滴展开后点击条目触发直达并播放单次平滑收拢
      act(() => {
        trigger?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      const chartBtn = container.querySelector<HTMLButtonElement>(
        '.md-ui-fence-nav__item[data-fence-kind="echarts"]'
      );
      expect(chartBtn?.textContent).toContain("L28");
      act(() => {
        chartBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onSelectBlock).toHaveBeenCalledWith(blocks[1]);
      expect(
        container.querySelector(".md-ui-fence-nav-panel")?.classList.contains("is-collapsing")
      ).toBe(true);

      act(() => {
        vi.advanceTimersByTime(260);
      });
      expect(container.querySelector(".md-ui-fence-nav-panel")).toBeNull();
      expect(container.querySelector("button.md-ui-fence-nav-droplet")).not.toBeNull();

      // 固定后取消固定若指针仍在区域内则保持展开
      renderNav(true);
      const anchor = container.querySelector<HTMLElement>(".md-ui-fence-nav-anchor");
      act(() => {
        anchor?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
      });
      const unpinBtn = container.querySelector<HTMLButtonElement>(
        'button[aria-label="取消固定围栏块面板"]'
      );
      act(() => {
        unpinBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
      });
      expect(container.querySelector(".md-ui-fence-nav-panel")).not.toBeNull();
      expect(
        container.querySelector(".md-ui-fence-nav-panel")?.classList.contains("is-collapsing")
      ).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("WorkspaceShell 按 editorOpen 与 fenceBlocks 联动展示编辑区右上角围栏水滴", () => {
    const onSelectFenceBlock = vi.fn();
    const fenceBlocks = [
      {
        id: "f-math",
        kind: "math" as const,
        lineNumber: 9,
        summary: "公式块"
      }
    ];
    const shellProps = {
      onEditorOpenChange: () => undefined,
      documentActions: {
        onOpenMarkdown: () => undefined,
        onNewMarkdown: () => undefined,
        onSaveMarkdown: () => undefined
      },
      uiTheme: "light" as const,
      onToggleUiTheme: () => undefined,
      onOpenSettings: () => undefined,
      editorContent: <div>editor</div>,
      onSelectFenceBlock,
      titlebar: {
        documentName: "围栏联动.md",
        unsaved: false,
        statusText: "就绪",
        exportCommands: []
      },
      preview: {
        previewMode: "quick" as const,
        onPreviewModeChange: () => undefined,
        themeId: "slate",
        themeGroups: [],
        onThemeChange: () => undefined,
        currentPage: 1,
        totalPages: 1,
        onPageChange: () => undefined,
        zoomPercent: 100,
        onZoomChange: () => undefined
      }
    };

    // 编辑区关闭时不渲染
    act(() => {
      root.render(<WorkspaceShell {...shellProps} editorOpen={false} fenceBlocks={fenceBlocks} />);
    });
    expect(container.querySelector("button.md-ui-fence-nav-droplet")).toBeNull();

    // 编辑区打开且无围栏时不渲染
    act(() => {
      root.render(<WorkspaceShell {...shellProps} editorOpen fenceBlocks={[]} />);
    });
    expect(container.querySelector("button.md-ui-fence-nav-droplet")).toBeNull();

    // 编辑区打开且有围栏时出现并可直达
    act(() => {
      root.render(<WorkspaceShell {...shellProps} editorOpen fenceBlocks={fenceBlocks} />);
    });
    const droplet = container.querySelector<HTMLButtonElement>(
      "button.md-ui-fence-nav-droplet"
    );
    expect(droplet).not.toBeNull();
    act(() => {
      droplet?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    const itemBtn = container.querySelector<HTMLButtonElement>(".md-ui-fence-nav__item");
    act(() => {
      itemBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onSelectFenceBlock).toHaveBeenCalledWith(fenceBlocks[0]);
  });

  it("VisualBlockStudioDialog 在 renderPreview 对 front-matter 返回 undefined 时回退展示内置封面预览卡", () => {
    act(() => {
      root.render(
        <VisualBlockStudioDialog
          open
          kind="front-matter"
          initialCode={"title: 封面预览回退验收\nsubtitle: 空值安全保护"}
          renderPreview={(ctx) =>
            ctx.kind === "front-matter" ? undefined : <div>custom-preview</div>
          }
          onApply={() => undefined}
          onClose={() => undefined}
        />
      );
    });

    const coverPreview = container.querySelector(".md-ui-studio-cover-preview");
    expect(coverPreview).not.toBeNull();
    expect(coverPreview?.textContent).toContain("封面预览回退验收");
  });

  it("PreviewMediaContextMenu 支持视口边界夹紧、图表与普通图片差异化菜单及 Esc 关闭", () => {
    const clamped = clampContextMenuPosition(1240, 760, 1280, 800, 228, 200);
    expect(clamped.left).toBe(1040);
    expect(clamped.top).toBe(588);

    const onCopyPng = vi.fn();
    const onCopySvg = vi.fn();
    const onSaveAs = vi.fn();
    const onEditInStudio = vi.fn();
    const onClose = vi.fn();

    // 图表类型展示完整 4 项动作
    act(() => {
      root.render(
        <PreviewMediaContextMenu
          open
          x={120}
          y={160}
          target={{ kind: "echarts", title: "营收图表", fenceIndex: 0 }}
          onCopyPng={onCopyPng}
          onCopySvg={onCopySvg}
          onSaveAs={onSaveAs}
          onEditInStudio={onEditInStudio}
          onClose={onClose}
        />
      );
    });
    const chartItems = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".md-ui-context-menu__item")
    );
    expect(chartItems.map((b) => b.textContent?.trim())).toEqual([
      "复制图片（PNG）",
      "复制矢量 SVG",
      "另存为高清图片…",
      "在工作室中编辑此图表"
    ]);

    act(() => {
      chartItems[3]?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onEditInStudio).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);

    // 普通图片只展示复制 PNG 与另存为图片，不展示矢量 SVG 和工作室入口
    onClose.mockClear();
    act(() => {
      root.render(
        <PreviewMediaContextMenu
          open
          x={80}
          y={90}
          target={{ kind: "image", title: "flow.png" }}
          onCopyPng={onCopyPng}
          onCopySvg={onCopySvg}
          onSaveAs={onSaveAs}
          onEditInStudio={onEditInStudio}
          onClose={onClose}
        />
      );
    });
    const imageItems = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".md-ui-context-menu__item")
    );
    expect(imageItems.map((b) => b.textContent?.trim())).toEqual([
      "复制图片（PNG）",
      "另存为图片"
    ]);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("AssetExportDialog 支持 5 档预设联动、JPEG 禁选透明底与表单提交", () => {
    const onExport = vi.fn();
    const onCopyPng = vi.fn();

    act(() => {
      root.render(
        <AssetExportDialog
          open
          mediaKind="mermaid"
          mediaTitle="架构流程"
          initialFileName="arch-flow"
          onExport={onExport}
          onCopyPng={onCopyPng}
          onClose={() => undefined}
        />
      );
    });

    const presetButtons = container.querySelectorAll(".md-ui-asset-preset");
    expect(presetButtons.length).toBe(5);

    // 先选透明底，再切 JPEG，应自动禁选透明底并安全回落 white
    const transparentBtn = container.querySelector<HTMLButtonElement>(
      'button[data-bg-mode="transparent"]'
    );
    act(() => {
      transparentBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(transparentBtn?.getAttribute("aria-pressed")).toBe("true");

    const jpegBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button.md-ui-segmented__item")
    ).find((b) => b.textContent?.includes("JPEG"));
    act(() => {
      jpegBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(transparentBtn?.disabled).toBe(true);
    expect(
      container
        .querySelector<HTMLButtonElement>('button[data-bg-mode="white"]')
        ?.getAttribute("aria-pressed")
    ).toBe("true");

    // 切至印刷 300 DPI（scale=3, padding=32）并改文件名导出
    const printPreset = container.querySelector<HTMLButtonElement>(
      'button[data-preset-id="print-300dpi"]'
    );
    act(() => {
      printPreset?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const exportBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.trim() === "导出图片");
    act(() => {
      exportBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(onExport).toHaveBeenCalledWith(
      expect.objectContaining({
        format: "jpeg",
        preset: "print-300dpi",
        background: "white",
        scale: 3,
        padding: 20,
        fileName: "arch-flow"
      })
    );
  });

  it("VisualBlockStudioDialog 仅在图表类工作室显示预览快捷复制与导出按钮", () => {
    const onCopyPreviewImage = vi.fn();
    const onExportPreviewImage = vi.fn();

    act(() => {
      root.render(
        <VisualBlockStudioDialog
          open
          kind="front-matter"
          onCopyPreviewImage={onCopyPreviewImage}
          onExportPreviewImage={onExportPreviewImage}
          onApply={() => undefined}
          onClose={() => undefined}
        />
      );
    });
    expect(container.querySelector(".md-ui-studio-dialog__pane-actions")?.textContent).not.toContain(
      "导出图片"
    );

    act(() => {
      root.render(
        <VisualBlockStudioDialog
          open
          kind="echarts"
          onCopyPreviewImage={onCopyPreviewImage}
          onExportPreviewImage={onExportPreviewImage}
          onApply={() => undefined}
          onClose={() => undefined}
        />
      );
    });
    const copyBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".md-ui-studio-dialog__pane-actions button")
    ).find((b) => b.textContent?.includes("复制图片"));
    const exportBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".md-ui-studio-dialog__pane-actions button")
    ).find((b) => b.textContent?.includes("导出图片"));
    expect(copyBtn).not.toBeUndefined();
    expect(exportBtn).not.toBeUndefined();

    act(() => {
      copyBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      exportBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onCopyPreviewImage).toHaveBeenCalledTimes(1);
    expect(onExportPreviewImage).toHaveBeenCalledTimes(1);
  });

  it("PreviewStage 底部指挥条按所选主题 supportsCover 能力自动显隐封面开关并响应切换", () => {
    const onCoverEnabledChange = vi.fn();
    const themeGroups = [
      {
        category: "modern",
        label: "现代",
        themes: [{ id: "slate", name: "Slate" }]
      },
      {
        category: "formal",
        label: "政企正式",
        themes: [{ id: "feasibility", name: "可研报告", supportsCover: true }]
      }
    ];

    const renderStage = (themeId: string, coverEnabled: boolean) => {
      act(() => {
        root.render(
          <PreviewStage
            previewMode="quick"
            onPreviewModeChange={vi.fn()}
            themeId={themeId}
            themeGroups={themeGroups}
            onThemeChange={vi.fn()}
            coverEnabled={coverEnabled}
            onCoverEnabledChange={onCoverEnabledChange}
            currentPage={1}
            totalPages={3}
            onPageChange={vi.fn()}
            zoomPercent={100}
            onZoomChange={vi.fn()}
          >
            <div>正文</div>
          </PreviewStage>
        );
      });
    };

    // 普通主题（无 supportsCover）底部不渲染封面开关
    renderStage("slate", true);
    expect(container.querySelector(".md-ui-studio-dock__cover-toggle")).toBeNull();

    // 切至 supportsCover=true 主题：显示「关闭封面页」切换按钮
    renderStage("feasibility", true);
    const closeCoverBtn = container.querySelector<HTMLButtonElement>(
      'button.md-ui-studio-dock__cover-toggle[aria-label="关闭封面页"]'
    );
    expect(closeCoverBtn).not.toBeNull();
    expect(closeCoverBtn?.getAttribute("aria-pressed")).toBe("true");
    act(() => {
      closeCoverBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onCoverEnabledChange).toHaveBeenCalledWith(false);

    // 关闭封面后开关文案变为「开启封面页」且 aria-pressed="false"
    renderStage("feasibility", false);
    const openCoverBtn = container.querySelector<HTMLButtonElement>(
      'button.md-ui-studio-dock__cover-toggle[aria-label="开启封面页"]'
    );
    expect(openCoverBtn).not.toBeNull();
    expect(openCoverBtn?.getAttribute("aria-pressed")).toBe("false");
  });

  it("useModalLayer 在叠加弹窗时仅顶层响应 Esc 与 Mod+Enter 且忽略输入法组合键", () => {
    const onCloseStudio = vi.fn();
    const onApplyStudio = vi.fn();
    const onCloseExport = vi.fn();
    const onConfirmExport = vi.fn();

    act(() => {
      root.render(
        <HostPlatformProvider platform="windows">
          <div className="md-ui-root">
            <VisualBlockStudioDialog
              open
              kind="echarts"
              onApply={onApplyStudio}
              onClose={onCloseStudio}
            />
            <AssetExportDialog
              open
              mediaKind="echarts"
              onExport={onConfirmExport}
              onClose={onCloseExport}
            />
          </div>
        </HostPlatformProvider>
      );
    });

    // Windows 平台快捷键显示为 Ctrl 组合而非 ⌘
    const studioFooterHint = container.querySelector(
      ".md-ui-studio-dialog__shortcut"
    )?.textContent;
    expect(studioFooterHint).toContain("Ctrl");
    expect(studioFooterHint).toContain("Enter");

    // 输入法组合中按 Esc / Ctrl+Enter 不应关闭或触发提交
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          isComposing: true,
          bubbles: true
        })
      );
    });
    expect(onCloseExport).not.toHaveBeenCalled();
    expect(onCloseStudio).not.toHaveBeenCalled();

    // 顶层 AssetExportDialog 打开时：Ctrl+Enter 与 Esc 仅命中顶层，不穿透到底层工作室
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          ctrlKey: true,
          bubbles: true
        })
      );
    });
    expect(onConfirmExport).toHaveBeenCalledTimes(1);
    expect(onApplyStudio).not.toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true
        })
      );
    });
    expect(onCloseExport).toHaveBeenCalledTimes(1);
    expect(onCloseStudio).not.toHaveBeenCalled();
  });

  it("Mermaid/FrontMatter/ECharts YAML 辅助器保持幂等性、转义对称性与未知结构保留", () => {
    // 1. Mermaid 跳过 YAML front-matter 并识别已知与未知图种；重复切换方向不重复插行
    const withFm = "---\ntitle: Demo\n---\npie title Share\n  \"A\" : 40\n";
    expect(detectMermaidDiagramType(withFm)).toBe("unknown");

    const flow = "flowchart LR\n  A --> B";
    const toggledSame = setMermaidFlowchartDirection(flow, "LR");
    expect(toggledSame.match(/flowchart/g)?.length).toBe(1);
    const toggledTd = setMermaidFlowchartDirection(toggledSame, "TD");
    expect(toggledTd).toContain("flowchart TD");
    expect(toggledTd.match(/flowchart/g)?.length).toBe(1);

    // 2. Front Matter 保留未知嵌套块、注释、reversed profile 顺序与反斜杠/换行对称转义
    const rawFm = [
      "# header comment",
      "document:",
      "  profile: feasibility",
      "  customNested:",
      "    deepFlag: true",
      "profile: feasibility",
      'title: "A\\\\B\\nC: \\"D\\""',
      "customPlugin:",
      "  enabled: true"
    ].join("\n");
    const parsedFm = parseFrontMatterYaml(rawFm);
    expect(parsedFm.title).toBe('A\\B\nC: "D"');
    const serializedFm = serializeFrontMatterYaml(parsedFm);
    expect(serializedFm).toContain("customNested:");
    expect(serializedFm).toContain("deepFlag: true");
    expect(serializedFm).toContain("customPlugin:");
    expect(serializedFm).toContain("# header comment");
    expect(parseFrontMatterYaml(serializedFm).title).toBe('A\\B\nC: "D"');

    // 3. ECharts 显式 theme、保留 yAxis min/max、允许清空双轴单位、拒绝 sankey 追加序列、展开流式对象
    const echartsYaml = [
      "theme: document",
      "option:",
      "  title:",
      "    text: 营收趋势",
      "  yAxis:",
      "    - name: 万元",
      "      min: 0",
      "      max: 500",
      "    - name: 增长率",
      "  series:",
      "    - { type: line, name: 营收, data: [10, 20] }"
    ].join("\n");
    const inspected = inspectEChartsYaml(echartsYaml);
    expect(inspected.explicitTheme).toBe("document");
    expect(inspected.theme).toBe("document");
    expect(inspected.canAppendSeries).toBe(true);

    const patched = patchEChartsYaml(echartsYaml, {
      yAxisName: "",
      yAxisRightName: "",
      dataLabelShow: true
    });
    expect(patched).toContain("min: 0");
    expect(patched).toContain("max: 500");
    expect(patched).not.toContain("name: 万元");
    expect(patched).not.toContain("name: 增长率");
    expect(patched).toContain("show: true");

    const sankeyYaml = "option:\n  series:\n    - type: sankey\n      data: []\n";
    expect(inspectEChartsYaml(sankeyYaml).canAppendSeries).toBe(false);
    expect(appendEChartsSampleSeries(sankeyYaml)).toBe(sankeyYaml);
  });

  it("VisualBlockStudioDialog 按 sessionKey 重置草稿、保留空现有块且校验 AssetExportDialog 位图禁用 SVG", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    act(() => {
      root.render(
        <HostPlatformProvider platform="macos">
          <div className="md-ui-root">
            <VisualBlockStudioDialog
              open
              kind="mermaid"
              sessionKey="fence-1"
              editingExistingBlock
              initialCode=""
              onApply={onApply}
              onClose={onClose}
            />
          </div>
        </HostPlatformProvider>
      );
    });

    const textarea = container.querySelector<HTMLTextAreaElement>(
      "textarea.md-ui-studio-dialog__code"
    );
    expect(textarea?.value).toBe("");

    // 切换到新会话 sessionKey 且带有显式 echartsTheme 时应刷新表单与主题选项
    act(() => {
      root.render(
        <HostPlatformProvider platform="macos">
          <div className="md-ui-root">
            <VisualBlockStudioDialog
              open
              kind="echarts"
              sessionKey="fence-2"
              editingExistingBlock
              initialCode={"option:\n  title:\n    text: 自定义\n"}
              initialEChartsTheme="midnight-glass"
              onApply={onApply}
              onClose={onClose}
            />
          </div>
        </HostPlatformProvider>
      );
    });
    expect(
      container.querySelector<HTMLTextAreaElement>(
        "textarea.md-ui-studio-dialog__code"
      )?.value
    ).toContain("text: 自定义");

    // 位图场景 svgSupported=false 应禁用 SVG 按钮并保持当前非 SVG 格式
    const onExport = vi.fn();
    act(() => {
      root.render(
        <HostPlatformProvider platform="macos">
          <div className="md-ui-root">
            <AssetExportDialog
              open
              mediaKind="image"
              svgSupported={false}
              onExport={onExport}
              onClose={onClose}
            />
          </div>
        </HostPlatformProvider>
      );
    });
    const svgBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((btn) => btn.textContent?.includes("SVG"));
    expect(svgBtn?.disabled).toBe(true);
  });

  it("Select Portal 弹出时依据触发器坐标精确定位，不会被视口宽度钳死在左侧", () => {
    const originalInnerWidth = window.innerWidth;
    const originalInnerHeight = window.innerHeight;
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 1440
    });
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 900
    });

    try {
      act(() => {
        root.render(
          <HostPlatformProvider platform="macos">
            <div className="md-ui-root">
              <Select
                ariaLabel="文档形态"
                value="standard"
                popoverMinWidth={180}
                onChange={vi.fn()}
                options={[
                  { value: "standard", label: "标准文档" },
                  { value: "official", label: "红头公文" }
                ]}
              />
            </div>
          </HostPlatformProvider>
        );
      });

      const trigger = container.querySelector<HTMLButtonElement>(
        '[role="combobox"][aria-label="文档形态"]'
      );
      expect(trigger).not.toBeNull();
      vi.spyOn(trigger!, "getBoundingClientRect").mockReturnValue({
        x: 520,
        y: 640,
        left: 520,
        top: 640,
        right: 640,
        bottom: 670,
        width: 120,
        height: 30,
        toJSON: () => ({})
      } as DOMRect);

      act(() => {
        trigger!.click();
      });

      const popover = container.querySelector<HTMLElement>(
        ".md-ui-select__popover.is-portaled"
      );
      expect(popover).not.toBeNull();
      expect(popover?.style.left).toBe("520px");
      expect(popover?.style.minWidth).toBe("180px");
    } finally {
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        value: originalInnerWidth
      });
      Object.defineProperty(window, "innerHeight", {
        configurable: true,
        value: originalInnerHeight
      });
    }
  });
});
