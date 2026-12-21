import { useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  IconAlertCircle,
  IconCheck,
  IconDownload,
  IconPrinter,
  IconRefresh,
  IconSliders,
  Select,
  type SelectOptionGroup
} from "../primitives";

/** 系统打印机描述信息。 */
export interface PrintPrinterInfo {
  /** 系统设备标识名（传给 Electron deviceName） */
  name: string;
  /** 面向用户展示的名称 */
  displayName: string;
  /** 是否为系统默认打印机 */
  isDefault?: boolean | undefined;
  /** 易读状态标签（例如“就绪”、“暂停”） */
  statusLabel?: string | undefined;
  /** 位置或驱动说明 */
  description?: string | undefined;
}

export type PrintPageRangeMode = "all" | "range" | "selected";
export type PrintColorMode = "color" | "monochrome";
export type PrintDuplexMode = "simplex" | "longEdge" | "shortEdge";

/** 用户在打印弹窗中提交的打印作业参数（不含纸张大小与横纵方向）。 */
export interface PrintJobOptions {
  /** 目标打印机设备名（Web 端为空字符串） */
  deviceName: string;
  /** 打印份数（1–99） */
  copies: number;
  /** 是否逐份打印 */
  collate: boolean;
  /** 页码范围模式 */
  pageRangeMode: PrintPageRangeMode;
  /** 起始页（1-based） */
  rangeFrom: number;
  /** 结束页（1-based） */
  rangeTo: number;
  /** 手动勾选的页码清单（1-based，升序） */
  selectedPages: number[];
  /** 色彩模式 */
  colorMode: PrintColorMode;
  /** 双面打印模式 */
  duplexMode: PrintDuplexMode;
}

/** 左侧实时分页缩略图数据条目。 */
export interface PrintPageThumbnail {
  pageNumber: number;
  imageUrl?: string | undefined;
  width?: number | undefined;
  height?: number | undefined;
  loading?: boolean | undefined;
}

/** 当前文档生效的排版只读摘要（修改入口指向“导出与排版设置”）。 */
export interface PrintLayoutSummary {
  paperFormat: string;
  orientation: "portrait" | "landscape";
  themeName: string;
  totalPages: number;
}

/** Electron PageRanges 区间（0-based 闭区间）。 */
export interface ZeroBasedPageRange {
  from: number;
  to: number;
}

export interface PrintDialogProps {
  /** 是否显示打印对话框 */
  open: boolean;
  /** 宿主运行模式：桌面端支持选打印机与分页参数，Web 端展示预览后移交浏览器系统打印 */
  mode: "desktop" | "web";
  /** 当前文档名 */
  documentName: string;
  /** 当前生效排版摘要（只读展示，不在此处重复修改纸张与方向） */
  layoutSummary: PrintLayoutSummary;
  /** 左侧 PDF 分页缩略图数组 */
  thumbnails: readonly PrintPageThumbnail[];
  /** 是否正在生成/渲染缩略图 */
  thumbnailsLoading?: boolean | undefined;
  /** Desktop 端可用系统打印机列表 */
  printers?: readonly PrintPrinterInfo[] | undefined;
  /** 是否正在刷新打印机列表 */
  printersLoading?: boolean | undefined;
  /** 刷新系统打印机列表回调 */
  onRefreshPrinters?: (() => void) | undefined;
  /** 当前是否正在投递打印任务 */
  printing?: boolean | undefined;
  /** 打印失败错误提示 */
  errorMessage?: string | undefined;
  /** 跳转至“导出与排版设置”抽屉调整纸张与方向 */
  onOpenLayoutSettings?: (() => void) | undefined;
  /** 左下角“另存为 PDF”兜底导出回调 */
  onSaveAsPdf?: (() => void) | undefined;
  /** 确认打印回调 */
  onSubmit: (options: PrintJobOptions) => void;
  /** 关闭回调 */
  onClose: () => void;
}

const EMPTY_PRINTERS: readonly PrintPrinterInfo[] = [];

const DUPLEX_GROUPS: SelectOptionGroup[] = [
  {
    label: "纸张双面处理",
    options: [
      { value: "simplex", label: "单面打印" },
      { value: "longEdge", label: "双面（长边翻页）" },
      { value: "shortEdge", label: "双面（短边翻页）" }
    ]
  }
];

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.max(min, Math.min(max, Math.round(value)));
}

/**
 * 基于打印机清单与总页数生成默认打印作业参数。
 */
export function createDefaultPrintJobOptions(
  printers: readonly PrintPrinterInfo[],
  totalPages: number
): PrintJobOptions {
  const safeTotal = Math.max(1, Math.round(totalPages || 1));
  const defaultPrinter =
    printers.find((item) => item.isDefault) ?? printers[0];
  return {
    deviceName: defaultPrinter?.name ?? "",
    copies: 1,
    collate: true,
    pageRangeMode: "all",
    rangeFrom: 1,
    rangeTo: safeTotal,
    selectedPages: Array.from({ length: safeTotal }, (_, index) => index + 1),
    colorMode: "color",
    duplexMode: "simplex"
  };
}

/**
 * 将用户选定的 1-based 页码范围转换为 Electron `webContents.print` 所需的 0-based `pageRanges`。
 * 当选择“所有页”或选中集合已覆盖全部页码时返回空数组（即打印全文）。
 */
export function buildPrintPageRanges(
  options: Pick<
    PrintJobOptions,
    "pageRangeMode" | "rangeFrom" | "rangeTo" | "selectedPages"
  >,
  totalPages: number
): ZeroBasedPageRange[] {
  const safeTotal = Math.max(1, Math.round(totalPages || 1));

  if (options.pageRangeMode === "all") {
    return [];
  }

  if (options.pageRangeMode === "range") {
    const rawFrom = clampInt(options.rangeFrom, 1, safeTotal);
    const rawTo = clampInt(options.rangeTo, 1, safeTotal);
    const from = Math.min(rawFrom, rawTo);
    const to = Math.max(rawFrom, rawTo);
    if (from === 1 && to === safeTotal) {
      return [];
    }
    return [{ from: from - 1, to: to - 1 }];
  }

  const normalized = Array.from(
    new Set(
      options.selectedPages
        .filter((page) => Number.isFinite(page))
        .map((page) => clampInt(page, 1, safeTotal))
    )
  ).sort((left, right) => left - right);

  if (normalized.length === 0) {
    return [];
  }
  if (normalized.length === safeTotal) {
    return [];
  }

  const ranges: ZeroBasedPageRange[] = [];
  let start = normalized[0]!;
  let prev = normalized[0]!;
  for (let index = 1; index < normalized.length; index += 1) {
    const current = normalized[index]!;
    if (current === prev + 1) {
      prev = current;
      continue;
    }
    ranges.push({ from: start - 1, to: prev - 1 });
    start = current;
    prev = current;
  }
  ranges.push({ from: start - 1, to: prev - 1 });
  return ranges;
}

/**
 * 将页码数组格式化为紧凑的中文范围摘要（例如 `[1, 2, 3, 5]` -> `第 1–3、5 页`）。
 */
export function formatSelectedPagesSummary(
  selectedPages: readonly number[]
): string {
  const sorted = Array.from(
    new Set(
      selectedPages
        .filter((page) => Number.isFinite(page) && page >= 1)
        .map((page) => Math.round(page))
    )
  ).sort((left, right) => left - right);
  if (sorted.length === 0) {
    return "未选择页面";
  }

  const parts: string[] = [];
  let start = sorted[0]!;
  let prev = sorted[0]!;
  for (let index = 1; index < sorted.length; index += 1) {
    const current = sorted[index]!;
    if (current === prev + 1) {
      prev = current;
      continue;
    }
    parts.push(start === prev ? `${start}` : `${start}–${prev}`);
    start = current;
    prev = current;
  }
  parts.push(start === prev ? `${start}` : `${start}–${prev}`);
  return `第 ${parts.join("、")} 页`;
}

/**
 * 墨呈同构「打印设置与分页预览」对话框：
 * - 左侧展示固定版本 Chromium PDF 引擎生成的高保真分页缩略图（支持点击勾选所选页）；
 * - 右侧专注打印机与作业参数（Desktop 读取系统打印机，Web 说明交由系统对话框接管）；
 * - 严格保持职责单一：不内置纸张大小/横纵方向表单，改为展示当前排版只读摘要并可直达排版设置。
 */
export function PrintDialog({
  open,
  mode,
  documentName,
  layoutSummary,
  thumbnails,
  thumbnailsLoading = false,
  printers = EMPTY_PRINTERS,
  printersLoading = false,
  onRefreshPrinters,
  printing = false,
  errorMessage,
  onOpenLayoutSettings,
  onSaveAsPdf,
  onSubmit,
  onClose
}: PrintDialogProps) {
  const safeTotalPages = Math.max(
    1,
    layoutSummary.totalPages || thumbnails.length || 1
  );
  const [options, setOptions] = useState<PrintJobOptions>(() =>
    createDefaultPrintJobOptions(printers, safeTotalPages)
  );
  const wasOpenRef = useRef(false);
  const prevTotalPagesRef = useRef(safeTotalPages);

  // 仅在弹窗打开瞬间初始化默认值；弹窗已打开且总页数异步更新时，只同步页码上限与默认全选集合，避免覆盖用户已选参数
  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      prevTotalPagesRef.current = safeTotalPages;
      setOptions(createDefaultPrintJobOptions(printers, safeTotalPages));
      return;
    }
    if (prevTotalPagesRef.current === safeTotalPages) {
      return;
    }
    const previousTotal = prevTotalPagesRef.current;
    prevTotalPagesRef.current = safeTotalPages;
    setOptions((prev) => {
      const nextRangeFrom = clampInt(prev.rangeFrom, 1, safeTotalPages);
      const nextRangeTo =
        prev.pageRangeMode === "all" || prev.rangeTo === previousTotal
          ? safeTotalPages
          : Math.max(nextRangeFrom, clampInt(prev.rangeTo, 1, safeTotalPages));
      const wasAllSelected =
        prev.pageRangeMode === "all" ||
        prev.selectedPages.length >= previousTotal;
      const nextSelectedPages = wasAllSelected
        ? Array.from({ length: safeTotalPages }, (_, index) => index + 1)
        : prev.selectedPages.filter(
            (page) => page >= 1 && page <= safeTotalPages
          );
      return {
        ...prev,
        rangeFrom: nextRangeFrom,
        rangeTo: nextRangeTo,
        selectedPages: nextSelectedPages
      };
    });
  }, [open, safeTotalPages]);

  // 异步刷新系统打印机清单时同步默认选中设备
  useEffect(() => {
    if (!open) {
      return;
    }
    setOptions((prev) => {
      const stillExists = printers.some((item) => item.name === prev.deviceName);
      if (stillExists) {
        return prev;
      }
      const nextDefault =
        printers.find((item) => item.isDefault) ?? printers[0];
      const nextDeviceName = nextDefault?.name ?? "";
      if (nextDeviceName === prev.deviceName) {
        return prev;
      }
      return {
        ...prev,
        deviceName: nextDeviceName
      };
    });
  }, [open, printers]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !printing) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose, printing]);

  const printerGroups = useMemo<SelectOptionGroup[]>(() => {
    if (printers.length === 0) {
      return [
        {
          label: "系统打印机",
          options: [{ value: "__none__", label: "未检测到系统打印机" }]
        }
      ];
    }
    return [
      {
        label: `系统打印机（${printers.length} 台）`,
        options: printers.map((item) => ({
          value: item.name,
          label: item.isDefault
            ? `${item.displayName}（默认）`
            : item.displayName,
          badge: item.statusLabel
        }))
      }
    ];
  }, [printers]);

  const activePageSet = useMemo(() => {
    const result = new Set<number>();
    if (options.pageRangeMode === "all") {
      for (let page = 1; page <= safeTotalPages; page += 1) {
        result.add(page);
      }
      return result;
    }
    if (options.pageRangeMode === "range") {
      const from = Math.min(
        clampInt(options.rangeFrom, 1, safeTotalPages),
        clampInt(options.rangeTo, 1, safeTotalPages)
      );
      const to = Math.max(
        clampInt(options.rangeFrom, 1, safeTotalPages),
        clampInt(options.rangeTo, 1, safeTotalPages)
      );
      for (let page = from; page <= to; page += 1) {
        result.add(page);
      }
      return result;
    }
    for (const page of options.selectedPages) {
      result.add(clampInt(page, 1, safeTotalPages));
    }
    return result;
  }, [options, safeTotalPages]);

  const displayThumbnails = useMemo<readonly PrintPageThumbnail[]>(() => {
    if (thumbnails.length > 0) {
      return thumbnails;
    }
    return Array.from({ length: safeTotalPages }, (_, index) => ({
      pageNumber: index + 1,
      loading: thumbnailsLoading
    }));
  }, [thumbnails, safeTotalPages, thumbnailsLoading]);

  if (!open) {
    return null;
  }

  const noPrintersAvailable = mode === "desktop" && printers.length === 0;
  const emptySelectedPages =
    mode === "desktop" &&
    options.pageRangeMode === "selected" &&
    options.selectedPages.length === 0;
  const submitDisabled = printing || noPrintersAvailable || emptySelectedPages;
  const orientationLabel =
    layoutSummary.orientation === "landscape" ? "横向" : "纵向";

  const toggleThumbnailSelection = (pageNumber: number) => {
    if (mode !== "desktop") {
      return;
    }
    setOptions((prev) => {
      if (prev.pageRangeMode !== "selected") {
        return {
          ...prev,
          pageRangeMode: "selected",
          selectedPages: [pageNumber]
        };
      }
      const exists = prev.selectedPages.includes(pageNumber);
      const nextPages = exists
        ? prev.selectedPages.filter((page) => page !== pageNumber)
        : [...prev.selectedPages, pageNumber].sort((a, b) => a - b);
      return {
        ...prev,
        selectedPages: nextPages
      };
    });
  };

  return (
    <div
      className="md-ui-dialog-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !printing) {
          onClose();
        }
      }}
    >
      <div
        className="md-ui-print-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="md-ui-print-dialog-title"
      >
        <header className="md-ui-print-dialog__header">
          <div className="md-ui-print-dialog__heading">
            <span className="md-ui-kicker">PDF 分页引擎直连</span>
            <h2
              id="md-ui-print-dialog-title"
              className="md-ui-print-dialog__title"
            >
              打印 · {documentName}
            </h2>
          </div>
          <Badge tone={mode === "desktop" && noPrintersAvailable ? "warning" : "accent"}>
            {layoutSummary.paperFormat} · {orientationLabel} · 共 {safeTotalPages} 页
          </Badge>
        </header>

        <div className="md-ui-print-dialog__main">
          {/* 左栏：PDF 分页缩略图与所选页交互 */}
          <aside
            className="md-ui-print-dialog__preview"
            aria-label="待打印页面缩略图"
          >
            <div className="md-ui-print-dialog__preview-head">
              <span>
                {mode === "desktop"
                  ? `已选 ${activePageSet.size} / ${safeTotalPages} 页`
                  : `排版分页预览（${safeTotalPages} 页）`}
              </span>
              {mode === "desktop" ? (
                <div className="md-ui-print-dialog__preview-tools">
                  <button
                    type="button"
                    className="md-ui-print-link-btn"
                    onClick={() =>
                      setOptions((prev) => ({
                        ...prev,
                        pageRangeMode: "all",
                        selectedPages: Array.from(
                          { length: safeTotalPages },
                          (_, index) => index + 1
                        )
                      }))
                    }
                  >
                    全选
                  </button>
                  <button
                    type="button"
                    className="md-ui-print-link-btn"
                    onClick={() =>
                      setOptions((prev) => ({
                        ...prev,
                        pageRangeMode: "selected",
                        selectedPages: []
                      }))
                    }
                  >
                    清空
                  </button>
                </div>
              ) : null}
            </div>

            <div className="md-ui-print-dialog__thumbs">
              {displayThumbnails.map((item) => {
                const included = activePageSet.has(item.pageNumber);
                const interactive = mode === "desktop";
                return (
                  <button
                    key={item.pageNumber}
                    type="button"
                    disabled={!interactive}
                    className={[
                      "md-ui-print-thumb",
                      included ? "is-included" : "is-excluded",
                      interactive ? "is-interactive" : ""
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-pressed={interactive ? included : undefined}
                    aria-label={
                      interactive
                        ? `第 ${item.pageNumber} 页（${included ? "已包含" : "未选择"}）`
                        : `第 ${item.pageNumber} 页`
                    }
                    onClick={() => toggleThumbnailSelection(item.pageNumber)}
                  >
                    <div className="md-ui-print-thumb__sheet">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={`第 ${item.pageNumber} 页缩略图`}
                          loading="lazy"
                        />
                      ) : (
                        <div className="md-ui-print-thumb__placeholder">
                          <span className="md-ui-print-thumb__skeleton-line is-title" />
                          <span className="md-ui-print-thumb__skeleton-line" />
                          <span className="md-ui-print-thumb__skeleton-line is-short" />
                          <span className="md-ui-print-thumb__skeleton-line" />
                        </div>
                      )}
                    </div>
                    <span className="md-ui-print-thumb__badge">
                      {included ? (
                        <span className="md-ui-print-thumb__check">
                          <IconCheck size={10} />
                        </span>
                      ) : null}
                      <span>
                        页码：{item.pageNumber}/{safeTotalPages}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* 右栏：打印作业表单与当前排版摘要 */}
          <section className="md-ui-print-dialog__form" aria-label="打印作业参数">
            {mode === "desktop" ? (
              <>
                <div className="md-ui-field-card">
                  <div className="md-ui-field-card__head">
                    <h3 className="md-ui-field-card__title">目标打印机</h3>
                    {onRefreshPrinters ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<IconRefresh size={13} />}
                        loading={printersLoading}
                        onClick={onRefreshPrinters}
                      >
                        刷新
                      </Button>
                    ) : null}
                  </div>

                  {noPrintersAvailable ? (
                    <div className="md-ui-print-alert" role="status">
                      <IconAlertCircle size={16} />
                      <div>
                        <strong>未检测到可用系统打印机</strong>
                        <p>
                          请先在系统设置中连接或添加打印机后点击刷新，或直接使用左下角「另存为 PDF」完成输出。
                        </p>
                      </div>
                    </div>
                  ) : (
                    <Select
                      ariaLabel="选择目标打印机"
                      value={options.deviceName || printers[0]?.name || "__none__"}
                      groups={printerGroups}
                      disabled={printersLoading}
                      onChange={(value) => {
                        if (value !== "__none__") {
                          setOptions((prev) => ({
                            ...prev,
                            deviceName: value
                          }));
                        }
                      }}
                    />
                  )}
                </div>

                <div className="md-ui-field-card">
                  <div className="md-ui-field-card__head">
                    <h3 className="md-ui-field-card__title">份数与页数</h3>
                  </div>

                  <div className="md-ui-print-row">
                    <label className="md-ui-print-label" htmlFor="md-ui-print-copies">
                      份数
                    </label>
                    <div className="md-ui-print-copies-control">
                      <input
                        id="md-ui-print-copies"
                        className="md-ui-input md-ui-tabular"
                        type="number"
                        min={1}
                        max={99}
                        value={options.copies}
                        onChange={(event) =>
                          setOptions((prev) => ({
                            ...prev,
                            copies: clampInt(Number(event.target.value), 1, 99)
                          }))
                        }
                      />
                      {options.copies > 1 ? (
                        <label className="md-ui-print-checkbox">
                          <input
                            type="checkbox"
                            checked={options.collate}
                            onChange={(event) =>
                              setOptions((prev) => ({
                                ...prev,
                                collate: event.target.checked
                              }))
                            }
                          />
                          <span>逐份打印</span>
                        </label>
                      ) : null}
                    </div>
                  </div>

                  <div className="md-ui-print-row is-top">
                    <span className="md-ui-print-label">页数</span>
                    <div className="md-ui-print-radios">
                      <label className="md-ui-print-radio">
                        <input
                          type="radio"
                          name="md-ui-print-range-mode"
                          checked={options.pageRangeMode === "all"}
                          onChange={() =>
                            setOptions((prev) => ({
                              ...prev,
                              pageRangeMode: "all"
                            }))
                          }
                        />
                        <span>所有 {safeTotalPages} 页</span>
                      </label>

                      <div className="md-ui-print-radio-inline">
                        <label className="md-ui-print-radio">
                          <input
                            type="radio"
                            name="md-ui-print-range-mode"
                            checked={options.pageRangeMode === "range"}
                            onChange={() =>
                              setOptions((prev) => ({
                                ...prev,
                                pageRangeMode: "range"
                              }))
                            }
                          />
                          <span>范围从</span>
                        </label>
                        <input
                          aria-label="打印起始页"
                          className="md-ui-input md-ui-tabular md-ui-print-page-input"
                          type="number"
                          min={1}
                          max={safeTotalPages}
                          value={options.rangeFrom}
                          onFocus={() =>
                            setOptions((prev) => ({
                              ...prev,
                              pageRangeMode: "range"
                            }))
                          }
                          onChange={(event) =>
                            setOptions((prev) => ({
                              ...prev,
                              pageRangeMode: "range",
                              rangeFrom: clampInt(
                                Number(event.target.value),
                                1,
                                safeTotalPages
                              )
                            }))
                          }
                        />
                        <span className="md-ui-print-sep">至</span>
                        <input
                          aria-label="打印结束页"
                          className="md-ui-input md-ui-tabular md-ui-print-page-input"
                          type="number"
                          min={1}
                          max={safeTotalPages}
                          value={options.rangeTo}
                          onFocus={() =>
                            setOptions((prev) => ({
                              ...prev,
                              pageRangeMode: "range"
                            }))
                          }
                          onChange={(event) =>
                            setOptions((prev) => ({
                              ...prev,
                              pageRangeMode: "range",
                              rangeTo: clampInt(
                                Number(event.target.value),
                                1,
                                safeTotalPages
                              )
                            }))
                          }
                        />
                      </div>

                      <label className="md-ui-print-radio">
                        <input
                          type="radio"
                          name="md-ui-print-range-mode"
                          checked={options.pageRangeMode === "selected"}
                          onChange={() =>
                            setOptions((prev) => ({
                              ...prev,
                              pageRangeMode: "selected"
                            }))
                          }
                        />
                        <span>
                          所选页（{formatSelectedPagesSummary(options.selectedPages)}）
                        </span>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="md-ui-field-card">
                  <div className="md-ui-field-card__head">
                    <h3 className="md-ui-field-card__title">色彩与双面处理</h3>
                  </div>
                  <div className="md-ui-field-grid">
                    <div className="md-ui-field">
                      <span>色彩模式</span>
                      <div className="md-ui-print-segmented">
                        <button
                          type="button"
                          className={`md-ui-print-pill${options.colorMode === "color" ? " is-active" : ""}`}
                          onClick={() =>
                            setOptions((prev) => ({
                              ...prev,
                              colorMode: "color"
                            }))
                          }
                        >
                          彩色
                        </button>
                        <button
                          type="button"
                          className={`md-ui-print-pill${options.colorMode === "monochrome" ? " is-active" : ""}`}
                          onClick={() =>
                            setOptions((prev) => ({
                              ...prev,
                              colorMode: "monochrome"
                            }))
                          }
                        >
                          黑白灰度
                        </button>
                      </div>
                    </div>

                    <div className="md-ui-field">
                      <span>双面打印</span>
                      <Select
                        ariaLabel="选择双面打印模式"
                        value={options.duplexMode}
                        groups={DUPLEX_GROUPS}
                        onChange={(value) =>
                          setOptions((prev) => ({
                            ...prev,
                            duplexMode: value as PrintDuplexMode
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="md-ui-field-card">
                <div className="md-ui-field-card__head">
                  <h3 className="md-ui-field-card__title">浏览器打印说明</h3>
                </div>
                <p className="md-ui-print-web-note">
                  受限于浏览器安全沙箱，Web 端无法直接读取本机打印机列表或写入份数、双面与页码参数。点击下方「<strong>调用系统打印</strong>」后，将以与导出完全一致的固定版本 Chromium PDF 排版结果拉起浏览器系统打印面板，您可以在面板中自由选择打印机、纸张目标或另存为 PDF。
                </p>
              </div>
            )}

            {/* 当前排版只读摘要（纸张大小与方向归口排版设置） */}
            <div className="md-ui-print-layout-summary">
              <div className="md-ui-print-layout-summary__info">
                <span className="md-ui-kicker">当前排版摘要（来自排版设置）</span>
                <p>
                  纸张 <strong>{layoutSummary.paperFormat}</strong> · 方向{" "}
                  <strong>{orientationLabel}</strong> · 主题{" "}
                  <strong>{layoutSummary.themeName}</strong>
                </p>
              </div>
              {onOpenLayoutSettings ? (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<IconSliders size={13} />}
                  onClick={onOpenLayoutSettings}
                >
                  去排版设置
                </Button>
              ) : null}
            </div>

            {errorMessage ? (
              <div className="md-ui-print-alert is-error" role="alert">
                <IconAlertCircle size={16} />
                <div>
                  <strong>打印未能启动</strong>
                  <p>{errorMessage}</p>
                </div>
              </div>
            ) : null}
          </section>
        </div>

        <footer className="md-ui-print-dialog__footer">
          <div className="md-ui-print-dialog__footer-left">
            {onSaveAsPdf ? (
              <Button
                variant="secondary"
                size="md"
                icon={<IconDownload size={14} />}
                disabled={printing}
                onClick={onSaveAsPdf}
              >
                另存为 PDF
              </Button>
            ) : null}
          </div>

          <div className="md-ui-print-dialog__footer-right">
            <Button variant="ghost" size="md" disabled={printing} onClick={onClose}>
              取消
            </Button>
            <Button
              variant="primary"
              size="md"
              icon={<IconPrinter size={14} />}
              loading={printing}
              disabled={submitDisabled}
              onClick={() => onSubmit(options)}
            >
              {mode === "desktop" ? "打印" : "调用系统打印"}
            </Button>
          </div>
        </footer>
      </div>
    </div>
  );
}
