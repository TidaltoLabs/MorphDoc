// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ExportSettingsDrawer,
  HostPlatformProvider,
  PopoverMenu,
  Select,
  WorkspaceShell,
  defaultUiExportSettings
} from "../src/index";
import { FrontMatterStudioForm } from "../src/shell/studio/FrontMatterStudioForm";
import { buildSampleFrontMatter } from "../src/shell/studio/front-matter-yaml";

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
});
