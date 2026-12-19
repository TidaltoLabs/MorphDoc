import { useEffect, useId, useState, type ReactNode } from "react";
import { formatShortcut, useHostCapabilities } from "../host";
import { Badge } from "../primitives/Badge";
import { Button, IconButton } from "../primitives/Button";
import {
  IconClose,
  IconCopy,
  IconDownload,
  IconEChartsChart,
  IconImage,
  IconMermaidDiagram
} from "../primitives/Icons";
import { SegmentedControl } from "../primitives/SegmentedControl";
import { useModalLayer } from "../primitives/useModalLayer";
import type { PreviewMediaKind } from "./PreviewMediaContextMenu";

/** 高清图表与图片导出格式（对齐 `morphdoc-server@0.8.2` `ASSET_OUTPUT_FORMATS`）。 */
export type AssetExportFormat = "png" | "svg" | "webp" | "jpeg";

/** 高清图表导出清晰度与版式预设（对齐 `morphdoc-server@0.8.2` `ASSET_PRESET_IDS`）。 */
export type AssetExportPresetId =
  | "im-card"
  | "hd"
  | "slide-16x9"
  | "print-300dpi"
  | "uhd-4k";

/** 导出图片画布背景模式。 */
export type AssetExportBackground = "white" | "transparent" | "theme";

export interface AssetExportPresetSpec {
  id: AssetExportPresetId;
  label: string;
  badge: string;
  description: string;
  scale: number;
  padding: number;
}

/** 5 档开箱清晰的导出预设清单（数值与 `morphdoc-server@0.8.2` `ASSET_RENDER_PRESETS` 严格对齐）。 */
export const ASSET_EXPORT_PRESETS: readonly AssetExportPresetSpec[] = [
  {
    id: "im-card",
    label: "IM 聊天卡片",
    badge: "2x · 紧凑",
    description: "适度留白与高对比度，适合飞书、企微与微信快速分享",
    scale: 2,
    padding: 16
  },
  {
    id: "hd",
    label: "标准高清 HD",
    badge: "2x · 默认",
    description: "兼顾画质锐度与文件体积，日常文档插图首选",
    scale: 2,
    padding: 16
  },
  {
    id: "slide-16x9",
    label: "演示文稿 16:9",
    badge: "2x · 宽幅",
    description: "1920×1080 宽幅比例居中布局，适合 PPT / Keynote 幻灯片",
    scale: 2,
    padding: 24
  },
  {
    id: "print-300dpi",
    label: "印刷级 300 DPI",
    badge: "3x · 高精",
    description: "三倍超采样像素密度，适合高分屏幕审阅与印刷排版",
    scale: 3,
    padding: 20
  },
  {
    id: "uhd-4k",
    label: "4K 超清大图",
    badge: "3x · 极清",
    description: "3840×2160 超高物理像素上限，适合大屏汇报与展板输出",
    scale: 3,
    padding: 24
  }
];

export interface AssetExportOptions {
  format: AssetExportFormat;
  preset: AssetExportPresetId;
  background: AssetExportBackground;
  scale: number;
  padding: number;
  quality: number;
  fileName: string;
}

/** 构造默认高清图片导出配置。 */
export function createDefaultAssetExportOptions(
  overrides: Partial<AssetExportOptions> = {}
): AssetExportOptions {
  return {
    format: "png",
    preset: "hd",
    background: "white",
    scale: 2,
    padding: 16,
    quality: 92,
    fileName: "chart-export",
    ...overrides
  };
}

export interface AssetExportDialogProps {
  /** 是否打开高清图表导出弹窗 */
  open: boolean;
  /** 导出媒体来源类型 */
  mediaKind: PreviewMediaKind;
  /** 是否支持导出 SVG 矢量源码（默认仅 Mermaid / ECharts 或带 SVG 源的矢量图支持） */
  svgSupported?: boolean | undefined;
  /** 可选：图表标题或说明（展示于弹窗副标题及默认文件名提示） */
  mediaTitle?: string | undefined;
  /** 可选：初始文件名（不含扩展名） */
  initialFileName?: string | undefined;
  /** 可选：内置缩略预览渲染槽（供宿主注入 SVG 或图片缩略图） */
  renderThumbnail?: (() => ReactNode) | undefined;
  /** 是否正在执行导出或复制 */
  exporting?: boolean | undefined;
  /** 执行导出回调 */
  onExport: (options: AssetExportOptions) => void;
  /** 可选：直接复制 PNG 到剪贴板 */
  onCopyPng?: ((options: AssetExportOptions) => void) | undefined;
  /** 关闭弹窗 */
  onClose: () => void;
}

function getDialogMediaIcon(kind: PreviewMediaKind) {
  if (kind === "mermaid") {
    return <IconMermaidDiagram size={17} />;
  }
  if (kind === "echarts") {
    return <IconEChartsChart size={17} />;
  }
  return <IconImage size={17} />;
}

/**
 * 预览区与工作室共用的高清图片导出设置弹窗（对齐 `morphdoc-server@0.8.2` `AssetService` 契约）：
 * - 支持 `PNG` / `SVG` / `WebP` / `JPEG` 四种格式与 5 档清晰度预设；
 * - 选择 `JPEG` 时自动禁选透明底并安全回落至白底；
 * - 选择 `SVG` 时提示矢量无损缩放，免除多余像素倍率干扰；
 * - 支持 `Escape` 取消与 `⌘/Ctrl + Enter` 确认导出。
 */
export function AssetExportDialog({
  open,
  mediaKind,
  svgSupported = mediaKind !== "image",
  mediaTitle,
  initialFileName,
  renderThumbnail,
  exporting = false,
  onExport,
  onCopyPng,
  onClose
}: AssetExportDialogProps) {
  const titleId = useId();
  const host = useHostCapabilities();
  const [options, setOptions] = useState<AssetExportOptions>(() =>
    createDefaultAssetExportOptions({
      fileName: initialFileName?.trim() || "chart-export"
    })
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    setOptions(
      createDefaultAssetExportOptions({
        fileName: initialFileName?.trim() || "chart-export"
      })
    );
  }, [open, initialFileName, mediaKind, svgSupported]);

  useModalLayer({
    open,
    onEscape: onClose,
    onModEnter: () => {
      if (!exporting) {
        onExport(options);
      }
    }
  });

  if (!open) {
    return null;
  }

  const isSvg = svgSupported && options.format === "svg";
  const isJpeg = options.format === "jpeg";
  const supportsQuality = options.format === "jpeg" || options.format === "webp";
  const activePreset =
    ASSET_EXPORT_PRESETS.find((item) => item.id === options.preset) ??
    ASSET_EXPORT_PRESETS[1]!;

  const updateFormat = (nextFormat: AssetExportFormat) => {
    const resolvedFormat =
      nextFormat === "svg" && !svgSupported ? "png" : nextFormat;
    setOptions((prev) => ({
      ...prev,
      format: resolvedFormat,
      background:
        resolvedFormat === "jpeg" && prev.background === "transparent"
          ? "white"
          : prev.background
    }));
  };

  const updatePreset = (presetSpec: AssetExportPresetSpec) => {
    setOptions((prev) => ({
      ...prev,
      preset: presetSpec.id,
      scale: presetSpec.scale,
      padding: presetSpec.padding
    }));
  };

  const mediaTypeLabel =
    mediaKind === "mermaid"
      ? "Mermaid 流程图"
      : mediaKind === "echarts"
        ? "ECharts 图表"
        : "文档图片";

  return (
    <div
      className="md-ui-dialog-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="md-ui-asset-export"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="md-ui-asset-export__header">
          <div className="md-ui-asset-export__title-group">
            <span className="md-ui-asset-export__icon" aria-hidden="true">
              {getDialogMediaIcon(mediaKind)}
            </span>
            <div>
              <span className="md-ui-kicker">HIGH-RES ASSET EXPORT</span>
              <h2 id={titleId} className="md-ui-asset-export__title">
                另存为高清图片
              </h2>
            </div>
          </div>
          <div className="md-ui-asset-export__header-right">
            <Badge tone="accent">{mediaTypeLabel}</Badge>
            <IconButton
              label="关闭导出图片弹窗"
              icon={<IconClose size={15} />}
              onClick={onClose}
            />
          </div>
        </header>

        <div className="md-ui-asset-export__body">
          {renderThumbnail ? (
            <div className="md-ui-asset-export__preview">
              <div className="md-ui-asset-export__preview-head">
                <span>{mediaTitle || `${mediaTypeLabel}预览`}</span>
                <span>
                  {isSvg
                    ? "矢量无损 SVG"
                    : `${options.format.toUpperCase()} · ${options.scale}x 超分 · 留白 ${options.padding}px`}
                </span>
              </div>
              <div className="md-ui-asset-export__thumb">{renderThumbnail()}</div>
            </div>
          ) : null}

          <div className="md-ui-asset-export__section">
            <div className="md-ui-asset-export__label-row">
              <strong>导出格式</strong>
              <span>{isSvg ? "适合矢量软件编辑与无损放大" : "支持高倍超分与透明通道控制"}</span>
            </div>
            <SegmentedControl
              size="sm"
              fullWidth
              ariaLabel="选择导出图片格式"
              value={options.format}
              options={[
                { value: "png", label: "PNG 位图" },
                { value: "svg", label: "SVG 矢量", disabled: !svgSupported },
                { value: "webp", label: "WebP 轻量化" },
                { value: "jpeg", label: "JPEG 压缩" }
              ]}
              onChange={(val) => updateFormat(val as AssetExportFormat)}
            />
          </div>

          <div
            className={`md-ui-asset-export__section${isSvg ? " is-vector-mode" : ""}`}
          >
            <div className="md-ui-asset-export__label-row">
              <strong>清晰度与场景预设</strong>
              <span>
                {isSvg
                  ? "SVG 为纯矢量格式，天然支持任意无损缩放，无需额外像素倍率"
                  : activePreset.description}
              </span>
            </div>
            <div
              className="md-ui-asset-export__presets"
              role="radiogroup"
              aria-label="选择导出清晰度预设"
            >
              {ASSET_EXPORT_PRESETS.map((preset) => {
                const selected = options.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={isSvg}
                    data-preset-id={preset.id}
                    className={`md-ui-asset-preset${selected ? " is-active" : ""}`}
                    onClick={() => updatePreset(preset)}
                  >
                    <span className="md-ui-asset-preset__top">
                      <strong>{preset.label}</strong>
                      <span className="md-ui-asset-preset__badge">{preset.badge}</span>
                    </span>
                    <span className="md-ui-asset-preset__desc">{preset.description}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {supportsQuality ? (
            <div className="md-ui-asset-export__section">
              <div className="md-ui-asset-export__label-row">
                <strong>编码压缩质量</strong>
                <span>当前质量：{options.quality}%</span>
              </div>
              <div
                className="md-ui-asset-export__bg-group"
                role="group"
                aria-label="选择图片压缩质量"
              >
                {[80, 90, 92, 98].map((q) => (
                  <button
                    key={q}
                    type="button"
                    className={`md-ui-studio-toggle-btn${options.quality === q ? " is-active" : ""}`}
                    aria-pressed={options.quality === q}
                    onClick={() =>
                      setOptions((prev) => ({
                        ...prev,
                        quality: q
                      }))
                    }
                  >
                    {q === 92 ? "92% · 推荐" : `${q}%`}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="md-ui-asset-export__grid">
            <div className="md-ui-asset-export__section">
              <div className="md-ui-asset-export__label-row">
                <strong>画布背景</strong>
                {isJpeg ? <span>JPEG 格式不支持透明通道</span> : null}
              </div>
              <div className="md-ui-asset-export__bg-group" role="group" aria-label="选择背景模式">
                {(
                  [
                    ["white", "纯净白底"],
                    ["transparent", "透明背景"],
                    ["theme", "跟随图表主题"]
                  ] as Array<[AssetExportBackground, string]>
                ).map(([bgVal, bgLabel]) => {
                  const disabledBg = isJpeg && bgVal === "transparent";
                  return (
                    <button
                      key={bgVal}
                      type="button"
                      disabled={disabledBg}
                      data-bg-mode={bgVal}
                      className={`md-ui-studio-toggle-btn${options.background === bgVal ? " is-active" : ""}`}
                      aria-pressed={options.background === bgVal}
                      onClick={() =>
                        setOptions((prev) => ({
                          ...prev,
                          background: bgVal
                        }))
                      }
                    >
                      {bgLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="md-ui-asset-export__section">
              <div className="md-ui-asset-export__label-row">
                <strong>导出文件名</strong>
                <span>.{options.format}</span>
              </div>
              <div className="md-ui-asset-export__filename">
                <input
                  type="text"
                  className="md-ui-input"
                  aria-label="导出图片文件名"
                  value={options.fileName}
                  placeholder="chart-export"
                  onChange={(event) =>
                    setOptions((prev) => ({
                      ...prev,
                      fileName: event.target.value
                    }))
                  }
                />
                <span className="md-ui-asset-export__ext md-ui-tabular">
                  .{options.format}
                </span>
              </div>
            </label>
          </div>
        </div>

        <footer className="md-ui-asset-export__footer">
          <div className="md-ui-asset-export__footer-left">
            {onCopyPng ? (
              <Button
                variant="secondary"
                size="sm"
                icon={<IconCopy size={14} />}
                disabled={exporting}
                onClick={() => onCopyPng(options)}
              >
                直接复制 PNG
              </Button>
            ) : (
              <span className="md-ui-asset-export__hint">
                快捷键：{formatShortcut("Mod+Enter", host.platform)} 立即导出，Esc 取消
              </span>
            )}
          </div>
          <div className="md-ui-asset-export__footer-right">
            <Button variant="ghost" onClick={onClose}>
              取消
            </Button>
            <Button
              variant="primary"
              loading={exporting}
              icon={<IconDownload size={14} />}
              onClick={() => onExport(options)}
            >
              导出图片
            </Button>
          </div>
        </footer>
      </div>
    </div>
  );
}
