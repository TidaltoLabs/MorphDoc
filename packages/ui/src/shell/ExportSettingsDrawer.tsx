import { useEffect, useState } from "react";
import {
  Button,
  Drawer,
  SegmentedControl,
  Select,
  type SelectOption
} from "../primitives";

export interface UiHeaderSlot {
  enabled: boolean;
  content: string;
}

/** 同构 UI 使用的完整导出设置模型（全面对齐 @tidaltolabs/markdown-document ExportConfig）。 */
export interface UiExportSettings {
  paperFormat: "A4" | "A3" | "A5" | "Letter" | "Legal";
  orientation: "portrait" | "landscape";
  marginMode: "theme" | "custom";
  margins: {
    top: string;
    right: string;
    bottom: string;
    left: string;
  };
  pageDecorationsMode: "theme" | "custom";
  header: {
    enabled: boolean;
    fontFamily: string;
    fontSize: string;
    left: UiHeaderSlot;
    center: UiHeaderSlot;
    right: UiHeaderSlot;
    showOnFirstPage: boolean;
    showDivider: boolean;
  };
  footer: {
    enabled: boolean;
    fontFamily: string;
    fontSize: string;
    format:
      | "page"
      | "page-total"
      | "chinese-page-total"
      | "dash-page"
      | "official-page"
      | "custom";
    alignment: "left" | "center" | "right" | "outer";
    template: string;
    startFrom: number;
    showOnFirstPage: boolean;
    showDivider: boolean;
  };
  mermaid: {
    layout: "dagre" | "elk";
    look: "classic" | "handDrawn" | "neo";
    theme:
      | "default"
      | "base"
      | "dark"
      | "forest"
      | "neutral"
      | "neo"
      | "neo-dark"
      | "redux"
      | "redux-dark"
      | "redux-color"
      | "redux-dark-color";
    fontFamily: string;
  };
  echarts: {
    defaultTheme: string;
    exportFormat: "svg" | "png";
  };
}

export const defaultUiExportSettings: UiExportSettings = {
  paperFormat: "A4",
  orientation: "portrait",
  marginMode: "theme",
  margins: { top: "25mm", right: "22mm", bottom: "25mm", left: "22mm" },
  pageDecorationsMode: "theme",
  header: {
    enabled: true,
    fontFamily: '"PingFang SC", "Microsoft YaHei", sans-serif',
    fontSize: "2.8mm",
    left: { enabled: true, content: "${title}" },
    center: { enabled: false, content: "" },
    right: { enabled: true, content: "预览版" },
    showOnFirstPage: false,
    showDivider: true
  },
  footer: {
    enabled: true,
    fontFamily: '"PingFang SC", "Microsoft YaHei", sans-serif',
    fontSize: "2.8mm",
    format: "chinese-page-total",
    alignment: "center",
    template: "${page} / ${pages}",
    startFrom: 1,
    showOnFirstPage: true,
    showDivider: false
  },
  mermaid: {
    layout: "dagre",
    look: "classic",
    theme: "neutral",
    fontFamily: "Segoe UI, Microsoft YaHei, sans-serif"
  },
  echarts: {
    defaultTheme: "vintage",
    exportFormat: "svg"
  }
};

export type SettingsTabId = "page" | "header-footer" | "diagrams";

export interface ExportSettingsDrawerProps {
  open: boolean;
  value: UiExportSettings;
  themeName?: string | undefined;
  themeHasPageDefaults?: boolean | undefined;
  onChange: (next: UiExportSettings) => void;
  onReset: () => void;
  onResetMarginsToTheme?: (() => void) | undefined;
  onResetDecorationsToTheme?: (() => void) | undefined;
  onClose: () => void;
  echartsThemes?: Array<{ id: string; label: string }> | undefined;
}

const paperFormatOptions: SelectOption[] = [
  { value: "A4", label: "A4（210 × 297 mm）" },
  { value: "A3", label: "A3（297 × 420 mm）" },
  { value: "A5", label: "A5（148 × 210 mm）" },
  { value: "Letter", label: "Letter（215.9 × 279.4 mm）" },
  { value: "Legal", label: "Legal（215.9 × 355.6 mm）" }
];

const pageNumberFormatOptions: SelectOption[] = [
  { value: "page", label: "1" },
  { value: "page-total", label: "1 / 10" },
  { value: "chinese-page-total", label: "第 1 页 / 共 10 页" },
  { value: "dash-page", label: "- 1 -" },
  { value: "official-page", label: "— 1 —（标准公文）" },
  { value: "custom", label: "自定义模板" }
];

const footerAlignmentOptions: SelectOption[] = [
  { value: "left", label: "左侧" },
  { value: "center", label: "居中" },
  { value: "right", label: "右侧" },
  { value: "outer", label: "外侧（奇右偶左）" }
];

const mermaidLookOptions: SelectOption[] = [
  { value: "classic", label: "Classic（经典）" },
  { value: "handDrawn", label: "Hand-drawn（手绘）" },
  { value: "neo", label: "Neo（现代）" }
];

const mermaidThemeOptions: SelectOption[] = [
  { value: "default", label: "Default" },
  { value: "base", label: "Base（可定制基础主题）" },
  { value: "neutral", label: "Neutral" },
  { value: "forest", label: "Forest" },
  { value: "dark", label: "Dark" },
  { value: "neo", label: "Neo" },
  { value: "neo-dark", label: "Neo Dark" },
  { value: "redux", label: "Redux" },
  { value: "redux-dark", label: "Redux Dark" },
  { value: "redux-color", label: "Redux Color" },
  { value: "redux-dark-color", label: "Redux Dark Color" }
];

const mermaidFontPresets: Array<{ label: string; value: string }> = [
  { label: "微软雅黑", value: "Segoe UI, Microsoft YaHei, sans-serif" },
  { label: "思源黑体", value: "PingFang SC, Noto Sans SC, sans-serif" },
  { label: "书卷衬线", value: "Georgia, Times New Roman, serif" }
];

const defaultEchartsThemes: SelectOption[] = [
  { value: "vintage", label: "怀旧暖纸（Vintage）" },
  { value: "roma", label: "墨韵暗红（Roma）" },
  { value: "macarons", label: "清雅彩釉（Macarons）" },
  { value: "shine", label: "明快商务（Shine）" },
  { value: "infographic", label: "信息图谱（Infographic）" },
  { value: "dark", label: "夜间端砚（Dark）" }
];

const marginPresets: Array<{
  id: string;
  label: string;
  margins: UiExportSettings["margins"];
}> = [
  {
    id: "standard",
    label: "标准公文",
    margins: { top: "25mm", right: "22mm", bottom: "25mm", left: "22mm" }
  },
  {
    id: "narrow",
    label: "紧凑宽栏",
    margins: { top: "14mm", right: "14mm", bottom: "14mm", left: "14mm" }
  },
  {
    id: "loose",
    label: "书卷留白",
    margins: { top: "30mm", right: "28mm", bottom: "30mm", left: "28mm" }
  }
];

function parseMillimeters(raw: string, fallback = 0): number {
  const num = Number.parseFloat(raw);
  return Number.isFinite(num) ? num : fallback;
}

/**
 * 纯数字输入 + 右置固定物理单位组件（输入框内仅填写数值，如 25）。
 */
function UnitNumberInput({
  label,
  value,
  unit = "mm",
  min = 0,
  max = 120,
  step = 0.5,
  precision = 1,
  disabled = false,
  onChange
}: {
  label: string;
  value: string;
  unit?: string | undefined;
  min?: number | undefined;
  max?: number | undefined;
  step?: number | undefined;
  precision?: number | undefined;
  disabled?: boolean | undefined;
  onChange: (nextWithUnit: string) => void;
}) {
  const [draft, setDraft] = useState(() =>
    String(parseMillimeters(value, 0))
  );

  useEffect(() => {
    setDraft(String(parseMillimeters(value, 0)));
  }, [value]);

  const commit = () => {
    const parsed = Number.parseFloat(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(parseMillimeters(value, 0)));
      return;
    }
    const clamped = Math.min(max, Math.max(min, parsed));
    const factor = 10 ** precision;
    const rounded = Math.round(clamped * factor) / factor;
    setDraft(String(rounded));
    onChange(`${rounded}${unit}`);
  };

  return (
    <label className="md-ui-field">
      <span>{label}</span>
      <span className={`md-ui-unit-input${disabled ? " is-disabled" : ""}`}>
        <input
          className="md-ui-unit-input__field md-ui-tabular"
          type="number"
          min={min}
          max={max}
          step={step}
          value={draft}
          disabled={disabled}
          onBlur={commit}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
        />
        <span className="md-ui-unit-input__suffix" aria-hidden="true">
          {unit}
        </span>
      </span>
    </label>
  );
}

/**
 * 分组式导出与排版设置抽屉：
 * 100% 对齐真实 ExportConfig 配置字段，采用 50%/50% 等宽分段、自研高透下拉及外置单位数值框。
 */
export function ExportSettingsDrawer({
  open,
  value,
  themeName = "默认主题",
  themeHasPageDefaults = true,
  onChange,
  onReset,
  onResetMarginsToTheme,
  onResetDecorationsToTheme,
  onClose,
  echartsThemes
}: ExportSettingsDrawerProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>("page");

  const echartsOptions: SelectOption[] =
    echartsThemes && echartsThemes.length > 0
      ? echartsThemes.map((item) => ({ value: item.id, label: item.label }))
      : defaultEchartsThemes;

  const updateHeaderSlot = (
    slot: "left" | "center" | "right",
    patch: Partial<UiHeaderSlot>
  ) => {
    onChange({
      ...value,
      pageDecorationsMode: "custom",
      header: {
        ...value.header,
        [slot]: { ...value.header[slot], ...patch }
      }
    });
  };

  return (
    <Drawer
      open={open}
      kicker={`当前文档主题 · ${themeName}`}
      title="导出与排版设置"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onReset}>
            恢复全局默认
          </Button>
          <Button variant="primary" size="sm" onClick={onClose}>
            完成
          </Button>
        </>
      }
    >
      <div className="md-ui-settings">
        <div className="md-ui-settings__tabs">
          <SegmentedControl<SettingsTabId>
            ariaLabel="导出设置分组"
            size="md"
            fullWidth
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { value: "page", label: "纸张与边距" },
              { value: "header-footer", label: "页眉与页脚" },
              { value: "diagrams", label: "图表与渲染" }
            ]}
          />
        </div>

        {activeTab === "page" ? (
          <div className="md-ui-settings__panel">
            <section className="md-ui-field-card">
              <h3 className="md-ui-field-card__title">纸张规格与版式</h3>
              <div className="md-ui-field-grid">
                <div className="md-ui-field">
                  <span>纸张尺寸</span>
                  <Select
                    ariaLabel="纸张尺寸"
                    density="md"
                    fullWidth
                    value={value.paperFormat}
                    options={paperFormatOptions}
                    onChange={(next) =>
                      onChange({
                        ...value,
                        paperFormat: next as UiExportSettings["paperFormat"]
                      })
                    }
                  />
                </div>

                <div className="md-ui-field">
                  <span>纸张方向</span>
                  <SegmentedControl<"portrait" | "landscape">
                    ariaLabel="纸张方向"
                    size="md"
                    fullWidth
                    value={value.orientation}
                    onChange={(orientation) =>
                      onChange({ ...value, orientation })
                    }
                    options={[
                      { value: "portrait", label: "纵向" },
                      { value: "landscape", label: "横向" }
                    ]}
                  />
                </div>
              </div>
            </section>

            <section className="md-ui-field-card">
              <div className="md-ui-field-card__head">
                <h3 className="md-ui-field-card__title">页边距来源与四向数值</h3>
                <div className="md-ui-chip-row">
                  {marginPresets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className="md-ui-chip"
                      onClick={() =>
                        onChange({
                          ...value,
                          marginMode: "custom",
                          margins: { ...preset.margins }
                        })
                      }
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <SegmentedControl<"theme" | "custom">
                ariaLabel="页边距来源"
                size="sm"
                fullWidth
                value={value.marginMode}
                onChange={(marginMode) => {
                  if (marginMode === "theme" && onResetMarginsToTheme) {
                    onResetMarginsToTheme();
                  } else {
                    onChange({ ...value, marginMode });
                  }
                }}
                options={[
                  { value: "theme", label: "跟随主题" },
                  { value: "custom", label: "自定义数值" }
                ]}
              />

              <p className="md-ui-setting-hint">
                {value.marginMode === "theme"
                  ? themeHasPageDefaults
                    ? `当前采用「${themeName}」主题推荐页边距；编辑任一数值会自动切入自定义。`
                    : "当前主题未配置专属边距，采用全局标准推荐值；修改任意数值会切入自定义。"
                  : "当前处于自定义页边距模式。"}
              </p>

              <div className="md-ui-field-grid">
                <UnitNumberInput
                  label="上边距"
                  value={value.margins.top}
                  max={110}
                  onChange={(top) =>
                    onChange({
                      ...value,
                      marginMode: "custom",
                      margins: { ...value.margins, top }
                    })
                  }
                />
                <UnitNumberInput
                  label="下边距"
                  value={value.margins.bottom}
                  max={110}
                  onChange={(bottom) =>
                    onChange({
                      ...value,
                      marginMode: "custom",
                      margins: { ...value.margins, bottom }
                    })
                  }
                />
                <UnitNumberInput
                  label="左边距"
                  value={value.margins.left}
                  max={90}
                  onChange={(left) =>
                    onChange({
                      ...value,
                      marginMode: "custom",
                      margins: { ...value.margins, left }
                    })
                  }
                />
                <UnitNumberInput
                  label="右边距"
                  value={value.margins.right}
                  max={90}
                  onChange={(right) =>
                    onChange({
                      ...value,
                      marginMode: "custom",
                      margins: { ...value.margins, right }
                    })
                  }
                />
              </div>

              {value.marginMode === "custom" ? (
                <div className="md-ui-field-card__actions">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      if (onResetMarginsToTheme) {
                        onResetMarginsToTheme();
                      } else {
                        onChange({ ...value, marginMode: "theme" });
                      }
                    }}
                  >
                    恢复主题推荐边距
                  </Button>
                </div>
              ) : null}
            </section>
          </div>
        ) : null}

        {activeTab === "header-footer" ? (
          <div className="md-ui-settings__panel">
            <section className="md-ui-field-card">
              <div className="md-ui-field-card__head">
                <h3 className="md-ui-field-card__title">页面装饰来源</h3>
                {value.pageDecorationsMode === "custom" ? (
                  <button
                    type="button"
                    className="md-ui-chip"
                    onClick={() => {
                      if (onResetDecorationsToTheme) {
                        onResetDecorationsToTheme();
                      } else {
                        onChange({
                          ...value,
                          pageDecorationsMode: "theme"
                        });
                      }
                    }}
                  >
                    恢复主题推荐
                  </button>
                ) : null}
              </div>
              <SegmentedControl<"theme" | "custom">
                ariaLabel="页面装饰来源"
                size="sm"
                fullWidth
                value={value.pageDecorationsMode}
                onChange={(pageDecorationsMode) => {
                  if (
                    pageDecorationsMode === "theme" &&
                    onResetDecorationsToTheme
                  ) {
                    onResetDecorationsToTheme();
                  } else {
                    onChange({ ...value, pageDecorationsMode });
                  }
                }}
                options={[
                  { value: "theme", label: "跟随主题" },
                  { value: "custom", label: "自定义页眉页脚" }
                ]}
              />
              <p className="md-ui-setting-hint">
                {value.pageDecorationsMode === "theme"
                  ? `当前沿用「${themeName}」页眉与页脚页码规范；调整任一项将切换为自定义。`
                  : "当前采用自定义页眉与页脚页码设置。"}
              </p>
            </section>

            <section className="md-ui-field-card">
              <label className="md-ui-switch-row">
                <div>
                  <strong>启用页眉</strong>
                  <small>
                    支持 {"${title}"}、{"${author}"}、{"${filename}"} 变量
                  </small>
                </div>
                <input
                  type="checkbox"
                  checked={value.header.enabled}
                  onChange={(event) =>
                    onChange({
                      ...value,
                      pageDecorationsMode: "custom",
                      header: {
                        ...value.header,
                        enabled: event.target.checked
                      }
                    })
                  }
                />
              </label>

              {value.header.enabled ? (
                <>
                  <div className="md-ui-field-grid">
                    <label className="md-ui-field">
                      <span>页眉字体</span>
                      <input
                        className="md-ui-input"
                        type="text"
                        placeholder='"PingFang SC", sans-serif'
                        value={value.header.fontFamily}
                        onChange={(event) =>
                          onChange({
                            ...value,
                            pageDecorationsMode: "custom",
                            header: {
                              ...value.header,
                              fontFamily: event.target.value
                            }
                          })
                        }
                      />
                    </label>

                    <UnitNumberInput
                      label="页眉字号"
                      value={value.header.fontSize}
                      max={20}
                      step={0.1}
                      precision={2}
                      onChange={(fontSize) =>
                        onChange({
                          ...value,
                          pageDecorationsMode: "custom",
                          header: { ...value.header, fontSize }
                        })
                      }
                    />
                  </div>

                  <div className="md-ui-header-slots">
                    {(
                      [
                        ["left", "左侧槽位"],
                        ["center", "居中槽位"],
                        ["right", "右侧槽位"]
                      ] as const
                    ).map(([slot, label]) => {
                      const slotState = value.header[slot];
                      return (
                        <div key={slot} className="md-ui-header-slot">
                          <label className="md-ui-header-slot__toggle">
                            <input
                              type="checkbox"
                              checked={slotState.enabled}
                              onChange={(event) =>
                                updateHeaderSlot(slot, {
                                  enabled: event.target.checked
                                })
                              }
                            />
                            <span>{label}</span>
                          </label>
                          <input
                            className="md-ui-input"
                            type="text"
                            disabled={!slotState.enabled}
                            placeholder={`页眉${label}内容`}
                            value={slotState.content}
                            onChange={(event) =>
                              updateHeaderSlot(slot, {
                                content: event.target.value
                              })
                            }
                          />
                        </div>
                      );
                    })}
                  </div>

                  <div className="md-ui-switch-group">
                    <label className="md-ui-switch-row is-compact">
                      <span>正文首页显示页眉</span>
                      <input
                        type="checkbox"
                        checked={value.header.showOnFirstPage}
                        onChange={(event) =>
                          onChange({
                            ...value,
                            pageDecorationsMode: "custom",
                            header: {
                              ...value.header,
                              showOnFirstPage: event.target.checked
                            }
                          })
                        }
                      />
                    </label>
                    <label className="md-ui-switch-row is-compact">
                      <span>显示页眉分隔线</span>
                      <input
                        type="checkbox"
                        checked={value.header.showDivider}
                        onChange={(event) =>
                          onChange({
                            ...value,
                            pageDecorationsMode: "custom",
                            header: {
                              ...value.header,
                              showDivider: event.target.checked
                            }
                          })
                        }
                      />
                    </label>
                  </div>
                </>
              ) : null}
            </section>

            <section className="md-ui-field-card">
              <label className="md-ui-switch-row">
                <div>
                  <strong>启用页脚页码</strong>
                  <small>导出配置中页脚统一承载预设页码或自定义模板</small>
                </div>
                <input
                  type="checkbox"
                  checked={value.footer.enabled}
                  onChange={(event) =>
                    onChange({
                      ...value,
                      pageDecorationsMode: "custom",
                      footer: {
                        ...value.footer,
                        enabled: event.target.checked
                      }
                    })
                  }
                />
              </label>

              {value.footer.enabled ? (
                <>
                  <div className="md-ui-field-grid">
                    <label className="md-ui-field">
                      <span>页码字体</span>
                      <input
                        className="md-ui-input"
                        type="text"
                        placeholder='"PingFang SC", sans-serif'
                        value={value.footer.fontFamily}
                        onChange={(event) =>
                          onChange({
                            ...value,
                            pageDecorationsMode: "custom",
                            footer: {
                              ...value.footer,
                              fontFamily: event.target.value
                            }
                          })
                        }
                      />
                    </label>

                    <UnitNumberInput
                      label="页码字号"
                      value={value.footer.fontSize}
                      max={20}
                      step={0.1}
                      precision={2}
                      onChange={(fontSize) =>
                        onChange({
                          ...value,
                          pageDecorationsMode: "custom",
                          footer: { ...value.footer, fontSize }
                        })
                      }
                    />

                    <div className="md-ui-field">
                      <span>页码样式</span>
                      <Select
                        ariaLabel="页码样式"
                        density="md"
                        fullWidth
                        value={value.footer.format}
                        options={pageNumberFormatOptions}
                        onChange={(format) =>
                          onChange({
                            ...value,
                            pageDecorationsMode: "custom",
                            footer: {
                              ...value.footer,
                              format:
                                format as UiExportSettings["footer"]["format"]
                            }
                          })
                        }
                      />
                    </div>

                    <div className="md-ui-field">
                      <span>对齐位置</span>
                      <Select
                        ariaLabel="页码对齐位置"
                        density="md"
                        fullWidth
                        value={value.footer.alignment}
                        options={footerAlignmentOptions}
                        onChange={(alignment) =>
                          onChange({
                            ...value,
                            pageDecorationsMode: "custom",
                            footer: {
                              ...value.footer,
                              alignment:
                                alignment as UiExportSettings["footer"]["alignment"]
                            }
                          })
                        }
                      />
                    </div>

                    <label className="md-ui-field">
                      <span>起始页码</span>
                      <input
                        className="md-ui-input md-ui-tabular"
                        type="number"
                        min={1}
                        step={1}
                        value={value.footer.startFrom}
                        onChange={(event) =>
                          onChange({
                            ...value,
                            pageDecorationsMode: "custom",
                            footer: {
                              ...value.footer,
                              startFrom: Math.max(
                                1,
                                Number.parseInt(event.target.value, 10) || 1
                              )
                            }
                          })
                        }
                      />
                    </label>

                    {value.footer.format === "custom" ? (
                      <label className="md-ui-field is-full">
                        <span>自定义页脚模板（支持 ${"{page}"} 与 ${"{pages}"}）</span>
                        <input
                          className="md-ui-input md-ui-tabular"
                          type="text"
                          placeholder="${page} / ${pages}"
                          value={value.footer.template}
                          onChange={(event) =>
                            onChange({
                              ...value,
                              pageDecorationsMode: "custom",
                              footer: {
                                ...value.footer,
                                template: event.target.value
                              }
                            })
                          }
                        />
                      </label>
                    ) : null}
                  </div>

                  <div className="md-ui-switch-group">
                    <label className="md-ui-switch-row is-compact">
                      <span>正文首页显示页码</span>
                      <input
                        type="checkbox"
                        checked={value.footer.showOnFirstPage}
                        onChange={(event) =>
                          onChange({
                            ...value,
                            pageDecorationsMode: "custom",
                            footer: {
                              ...value.footer,
                              showOnFirstPage: event.target.checked
                            }
                          })
                        }
                      />
                    </label>
                    <label className="md-ui-switch-row is-compact">
                      <span>显示页脚分隔线</span>
                      <input
                        type="checkbox"
                        checked={value.footer.showDivider}
                        onChange={(event) =>
                          onChange({
                            ...value,
                            pageDecorationsMode: "custom",
                            footer: {
                              ...value.footer,
                              showDivider: event.target.checked
                            }
                          })
                        }
                      />
                    </label>
                  </div>
                </>
              ) : null}
            </section>
          </div>
        ) : null}

        {activeTab === "diagrams" ? (
          <div className="md-ui-settings__panel">
            <section className="md-ui-field-card">
              <h3 className="md-ui-field-card__title">Mermaid 流程图</h3>
              <div className="md-ui-field-grid">
                <div className="md-ui-field">
                  <span>布局算法</span>
                  <SegmentedControl<"dagre" | "elk">
                    ariaLabel="Mermaid 布局算法"
                    size="md"
                    fullWidth
                    value={value.mermaid.layout}
                    onChange={(layout) =>
                      onChange({
                        ...value,
                        mermaid: { ...value.mermaid, layout }
                      })
                    }
                    options={[
                      { value: "dagre", label: "Dagre" },
                      { value: "elk", label: "ELK" }
                    ]}
                  />
                </div>

                <div className="md-ui-field">
                  <span>图表外观</span>
                  <Select
                    ariaLabel="Mermaid 图表外观"
                    density="md"
                    fullWidth
                    value={value.mermaid.look}
                    options={mermaidLookOptions}
                    onChange={(look) =>
                      onChange({
                        ...value,
                        mermaid: {
                          ...value.mermaid,
                          look: look as UiExportSettings["mermaid"]["look"]
                        }
                      })
                    }
                  />
                </div>

                <div className="md-ui-field is-full">
                  <span>图表主题（全量 11 套内置风格）</span>
                  <Select
                    ariaLabel="Mermaid 图表主题"
                    density="md"
                    fullWidth
                    value={value.mermaid.theme}
                    options={mermaidThemeOptions}
                    onChange={(theme) =>
                      onChange({
                        ...value,
                        mermaid: {
                          ...value.mermaid,
                          theme:
                            theme as UiExportSettings["mermaid"]["theme"]
                        }
                      })
                    }
                  />
                </div>

                <div className="md-ui-field is-full">
                  <div className="md-ui-field-card__head">
                    <span>图表字体</span>
                    <div className="md-ui-chip-row">
                      {mermaidFontPresets.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          className="md-ui-chip"
                          onClick={() =>
                            onChange({
                              ...value,
                              mermaid: {
                                ...value.mermaid,
                                fontFamily: preset.value
                              }
                            })
                          }
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    className="md-ui-input"
                    type="text"
                    aria-label="Mermaid 图表字体"
                    maxLength={300}
                    value={value.mermaid.fontFamily}
                    onChange={(event) =>
                      onChange({
                        ...value,
                        mermaid: {
                          ...value.mermaid,
                          fontFamily: event.target.value
                        }
                      })
                    }
                  />
                </div>
              </div>
              <p className="md-ui-setting-hint">
                单个 Mermaid 代码块中的 config frontmatter 优先于这里的全局设置；style 与 classDef 会继续按 Mermaid 原生语法生效。
              </p>
            </section>

            <section className="md-ui-field-card">
              <h3 className="md-ui-field-card__title">ECharts 数据图表</h3>
              <div className="md-ui-field-grid">
                <div className="md-ui-field">
                  <span>ECharts 默认主题</span>
                  <Select
                    ariaLabel="ECharts 默认主题"
                    density="md"
                    fullWidth
                    value={value.echarts.defaultTheme}
                    options={echartsOptions}
                    onChange={(defaultTheme) =>
                      onChange({
                        ...value,
                        echarts: { ...value.echarts, defaultTheme }
                      })
                    }
                  />
                </div>

                <div className="md-ui-field">
                  <span>ECharts 输出格式</span>
                  <SegmentedControl<"svg" | "png">
                    ariaLabel="ECharts 输出格式"
                    size="md"
                    fullWidth
                    value={value.echarts.exportFormat}
                    onChange={(exportFormat) =>
                      onChange({
                        ...value,
                        echarts: { ...value.echarts, exportFormat }
                      })
                    }
                    options={[
                      { value: "svg", label: "矢量 SVG" },
                      { value: "png", label: "高清 PNG" }
                    ]}
                  />
                </div>
              </div>
            </section>
          </div>
        ) : null}
      </div>
    </Drawer>
  );
}
