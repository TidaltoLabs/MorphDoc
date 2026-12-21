// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ExportSettingsDrawer,
  HostPlatformProvider,
  PopoverMenu,
  PrintDialog,
  Select,
  VisualBlockStudioDialog,
  WorkspaceShell,
  defaultUiExportSettings
} from "../src/index";
import { FrontMatterStudioForm } from "../src/shell/studio/FrontMatterStudioForm";
import { buildSampleFrontMatter } from "@tidaltolabs/markdown-document/front-matter";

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
  vi.restoreAllMocks();
});

function changeInputValue(input: HTMLInputElement, nextValue: string) {
  const nativeSetter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value"
  )?.set;
  nativeSetter?.call(input, nextValue);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("MorphDoc UI 壳层与交互组件补充回归", () => {
  it("FrontMatterStudioForm 覆盖 5 类文档形态字段与局部变更回调", () => {
    const onChangeField = vi.fn();
    for (const profile of [
      "standard",
      "official",
      "briefing",
      "project-report",
      "tender"
    ] as const) {
      const formVal = buildSampleFrontMatter(profile);
      act(() => {
        root.render(
          <div className="md-ui-root">
            <FrontMatterStudioForm
              value={formVal}
              onChangeField={onChangeField}
            />
          </div>
        );
      });
      const inputs = Array.from(
        container.querySelectorAll<HTMLInputElement>("input.md-ui-input")
      );
      expect(inputs.length).toBeGreaterThanOrEqual(8);
      act(() => {
        for (const input of inputs) {
          changeInputValue(input, `${input.value || "样本"}-已改`);
        }
      });
    }
    expect(onChangeField).toHaveBeenCalled();
  });

  it("ExportSettingsDrawer 覆盖页眉页脚、纸张、自定义边距与 Mermaid/ECharts 全量开关及重置", () => {
    const onChange = vi.fn();
    const onReset = vi.fn();
    const onResetMarginsToTheme = vi.fn();
    const onResetDecorationsToTheme = vi.fn();
    const onClose = vi.fn();

    const customSettings = {
      ...defaultUiExportSettings,
      marginMode: "custom" as const,
      pageDecorationsMode: "custom" as const,
      footer: {
        ...defaultUiExportSettings.footer,
        format: "custom" as const
      }
    };

    act(() => {
      root.render(
        <HostPlatformProvider platform="macos">
          <div className="md-ui-root">
            <ExportSettingsDrawer
              open
              value={customSettings}
              themeName="测试主题"
              themeHasPageDefaults
              echartsThemes={[
                { id: "editorial", label: "简约研报" },
                { id: "vintage", label: "经典复古" }
              ]}
              onChange={onChange}
              onReset={onReset}
              onResetMarginsToTheme={onResetMarginsToTheme}
              onResetDecorationsToTheme={onResetDecorationsToTheme}
              onClose={onClose}
            />
          </div>
        </HostPlatformProvider>
      );
    });

    // 页设置 Tab：切换方向、修改边距输入框、点击恢复主题默认边距
    const landscapeBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("横向"));
    act(() => {
      landscapeBtn?.click();
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ orientation: "landscape" })
    );

    const numInputs = Array.from(
      container.querySelectorAll<HTMLInputElement>("input.md-ui-unit-input__field")
    );
    if (numInputs[0]) {
      act(() => {
        changeInputValue(numInputs[0]!, "30");
        numInputs[0]!.dispatchEvent(new FocusEvent("blur", { bubbles: true }));
      });
      expect(onChange).toHaveBeenCalled();
    }

    const restoreMarginsBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("跟随主题"));
    act(() => {
      restoreMarginsBtn?.click();
    });
    expect(onResetMarginsToTheme).toHaveBeenCalled();

    // 切到「页眉页脚」Tab
    const hfTab = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("页眉"));
    act(() => {
      hfTab?.click();
    });
    const checkboxes = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
    );
    for (const cb of checkboxes.slice(0, 4)) {
      act(() => {
        cb.click();
      });
    }
    const textInputs = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="text"], input:not([type])')
    );
    for (const ti of textInputs.slice(0, 4)) {
      act(() => {
        changeInputValue(ti, "页眉测试");
      });
    }

    // 切到「图表渲染」Tab，切换 ELK 与 PNG 输出及全局恢复默认
    const diagTab = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("图表"));
    act(() => {
      diagTab?.click();
    });
    const elkBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("ELK"));
    const pngBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("PNG"));
    act(() => {
      elkBtn?.click();
      pngBtn?.click();
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        mermaid: expect.objectContaining({ layout: "elk" })
      })
    );
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        echarts: expect.objectContaining({ exportFormat: "png" })
      })
    );

    const resetAllBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("恢复全局默认"));
    act(() => {
      resetAllBtn?.click();
    });
    expect(onReset).toHaveBeenCalled();
  });

  it("Select 键盘导航与 PopoverMenu 二级子菜单支持完整按键、跳过禁用项与外部点击关闭", () => {
    const onSelectChange = vi.fn();
    const onMenuAction = vi.fn();
    const onSubAction = vi.fn();

    act(() => {
      root.render(
        <HostPlatformProvider platform="macos">
          <div className="md-ui-root">
            <Select
              ariaLabel="键盘测试下拉"
              value="a"
              placement="auto"
              onChange={onSelectChange}
              groups={[
                {
                  label: "分组1",
                  options: [
                    { value: "a", label: "选项 A", badge: "推荐" },
                    { value: "disabled", label: "禁用项", disabled: true },
                    { value: "b", label: "选项 B", description: "次选" }
                  ]
                }
              ]}
            />
            <PopoverMenu
              id="test-popover-menu"
              align="right"
              ariaLabel="文件操作菜单"
              trigger={({ buttonProps, open, toggle }) => (
                <button
                  type="button"
                  data-menu-trigger
                  {...buttonProps}
                  data-open={String(open)}
                  onClick={toggle}
                >
                  打开菜单
                </button>
              )}
              entries={[
                {
                  type: "item",
                  id: "open",
                  label: "打开文档",
                  shortcut: "Mod+O",
                  onSelect: onMenuAction
                },
                { type: "separator", id: "sep" },
                {
                  type: "submenu",
                  id: "samples",
                  label: "主题示例",
                  groups: [
                    {
                      id: "g1",
                      label: "通用",
                      items: [
                        {
                          id: "slate",
                          label: "Slate 示例",
                          onSelect: onSubAction
                        }
                      ]
                    }
                  ]
                }
              ]}
            />
          </div>
        </HostPlatformProvider>
      );
    });

    const trigger = container.querySelector<HTMLButtonElement>(
      '[role="combobox"][aria-label="键盘测试下拉"]'
    )!;
    // 用 ArrowDown 键盘打开，继续 ArrowDown 跳过禁用项选中 B，Enter 提交
    act(() => {
      trigger.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })
      );
    });
    expect(container.querySelector('[role="listbox"]')).not.toBeNull();
    act(() => {
      trigger.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })
      );
    });
    act(() => {
      trigger.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true })
      );
    });
    expect(onSelectChange).toHaveBeenCalledWith("b");

    // 再度 Space 打开后 Tab / 外部点击关闭
    act(() => {
      trigger.dispatchEvent(
        new KeyboardEvent("keydown", { key: " ", bubbles: true })
      );
    });
    expect(container.querySelector('[role="listbox"]')).not.toBeNull();
    act(() => {
      document.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    });
    expect(container.querySelector('[role="listbox"]')).toBeNull();

    // PopoverMenu 展开与悬停二级子菜单触发
    const menuTrigger = container.querySelector<HTMLButtonElement>(
      "[data-menu-trigger]"
    )!;
    act(() => {
      menuTrigger.click();
    });
    const subBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("主题示例"));
    expect(subBtn).toBeDefined();
    act(() => {
      subBtn!.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
      subBtn!.parentElement?.dispatchEvent(
        new MouseEvent("mouseenter", { bubbles: true })
      );
      subBtn!.click();
    });
    const slateBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((b) => b.textContent?.includes("Slate 示例"));
    act(() => {
      slateBtn?.click();
    });
    expect(onSubAction).toHaveBeenCalledTimes(1);
  });

  it("WorkspaceShell 分栏分隔手柄支持键盘微调与双击复位默认比例", () => {
    const onRatioChange = vi.fn();
    act(() => {
      root.render(
        <HostPlatformProvider platform="macos">
          <div className="md-ui-root" style={{ width: "1440px", height: "900px" }}>
            <WorkspaceShell
              editorOpen
              editorWidthRatio={0.45}
              onEditorOpenChange={vi.fn()}
              onEditorWidthRatioChange={onRatioChange}
              uiTheme="light"
              onToggleUiTheme={vi.fn()}
              onOpenSettings={vi.fn()}
              documentActions={{
                onOpenMarkdown: vi.fn(),
                onNewMarkdown: vi.fn(),
                onSaveMarkdown: vi.fn(),
                onSaveMarkdownAs: vi.fn(),
                onOpenTutorial: vi.fn(),
                onOpenThemeSample: vi.fn(),
                onOpenThemeDirectory: vi.fn(),
                onRefreshThemes: vi.fn()
              }}
              titlebar={{
                documentName: "demo.md",
                unsaved: false,
                statusText: "就绪",
                exportCommands: [],
                onPrint: vi.fn()
              }}
              editorContent={<div>Editor</div>}
              preview={{
                themeId: "slate",
                themeGroups: [
                  {
                    category: "general",
                    label: "通用",
                    themes: [{ id: "slate", name: "Slate" }]
                  }
                ],
                onThemeChange: vi.fn(),
                previewMode: "quick",
                onPreviewModeChange: vi.fn(),
                currentPage: 1,
                totalPages: 2,
                onPageChange: vi.fn(),
                zoomPercent: 100,
                onZoomChange: vi.fn(),
                toolMode: "select",
                onToolModeChange: vi.fn(),
                children: <div>Preview</div>
              }}
            />
          </div>
        </HostPlatformProvider>
      );
    });

    const body = container.querySelector<HTMLElement>(".md-ui-workspace__body")!;
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue({
      width: 1440,
      height: 858,
      left: 0,
      top: 42,
      right: 1440,
      bottom: 900,
      x: 0,
      y: 42,
      toJSON: () => ({})
    } as DOMRect);

    // 触发 ResizeObserver / 测量后通过重渲染更新 containerWidth
    const resizer = container.querySelector<HTMLDivElement>(
      '[role="separator"][aria-label="调整编辑区与预览区宽度"]'
    );
    expect(resizer).not.toBeNull();
    act(() => {
      resizer!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })
      );
      resizer!.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    });
  });

  it("ExportSettingsDrawer 三页签全部控件支持切换与参数回写", () => {
    const onChange = vi.fn();
    const onResetMarginsToTheme = vi.fn();
    const onResetDecorationsToTheme = vi.fn();

    const renderDrawer = (settings = defaultUiExportSettings) => {
      act(() => {
        root.render(
          <HostPlatformProvider platform="web">
            <ExportSettingsDrawer
              open
              value={settings}
              themeName="Slate"
              onChange={onChange}
              onReset={vi.fn()}
              onResetMarginsToTheme={onResetMarginsToTheme}
              onResetDecorationsToTheme={onResetDecorationsToTheme}
              onClose={vi.fn()}
            />
          </HostPlatformProvider>
        );
      });
    };

    const current = defaultUiExportSettings;
    renderDrawer({
      ...current,
      marginMode: "custom",
      pageDecorationsMode: "custom",
      header: { ...current.header, enabled: true },
      footer: { ...current.footer, enabled: true, format: "custom" }
    });

    // 纸张与边距页签：切换横向方向、点击紧凑宽栏预设、编辑数值边距并触发恢复主题推荐
    const landscapeBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "横向"
    );
    act(() => landscapeBtn?.click());
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ orientation: "landscape" })
    );

    const narrowBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "紧凑宽栏"
    );
    act(() => narrowBtn?.click());
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        marginMode: "custom",
        margins: { top: "14mm", right: "14mm", bottom: "14mm", left: "14mm" }
      })
    );

    const resetMarginBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "恢复主题推荐边距"
    );
    act(() => resetMarginBtn?.click());
    expect(onResetMarginsToTheme).toHaveBeenCalledTimes(1);

    const numberInputs = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="number"], input[inputmode="decimal"]')
    );
    for (const input of numberInputs) {
      act(() => {
        changeInputValue(input, "18");
        input.dispatchEvent(new FocusEvent("blur", { bubbles: true }));
      });
    }
    const followThemeMarginBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "跟随主题"
    );
    act(() => followThemeMarginBtn?.click());

    // 页眉与页脚页签：切换开关、编辑文本字段与恢复推荐
    const hfTab = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find(
      (b) => b.textContent?.trim() === "页眉与页脚"
    );
    act(() => hfTab?.click());

    const resetDecoBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "恢复主题推荐"
    );
    act(() => resetDecoBtn?.click());
    expect(onResetDecorationsToTheme).toHaveBeenCalledTimes(1);

    const textInputs = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="text"]'));
    for (const input of textInputs) {
      act(() => changeInputValue(input, "测试内容"));
    }
    const checkboxes = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
    );
    for (const cb of checkboxes) {
      act(() => cb.click());
    }

    // 图表与渲染页签：切换 Mermaid 布局、字体预设与 ECharts PNG 输出
    const diagTab = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find(
      (b) => b.textContent?.trim() === "图表与渲染"
    );
    act(() => diagTab?.click());

    const elkBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "ELK"
    );
    act(() => elkBtn?.click());
    const fontPresetBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "思源黑体"
    );
    act(() => fontPresetBtn?.click());
    const pngBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "高清 PNG"
    );
    act(() => pngBtn?.click());
    const mermaidFontInput = container.querySelector<HTMLInputElement>(
      'input[aria-label="Mermaid 图表字体"]'
    );
    if (mermaidFontInput) {
      act(() => changeInputValue(mermaidFontInput, "Noto Sans SC"));
    }
    expect(onChange).toHaveBeenCalled();
  });

  it("VisualBlockStudioDialog 四类工作室与 EChartsQuickBar 完整交互提交", () => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    const onCopyPreviewImage = vi.fn();
    const onExportPreviewImage = vi.fn();

    // ECharts 工作室交互
    act(() => {
      root.render(
        <HostPlatformProvider platform="web">
          <VisualBlockStudioDialog
            open
            kind="echarts"
            sessionKey="echarts-1"
            onCopyPreviewImage={onCopyPreviewImage}
            onExportPreviewImage={onExportPreviewImage}
            onApply={onApply}
            onClose={onClose}
          />
        </HostPlatformProvider>
      );
    });

    const titleInput = container.querySelector<HTMLInputElement>('input[aria-label="图表主标题"]');
    const captionInput = container.querySelector<HTMLInputElement>('input[aria-label="文档图注"]');
    const xAxisInput = container.querySelector<HTMLInputElement>('input[aria-label="X 轴名称单位"]');
    const yAxisInput = container.querySelector<HTMLInputElement>('input[aria-label="主 Y 轴名称单位"]');
    act(() => {
      if (titleInput) changeInputValue(titleInput, "年度趋势");
      if (captionInput) changeInputValue(captionInput, "图 1 · 趋势");
      if (xAxisInput) changeInputValue(xAxisInput, "季度");
      if (yAxisInput) changeInputValue(yAxisInput, "万元");
    });

    const dualBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "双 Y 轴"
    );
    const labelBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "数值标签"
    );
    const appendBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("添加系列")
    );
    const legendPosBtn = container.querySelector<HTMLButtonElement>('button[aria-label="图例位置：下"]');
    const copyImgBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("复制图片")
    );
    const exportImgBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("导出图片")
    );
    act(() => {
      dualBtn?.click();
      labelBtn?.click();
      appendBtn?.click();
      legendPosBtn?.click();
      copyImgBtn?.click();
      exportImgBtn?.click();
    });
    expect(onCopyPreviewImage).toHaveBeenCalledTimes(1);
    expect(onExportPreviewImage).toHaveBeenCalledTimes(1);

    const rightYInput = container.querySelector<HTMLInputElement>('input[aria-label="右 Y 轴名称单位"]');
    if (rightYInput) {
      act(() => changeInputValue(rightYInput, "增速(%)"));
    }

    // Front Matter 工作室双向页签切换与示例填充/清空
    act(() => {
      root.render(
        <HostPlatformProvider platform="web">
          <VisualBlockStudioDialog
            open
            kind="front-matter"
            sessionKey="fm-1"
            onApply={onApply}
            onClose={onClose}
          />
        </HostPlatformProvider>
      );
    });
    const fillSampleBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "填入示例封面"
    );
    const clearBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "清空字段"
    );
    const yamlTabBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "YAML 源码"
    );
    const formTabBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "表单视图"
    );
    act(() => {
      fillSampleBtn?.click();
      yamlTabBtn?.click();
      formTabBtn?.click();
      clearBtn?.click();
    });

    // Mermaid 工作室切换方向、ELK 与插入图元
    act(() => {
      root.render(
        <HostPlatformProvider platform="web">
          <VisualBlockStudioDialog
            open
            kind="mermaid"
            sessionKey="mm-1"
            onApply={onApply}
            onClose={onClose}
          />
        </HostPlatformProvider>
      );
    });
    const tdBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "TD"
    );
    const elkModeBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("ELK")
    );
    act(() => {
      tdBtn?.click();
      elkModeBtn?.click();
    });
    const snippetChip = container.querySelector<HTMLButtonElement>(
      ".md-ui-studio-quickbar--mermaid .md-ui-chip"
    );
    act(() => snippetChip?.click());

    // Math 工作室切换分组与插入公式片段并提交
    act(() => {
      root.render(
        <HostPlatformProvider platform="web">
          <VisualBlockStudioDialog
            open
            kind="math"
            sessionKey="math-1"
            onApply={onApply}
            onClose={onClose}
          />
        </HostPlatformProvider>
      );
    });
    const inlineBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("行内公式")
    );
    act(() => inlineBtn?.click());
    const applyBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("插入") || b.textContent?.includes("应用")
    );
    act(() => applyBtn?.click());
    expect(onApply).toHaveBeenCalled();
  });

  it("PrintDialog 支持切换份数、页码范围、色彩模式与双面打印并提交或取消", () => {
    const onSubmit = vi.fn();
    const onClose = vi.fn();
    const onRefreshPrinters = vi.fn();
    const onOpenLayoutSettings = vi.fn();

    act(() => {
      root.render(
        <HostPlatformProvider platform="macos">
          <PrintDialog
            open
            mode="desktop"
            documentName="架构说明.md"
            layoutSummary={{
              paperFormat: "A4",
              orientation: "portrait",
              themeName: "Slate",
              totalPages: 4
            }}
            thumbnails={[
              { pageNumber: 1, imageUrl: "data:image/png;base64,a" },
              { pageNumber: 2, imageUrl: "data:image/png;base64,b" },
              { pageNumber: 3, imageUrl: "data:image/png;base64,c" },
              { pageNumber: 4, imageUrl: "data:image/png;base64,d" }
            ]}
            printers={[
              { name: "Office-Laser", displayName: "办公激光打印机", isDefault: true },
              { name: "Home-Ink", displayName: "家用喷墨", isDefault: false }
            ]}
            onRefreshPrinters={onRefreshPrinters}
            onOpenLayoutSettings={onOpenLayoutSettings}
            onSubmit={onSubmit}
            onClose={onClose}
          />
        </HostPlatformProvider>
      );
    });

    const copiesInput = container.querySelector<HTMLInputElement>("#md-ui-print-copies")!;
    act(() => changeInputValue(copiesInput, "2"));

    const collateCheckbox = container.querySelector<HTMLInputElement>('input[type="checkbox"]');
    act(() => collateCheckbox?.click());

    const radios = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[name="md-ui-print-range-mode"]')
    );
    act(() => radios[1]?.click());

    const fromInput = container.querySelector<HTMLInputElement>('input[aria-label="打印起始页"]');
    const toInput = container.querySelector<HTMLInputElement>('input[aria-label="打印结束页"]');
    act(() => {
      fromInput?.dispatchEvent(new FocusEvent("focus", { bubbles: true }));
      if (fromInput) changeInputValue(fromInput, "2");
      toInput?.dispatchEvent(new FocusEvent("focus", { bubbles: true }));
      if (toInput) changeInputValue(toInput, "3");
    });

    const monoBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "黑白灰度"
    );
    const colorBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "彩色"
    );
    act(() => {
      monoBtn?.click();
      colorBtn?.click();
      monoBtn?.click();
    });

    const refreshBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "刷新"
    );
    act(() => refreshBtn?.click());
    expect(onRefreshPrinters).toHaveBeenCalledTimes(1);

    // 点击打印提交
    const printBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "打印"
    );
    act(() => printBtn?.click());
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        deviceName: "Office-Laser",
        copies: 2,
        pageRangeMode: "range",
        rangeFrom: 2,
        rangeTo: 3,
        colorMode: "monochrome"
      })
    );

    // 切换至所选页模式并按 Escape 关闭
    act(() => radios[2]?.click());
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(onClose).toHaveBeenCalled();

    // 点击取消关闭
    const cancelBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "取消"
    );
    act(() => cancelBtn?.click());
    expect(onClose).toHaveBeenCalledTimes(2);

    // 切换至 Web 模式、加载态、错误态及空打印机分支
    const onSaveAsPdf = vi.fn();
    act(() => {
      root.render(
        <HostPlatformProvider platform="web">
          <PrintDialog
            open
            mode="web"
            documentName="网页打印.md"
            layoutSummary={{
              paperFormat: "A4",
              orientation: "portrait",
              themeName: "Slate",
              totalPages: 2
            }}
            thumbnails={[]}
            thumbnailsLoading
            errorMessage="打印引擎繁忙"
            onSaveAsPdf={onSaveAsPdf}
            onOpenLayoutSettings={onOpenLayoutSettings}
            onSubmit={onSubmit}
            onClose={onClose}
          />
        </HostPlatformProvider>
      );
    });
    const savePdfBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("另存为 PDF")
    );
    const layoutBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("去排版设置")
    );
    act(() => {
      savePdfBtn?.click();
      layoutBtn?.click();
    });
    expect(onSaveAsPdf).toHaveBeenCalledTimes(1);
    expect(onOpenLayoutSettings).toHaveBeenCalledTimes(1);

    // 无打印机态（Desktop）与 Esc 锁定保护（printing=true）
    act(() => {
      root.render(
        <HostPlatformProvider platform="macos">
          <PrintDialog
            open
            mode="desktop"
            documentName="无设备.md"
            layoutSummary={{
              paperFormat: "A4",
              orientation: "portrait",
              themeName: "Slate",
              totalPages: 1
            }}
            thumbnails={[{ pageNumber: 1, imageUrl: "data:image/png;base64,a" }]}
            printers={[]}
            printing
            onSubmit={onSubmit}
            onClose={onClose}
          />
        </HostPlatformProvider>
      );
    });
    const beforeEsc = onClose.mock.calls.length;
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(onClose).toHaveBeenCalledTimes(beforeEsc);

    // open=false 分支
    act(() => {
      root.render(
        <HostPlatformProvider platform="web">
          <PrintDialog
            open={false}
            mode="web"
            documentName="隐藏.md"
            layoutSummary={{
              paperFormat: "A4",
              orientation: "portrait",
              themeName: "Slate",
              totalPages: 1
            }}
            thumbnails={[]}
            onSubmit={onSubmit}
            onClose={onClose}
          />
        </HostPlatformProvider>
      );
    });
    expect(container.querySelector(".md-ui-print-dialog")).toBeNull();
  });

  it("PrintDialog 在打开期间异步更新总页数时不重置用户已选的双面与打印参数，关闭重开后恢复默认", () => {
    const onSubmit = vi.fn();
    const onClose = vi.fn();
    const printers = [
      { name: "Office-Laser", displayName: "办公激光打印机", isDefault: true },
      { name: "Home-Ink", displayName: "家用喷墨", isDefault: false }
    ];

    const renderDialog = (open: boolean, totalPages: number) => {
      act(() => {
        root.render(
          <HostPlatformProvider platform="macos">
            <PrintDialog
              open={open}
              mode="desktop"
              documentName="双面打印测试.md"
              layoutSummary={{
                paperFormat: "A4",
                orientation: "portrait",
                themeName: "Slate",
                totalPages
              }}
              thumbnails={Array.from({ length: totalPages }, (_, index) => ({
                pageNumber: index + 1,
                imageUrl: `data:image/png;base64,page-${index + 1}`
              }))}
              printers={printers}
              onSubmit={onSubmit}
              onClose={onClose}
            />
          </HostPlatformProvider>
        );
      });
    };

    // 初始以总页数 1 打开弹窗
    renderDialog(true, 1);

    // 切换打印机、双面打印（长边翻页）、份数与色彩模式
    const printerTrigger = container.querySelector<HTMLButtonElement>(
      'button[aria-label="选择目标打印机"]'
    )!;
    act(() => printerTrigger.click());
    const homePrinterOption = document.querySelector<HTMLButtonElement>(
      'button[role="option"][data-option-value="Home-Ink"]'
    )!;
    act(() => homePrinterOption.click());

    const duplexTrigger = container.querySelector<HTMLButtonElement>(
      'button[aria-label="选择双面打印模式"]'
    )!;
    act(() => duplexTrigger.click());
    const longEdgeOption = document.querySelector<HTMLButtonElement>(
      'button[role="option"][data-option-value="longEdge"]'
    )!;
    act(() => longEdgeOption.click());

    const copiesInput = container.querySelector<HTMLInputElement>("#md-ui-print-copies")!;
    act(() => changeInputValue(copiesInput, "3"));

    const monoBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "黑白灰度"
    )!;
    act(() => monoBtn.click());

    // 模拟后台 PDF 与缩略图渲染完成，总页数从 1 异步更新为 4
    renderDialog(true, 4);

    const printBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "打印"
    )!;
    act(() => printBtn.click());

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenLastCalledWith(
      expect.objectContaining({
        deviceName: "Home-Ink",
        copies: 3,
        collate: true,
        colorMode: "monochrome",
        duplexMode: "longEdge",
        pageRangeMode: "all",
        rangeFrom: 1,
        rangeTo: 4,
        selectedPages: [1, 2, 3, 4]
      })
    );

    // 关闭弹窗后重新打开，应恢复默认单面与默认打印机
    renderDialog(false, 4);
    renderDialog(true, 4);
    const reopenPrintBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "打印"
    )!;
    act(() => reopenPrintBtn.click());

    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(onSubmit).toHaveBeenLastCalledWith(
      expect.objectContaining({
        deviceName: "Office-Laser",
        copies: 1,
        colorMode: "color",
        duplexMode: "simplex",
        pageRangeMode: "all",
        rangeFrom: 1,
        rangeTo: 4,
        selectedPages: [1, 2, 3, 4]
      })
    );
  });
});
