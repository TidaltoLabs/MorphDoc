import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";
import { formatShortcut, useHostCapabilities } from "../host";
import { Badge } from "../primitives/Badge";
import { Button, IconButton } from "../primitives/Button";
import {
  IconAlertCircle,
  IconCheckCircle,
  IconClose,
  IconCopy,
  IconDownload
} from "../primitives/Icons";
import { SegmentedControl } from "../primitives/SegmentedControl";
import { Select } from "../primitives/Select";
import { useModalLayer } from "../primitives/useModalLayer";
import type { VisualStudioKind } from "./MarkdownToolbar";
import { EChartsQuickBar } from "./studio/EChartsQuickBar";
import {
  FrontMatterBuiltInPreview,
  FrontMatterStudioForm
} from "./studio/FrontMatterStudioForm";
import { MathQuickBar } from "./studio/MathQuickBar";
import { MermaidQuickBar } from "./studio/MermaidQuickBar";
import {
  DEFAULT_ECHARTS_TEMPLATES,
  ECHARTS_HEIGHT_OPTIONS,
  ECHARTS_THEME_OPTIONS,
  appendEChartsSampleSeries,
  inspectEChartsYaml,
  patchEChartsYaml
} from "@tidaltolabs/markdown-echarts/studio";
import {
  DEFAULT_FRONT_MATTER_YAML,
  FRONT_MATTER_PROFILE_OPTIONS,
  buildSampleFrontMatter,
  createEmptyFrontMatterForm,
  parseFrontMatterYaml,
  serializeFrontMatterYaml,
  type FrontMatterFormValue,
  type FrontMatterProfileKind
} from "@tidaltolabs/markdown-document/front-matter";
import {
  DEFAULT_MATH_SAMPLE,
  MATH_TOOL_GROUPS,
  type MathToolGroupId
} from "./studio/math-snippets";
import {
  DEFAULT_MERMAID_TEMPLATES,
  detectMermaidDiagramType,
  detectMermaidFlowchartDirection,
  setMermaidFlowchartDirection,
  type MermaidFlowchartDirection
} from "@tidaltolabs/markdown-mermaid/studio";
import { VISUAL_STUDIO_META } from "./studio/studio-meta";

export type {
  FrontMatterFormValue,
  FrontMatterProfileKind
} from "@tidaltolabs/markdown-document/front-matter";
export {
  createEmptyFrontMatterForm,
  parseFrontMatterYaml,
  serializeFrontMatterYaml
} from "@tidaltolabs/markdown-document/front-matter";

/** 数学公式插入模式。 */
export type MathFormulaMode = "block" | "inline";

/** Mermaid 图表布局引擎选项。 */
export type MermaidLayoutEngine = "dagre" | "elk";

/** ECharts 图表主题 ID（对齐 `@tidaltolabs/markdown-echarts` 内置与预设主题）。 */
export type EChartsStudioTheme = string;

export interface StudioPreviewContext {
  kind: VisualStudioKind;
  code: string;
  frontMatter: FrontMatterFormValue;
  mermaidLayout: MermaidLayoutEngine;
  echartsTheme: EChartsStudioTheme;
  mathMode: MathFormulaMode;
}

export interface VisualStudioApplyResult {
  kind: VisualStudioKind;
  code: string;
  frontMatter: FrontMatterFormValue;
  mermaidLayout: MermaidLayoutEngine;
  echartsTheme: EChartsStudioTheme;
  mathMode: MathFormulaMode;
}

export interface VisualBlockStudioDialogProps {
  /** 是否打开工作室弹窗 */
  open: boolean;
  /** 当前工作室类型 */
  kind: VisualStudioKind;
  /** 可选：区分不同块会话的稳定键（同内容不同围栏切换时可靠重置草稿） */
  sessionKey?: string | number | undefined;
  /** 初始源码内容（Front Matter YAML 正文 / Mermaid 源码 / ECharts YAML / LaTeX 公式） */
  initialCode?: string | undefined;
  /** 当前光标命中的块是否已存在，影响标题栏徽章及按钮文案（已有空块保留空串不强填模板） */
  editingExistingBlock?: boolean | undefined;
  /** 初始数学公式模式 */
  initialMathMode?: MathFormulaMode | undefined;
  /** 初始 Mermaid 布局引擎 */
  initialMermaidLayout?: MermaidLayoutEngine | undefined;
  /** 初始 ECharts 主题 */
  initialEChartsTheme?: EChartsStudioTheme | undefined;
  /** 可选：宿主/服务端提供的完整 ECharts 主题清单（未传时使用内置默认列表） */
  echartsThemes?: Array<{ value: string; label: string }> | undefined;
  /** 外部注入的诊断或错误信息 */
  diagnostics?: string[] | string | undefined;
  /** 可选：宿主或 Storybook 注入的实时渲染预览内容 */
  renderPreview?: ((context: StudioPreviewContext) => ReactNode) | undefined;
  /** 可选：快捷复制当前图表预览图片为 PNG（仅 Mermaid / ECharts 展示入口） */
  onCopyPreviewImage?: ((context: StudioPreviewContext) => void) | undefined;
  /** 可选：快捷将当前图表另存为高清图片（仅 Mermaid / ECharts 展示入口） */
  onExportPreviewImage?: ((context: StudioPreviewContext) => void) | undefined;
  /** 当内部源码、布局或模式变化时通知外部（供实时异步渲染与校验使用） */
  onDraftChange?: ((context: StudioPreviewContext) => void) | undefined;
  /** 应用修改或插入文档 */
  onApply: (result: VisualStudioApplyResult) => void;
  /** 关闭弹窗 */
  onClose: () => void;
}

function getDefaultCodeForKind(kind: VisualStudioKind): string {
  switch (kind) {
    case "front-matter":
      return DEFAULT_FRONT_MATTER_YAML;
    case "mermaid":
      return DEFAULT_MERMAID_TEMPLATES[0]!.code;
    case "echarts":
      return DEFAULT_ECHARTS_TEMPLATES[0]!.code;
    case "math":
      return DEFAULT_MATH_SAMPLE;
  }
}

function resolveInitialCode(
  kind: VisualStudioKind,
  initialCode: string | undefined,
  editingExistingBlock: boolean
): string {
  if (editingExistingBlock) {
    return initialCode ?? "";
  }
  return initialCode !== undefined && initialCode.trim().length > 0
    ? initialCode
    : getDefaultCodeForKind(kind);
}

function normalizeEChartsTheme(
  candidate: string | undefined,
  fallback = "editorial"
): string {
  if (!candidate || candidate === "default" || candidate === "document") {
    return fallback;
  }
  return candidate;
}

/**
 * 统一居中双栏可视化块工作室弹窗：
 * - 覆盖 Front Matter（含 4 类公文/简报/项目/投标扩展 Profile）、Mermaid、ECharts 与 KaTeX 数学公式；
 * - 遵循 A2 C25：仅在 UI 壳层暴露 `renderPreview` 渲染插槽与 `diagnostics` 诊断，不捆绑重型图表库；
 * - 通过 `useModalLayer` 实现多层浮窗独立 `Escape` / `Mod+Enter` 消费与中文 IME 保护。
 */
export function VisualBlockStudioDialog({
  open,
  kind,
  sessionKey,
  initialCode,
  editingExistingBlock = false,
  initialMathMode = "block",
  initialMermaidLayout = "dagre",
  initialEChartsTheme = "editorial",
  echartsThemes,
  diagnostics,
  renderPreview,
  onCopyPreviewImage,
  onExportPreviewImage,
  onDraftChange,
  onApply,
  onClose
}: VisualBlockStudioDialogProps) {
  const titleId = useId();
  const host = useHostCapabilities();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const rafRef = useRef<number | null>(null);

  const sessionSignature = open
    ? `${kind}::${sessionKey ?? ""}::${editingExistingBlock ? "edit" : "new"}::${initialCode ?? ""}::${initialMermaidLayout}::${initialEChartsTheme}::${initialMathMode}`
    : "closed";

  const [lastSignature, setLastSignature] = useState(sessionSignature);
  const [frontMatterTab, setFrontMatterTab] = useState<"form" | "yaml">("form");
  const [mathToolGroup, setMathToolGroup] =
    useState<MathToolGroupId>("structure");

  const resolvedInitCode = resolveInitialCode(
    kind,
    initialCode,
    editingExistingBlock
  );
  const resolvedInitEChartsTheme =
    kind === "echarts"
      ? (inspectEChartsYaml(resolvedInitCode).explicitTheme ??
        normalizeEChartsTheme(initialEChartsTheme))
      : normalizeEChartsTheme(initialEChartsTheme);

  const [code, setCode] = useState<string>(resolvedInitCode);
  const [frontMatter, setFrontMatter] = useState<FrontMatterFormValue>(() =>
    parseFrontMatterYaml(
      kind === "front-matter"
        ? resolvedInitCode
        : DEFAULT_FRONT_MATTER_YAML
    )
  );
  const [mermaidLayout, setMermaidLayout] =
    useState<MermaidLayoutEngine>(initialMermaidLayout);
  const [echartsTheme, setEChartsTheme] = useState<EChartsStudioTheme>(
    resolvedInitEChartsTheme
  );
  const [mathMode, setMathMode] = useState<MathFormulaMode>(initialMathMode);

  // 在 render 期同步重置跨会话草稿态，确保首轮 effect/预览绝不吐出上一次会话的脏上下文
  if (sessionSignature !== lastSignature) {
    setLastSignature(sessionSignature);
    if (open) {
      setCode(resolvedInitCode);
      if (kind === "front-matter") {
        setFrontMatter(parseFrontMatterYaml(resolvedInitCode));
        setFrontMatterTab("form");
      }
      setMermaidLayout(initialMermaidLayout);
      setEChartsTheme(resolvedInitEChartsTheme);
      setMathMode(initialMathMode);
    }
  }

  useEffect(() => {
    return () => {
      if (rafRef.current !== null && typeof window !== "undefined") {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const diagnosticList = useMemo(() => {
    if (!diagnostics) {
      return [];
    }
    return Array.isArray(diagnostics)
      ? diagnostics.filter(Boolean)
      : [diagnostics].filter(Boolean);
  }, [diagnostics]);

  const activeContext = useMemo<StudioPreviewContext>(
    () => ({
      kind,
      code,
      frontMatter,
      mermaidLayout,
      echartsTheme,
      mathMode
    }),
    [kind, code, frontMatter, mermaidLayout, echartsTheme, mathMode]
  );

  useEffect(() => {
    if (!open || !onDraftChange) {
      return;
    }
    onDraftChange(activeContext);
  }, [open, activeContext, onDraftChange]);

  const handleApply = useCallback(() => {
    const finalCode =
      kind === "front-matter" && frontMatterTab === "form"
        ? serializeFrontMatterYaml(frontMatter)
        : code;
    onApply({
      kind,
      code: finalCode,
      frontMatter:
        kind === "front-matter"
          ? frontMatterTab === "yaml"
            ? parseFrontMatterYaml(finalCode)
            : frontMatter
          : frontMatter,
      mermaidLayout,
      echartsTheme,
      mathMode
    });
  }, [
    code,
    echartsTheme,
    frontMatter,
    frontMatterTab,
    kind,
    mathMode,
    mermaidLayout,
    onApply
  ]);

  useModalLayer({
    open,
    onEscape: onClose,
    onModEnter: handleApply
  });

  const echartsState = useMemo(
    () => (kind === "echarts" ? inspectEChartsYaml(code) : null),
    [kind, code]
  );

  const mermaidType = useMemo(
    () => (kind === "mermaid" ? detectMermaidDiagramType(code) : "flowchart"),
    [kind, code]
  );

  const mermaidDirection = useMemo<MermaidFlowchartDirection>(
    () =>
      kind === "mermaid" && mermaidType === "flowchart"
        ? detectMermaidFlowchartDirection(code)
        : "LR",
    [kind, mermaidType, code]
  );

  const themeOptions = useMemo(() => {
    const base =
      echartsThemes && echartsThemes.length > 0
        ? echartsThemes
        : ECHARTS_THEME_OPTIONS;
    if (echartsTheme && !base.some((item) => item.value === echartsTheme)) {
      return [{ value: echartsTheme, label: echartsTheme }, ...base];
    }
    return base;
  }, [echartsTheme, echartsThemes]);

  if (!open) {
    return null;
  }

  const meta = VISUAL_STUDIO_META[kind];

  const updateFrontMatterField = (patch: Partial<FrontMatterFormValue>) => {
    const next = { ...frontMatter, ...patch };
    setFrontMatter(next);
    setCode(serializeFrontMatterYaml(next));
  };

  const scheduleSelection = (targetPos: number) => {
    const textarea = textareaRef.current;
    if (!textarea || typeof window === "undefined") {
      return;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      textarea.focus();
      textarea.setSelectionRange(targetPos, targetPos);
    });
  };

  const insertAtCursor = (snippet: string) => {
    const textarea = textareaRef.current;
    const isLineBlock = snippet.startsWith("\n");
    if (!textarea) {
      setCode((prev) => {
        if (!prev) return snippet.replace(/^\n/u, "");
        return isLineBlock
          ? `${prev.replace(/\n+$/u, "")}${snippet}`
          : `${prev} ${snippet}`;
      });
      return;
    }

    const start = textarea.selectionStart ?? code.length;
    const end = textarea.selectionEnd ?? code.length;

    // 行级图元在光标停于首行前（例如刚切模板后 start===0）时自动追加至末尾，防破坏首行图型声明
    if (isLineBlock && start === 0 && end === 0 && code.trim().length > 0) {
      const cleanBase = code.replace(/\n+$/u, "");
      const next = `${cleanBase}${snippet}`;
      setCode(next);
      scheduleSelection(next.length);
      return;
    }

    const before = code.slice(0, start);
    const after = code.slice(end);
    const leadingText =
      isLineBlock && before.endsWith("\n") ? snippet.slice(1) : snippet;
    const needsTrailingNewline =
      isLineBlock && after.length > 0 && !after.startsWith("\n");
    const inserted = `${leadingText}${needsTrailingNewline ? "\n" : ""}`;
    const next = `${before}${inserted}${after}`;
    setCode(next);
    scheduleSelection(start + inserted.length);
  };

  const renderFallbackPreview = () => {
    if (renderPreview) {
      const customPreview = renderPreview(activeContext);
      if (customPreview !== undefined && customPreview !== null) {
        return customPreview;
      }
    }

    if (kind === "front-matter") {
      return <FrontMatterBuiltInPreview frontMatter={frontMatter} />;
    }

    return (
      <div className="md-ui-studio-code-preview">
        <div className="md-ui-studio-code-preview__meta">
          <Badge tone="accent">
            {kind === "mermaid"
              ? `布局：${mermaidLayout.toUpperCase()}`
              : kind === "echarts"
                ? `主题：${echartsTheme}`
                : mathMode === "block"
                  ? "块级公式 $$...$$"
                  : "行内公式 $...$"}
          </Badge>
          <span>实时预览渲染插槽（宿主接入后渲染真实 SVG / Canvas / KaTeX）</span>
        </div>
        <pre>{code}</pre>
      </div>
    );
  };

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
        className="md-ui-studio-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="md-ui-studio-dialog__header">
          <div className="md-ui-studio-dialog__title-group">
            <span className="md-ui-studio-dialog__icon">
              {meta.renderIcon(17)}
            </span>
            <div>
              <span className="md-ui-kicker">{meta.kicker}</span>
              <h2 id={titleId} className="md-ui-studio-dialog__title">
                {meta.title}
              </h2>
            </div>
          </div>
          <div className="md-ui-studio-dialog__header-actions">
            <Badge tone={editingExistingBlock ? "accent" : "neutral"}>
              {editingExistingBlock ? "编辑当前光标块" : "新建插入块"}
            </Badge>
            <IconButton
              label="关闭工作室弹窗"
              icon={<IconClose size={15} />}
              onClick={onClose}
            />
          </div>
        </header>

        {/* 控制与模板快捷栏 */}
        <div className="md-ui-studio-dialog__toolbar">
          {kind === "front-matter" ? (
            <>
              <SegmentedControl
                size="sm"
                ariaLabel="Front Matter 编辑视图切换"
                value={frontMatterTab}
                options={[
                  { value: "form", label: "表单视图" },
                  { value: "yaml", label: "YAML 源码" }
                ]}
                onChange={(nextTab) => {
                  const target = nextTab as "form" | "yaml";
                  if (target === "yaml") {
                    setCode(serializeFrontMatterYaml(frontMatter));
                  } else {
                    setFrontMatter(parseFrontMatterYaml(code));
                  }
                  setFrontMatterTab(target);
                }}
              />
              <div className="md-ui-studio-dialog__control">
                <span>文档形态</span>
                <Select
                  ariaLabel="选择文档封面形态"
                  density="sm"
                  popoverMinWidth={168}
                  value={frontMatter.profile}
                  options={FRONT_MATTER_PROFILE_OPTIONS.map((item) => ({
                    value: item.value,
                    label: item.label
                  }))}
                  onChange={(val) =>
                    updateFrontMatterField({
                      profile: val as FrontMatterProfileKind
                    })
                  }
                />
              </div>
              <div className="md-ui-studio-dialog__chips">
                <button
                  type="button"
                  className="md-ui-chip"
                  onClick={() => {
                    const sample = buildSampleFrontMatter(frontMatter.profile);
                    sample.extraTopLevelLines = frontMatter.extraTopLevelLines;
                    sample.extraDocumentLines = frontMatter.extraDocumentLines;
                    setFrontMatter(sample);
                    setCode(serializeFrontMatterYaml(sample));
                  }}
                >
                  填入示例封面
                </button>
                <button
                  type="button"
                  className="md-ui-chip"
                  onClick={() => {
                    const empty = createEmptyFrontMatterForm(
                      frontMatter.profile
                    );
                    empty.extraTopLevelLines = frontMatter.extraTopLevelLines;
                    empty.extraDocumentLines = frontMatter.extraDocumentLines;
                    setFrontMatter(empty);
                    setCode(serializeFrontMatterYaml(empty));
                  }}
                >
                  清空字段
                </button>
              </div>
            </>
          ) : null}

          {kind === "mermaid" ? (
            <>
              <div
                className="md-ui-studio-dialog__chips"
                aria-label="Mermaid 预设模板"
              >
                {DEFAULT_MERMAID_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`md-ui-chip${code.trim() === tpl.code.trim() ? " is-active" : ""}`}
                    onClick={() => setCode(tpl.code)}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
              <SegmentedControl
                size="sm"
                ariaLabel="Mermaid 布局引擎"
                value={mermaidLayout}
                options={[
                  { value: "dagre", label: "Dagre 经典" },
                  { value: "elk", label: "ELK 精密" }
                ]}
                onChange={(val) =>
                  setMermaidLayout(val as MermaidLayoutEngine)
                }
              />
            </>
          ) : null}

          {kind === "echarts" ? (
            <>
              <div
                className="md-ui-studio-dialog__chips"
                aria-label="ECharts 预设图表模板"
              >
                {DEFAULT_ECHARTS_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`md-ui-chip${code.trim() === tpl.code.trim() ? " is-active" : ""}`}
                    onClick={() => {
                      setCode(tpl.code);
                      const nextInfo = inspectEChartsYaml(tpl.code);
                      if (nextInfo.explicitTheme) {
                        setEChartsTheme(nextInfo.explicitTheme);
                      }
                    }}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
              <div className="md-ui-studio-dialog__controls-row">
                <div className="md-ui-studio-dialog__control">
                  <span>高度</span>
                  <Select
                    ariaLabel="ECharts 图表高度"
                    density="sm"
                    popoverMinWidth={124}
                    value={echartsState?.height ?? "80mm"}
                    options={ECHARTS_HEIGHT_OPTIONS}
                    onChange={(val) =>
                      setCode((prev) => patchEChartsYaml(prev, { height: val }))
                    }
                  />
                </div>
                <div className="md-ui-studio-dialog__control">
                  <span>配色主题</span>
                  <Select
                    ariaLabel="ECharts 图表主题"
                    density="sm"
                    popoverMinWidth={172}
                    value={echartsTheme}
                    options={themeOptions}
                    onChange={(val) => {
                      setEChartsTheme(val);
                      setCode((prev) => patchEChartsYaml(prev, { theme: val }));
                    }}
                  />
                </div>
              </div>
            </>
          ) : null}

          {kind === "math" ? (
            <>
              <SegmentedControl
                size="sm"
                ariaLabel="数学公式语法模式"
                value={mathMode}
                options={[
                  { value: "block", label: "块级公式 $$" },
                  { value: "inline", label: "行内公式 $" }
                ]}
                onChange={(val) => setMathMode(val as MathFormulaMode)}
              />
              <SegmentedControl
                size="sm"
                ariaLabel="数学公式工具分组"
                value={mathToolGroup}
                options={MATH_TOOL_GROUPS.map((grp) => ({
                  value: grp.id,
                  label: grp.label
                }))}
                onChange={(val) => setMathToolGroup(val as MathToolGroupId)}
              />
            </>
          ) : null}
        </div>

        {/* 双栏主体：左侧源码/表单 ∥ 右侧实时预览 */}
        <div className="md-ui-studio-dialog__main">
          <section className="md-ui-studio-dialog__pane md-ui-studio-dialog__pane--editor">
            <div className="md-ui-studio-dialog__pane-head">
              <strong>
                {kind === "front-matter" && frontMatterTab === "form"
                  ? "结构化封面字段"
                  : kind === "math"
                    ? "LaTeX 公式编辑区"
                    : "配置与代码编辑区"}
              </strong>
              <span className="md-ui-studio-dialog__pane-sub">
                {kind === "front-matter" && frontMatterTab === "form"
                  ? "支持实时双向同步至 YAML"
                  : `共 ${code.split("\n").length} 行`}
              </span>
            </div>

            {kind === "front-matter" && frontMatterTab === "form" ? (
              <FrontMatterStudioForm
                value={frontMatter}
                onChangeField={updateFrontMatterField}
              />
            ) : (
              <>
                {kind === "echarts" && echartsState ? (
                  <EChartsQuickBar
                    state={echartsState}
                    onPatch={(patch) =>
                      setCode((prev) => patchEChartsYaml(prev, patch))
                    }
                    onAppendSeries={() =>
                      setCode((prev) => appendEChartsSampleSeries(prev))
                    }
                  />
                ) : null}

                {kind === "mermaid" ? (
                  <MermaidQuickBar
                    diagramType={mermaidType}
                    direction={mermaidDirection}
                    onChangeDirection={(dir) =>
                      setCode((prev) => setMermaidFlowchartDirection(prev, dir))
                    }
                    onInsertSnippet={insertAtCursor}
                  />
                ) : null}

                {kind === "math" ? (
                  <MathQuickBar
                    groupId={mathToolGroup}
                    onInsertSnippet={insertAtCursor}
                  />
                ) : null}

                <textarea
                  ref={textareaRef}
                  className="md-ui-studio-dialog__code"
                  aria-label={`${meta.title}源码输入框`}
                  spellCheck={false}
                  value={code}
                  onChange={(event) => {
                    const next = event.target.value;
                    setCode(next);
                    if (kind === "front-matter") {
                      setFrontMatter(parseFrontMatterYaml(next));
                    } else if (kind === "echarts") {
                      const nextTheme = inspectEChartsYaml(next).explicitTheme;
                      if (nextTheme) {
                        setEChartsTheme(nextTheme);
                      }
                    }
                  }}
                />
              </>
            )}
          </section>

          <section className="md-ui-studio-dialog__pane md-ui-studio-dialog__pane--preview">
            <div className="md-ui-studio-dialog__pane-head">
              <strong>实时预览</strong>
              <div className="md-ui-studio-dialog__pane-actions">
                {(kind === "mermaid" || kind === "echarts") &&
                onCopyPreviewImage ? (
                  <button
                    type="button"
                    className="md-ui-studio-toggle-btn"
                    onClick={() => onCopyPreviewImage(activeContext)}
                  >
                    <IconCopy size={12} /> 复制图片
                  </button>
                ) : null}
                {(kind === "mermaid" || kind === "echarts") &&
                onExportPreviewImage ? (
                  <button
                    type="button"
                    className="md-ui-studio-toggle-btn"
                    onClick={() => onExportPreviewImage(activeContext)}
                  >
                    <IconDownload size={12} /> 导出图片
                  </button>
                ) : null}
                <Badge tone={diagnosticList.length > 0 ? "warning" : "success"}>
                  {diagnosticList.length > 0 ? (
                    <>
                      <IconAlertCircle size={12} /> 发现{" "}
                      {diagnosticList.length} 项提示
                    </>
                  ) : (
                    <>
                      <IconCheckCircle size={12} /> 渲染就绪
                    </>
                  )}
                </Badge>
              </div>
            </div>

            {diagnosticList.length > 0 ? (
              <div className="md-ui-studio-dialog__diagnostics" role="alert">
                <IconAlertCircle size={15} />
                <div>
                  {diagnosticList.map((msg, idx) => (
                    <p key={idx}>{msg}</p>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="md-ui-studio-dialog__preview-canvas">
              {renderFallbackPreview()}
            </div>
          </section>
        </div>

        <footer className="md-ui-studio-dialog__footer">
          <span className="md-ui-studio-dialog__shortcut">
            快捷键：{formatShortcut("Mod+Enter", host.platform)} 应用写入，Esc 取消
          </span>
          <div className="md-ui-studio-dialog__footer-actions">
            <Button variant="ghost" onClick={onClose}>
              取消
            </Button>
            <Button variant="primary" onClick={handleApply}>
              {editingExistingBlock ? "更新并写回源码" : "插入文档"}
            </Button>
          </div>
        </footer>
      </div>
    </div>
  );
}
