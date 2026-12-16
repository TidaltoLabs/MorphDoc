import { useEffect, useId, useMemo, useRef, useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import {
  createMermaidLoader,
  resolveMermaidLayout,
  sanitizeMermaidSource
} from "@tidaltolabs/markdown-document/browser";
import {
  renderStandaloneECharts
} from "@tidaltolabs/markdown-echarts/browser";
import type { StudioPreviewContext } from "@tidaltolabs/morphdoc-ui";
import { SvgBlobPreview } from "./SvgBlobPreview";
import {
  validateEChartsYaml,
  validateMermaidCode
} from "./application-backend";

export interface StudioLivePreviewProps {
  context: StudioPreviewContext;
  mermaidTheme?: string | undefined;
  onDiagnosticsChange?: ((diagnostics: string[]) => void) | undefined;
  onRenderedSvgChange?: ((svg: string | null) => void) | undefined;
}

const getStudioMermaid = createMermaidLoader({ autoFallback: true });

/**
 * 归一化错误文本（折叠连续空白与分号分隔差异），用于识别校验与渲染阶段产出的同源诊断报错。
 */
function normalizeDiagnosticKey(message: string): string {
  return message
    .replace(/[\r\n\t]+/gu, " ")
    .replace(/\s*;\s*/gu, ";")
    .replace(/\s{2,}/gu, " ")
    .trim();
}

/**
 * 对工作室实时校验与图表渲染合并后的诊断文本列表进行语义去重，避免同源 YAML/Mermaid 语法错误重复堆叠。
 */
export function dedupeStudioDiagnostics(messages: readonly string[]): string[] {
  const result: Array<{ raw: string; key: string }> = [];
  for (const rawMessage of messages) {
    const trimmed = rawMessage.trim();
    if (!trimmed) {
      continue;
    }
    const key = normalizeDiagnosticKey(trimmed);
    const existingIdx = result.findIndex(
      (entry) =>
        entry.key === key ||
        entry.key.includes(key) ||
        key.includes(entry.key)
    );
    if (existingIdx < 0) {
      result.push({ raw: trimmed, key });
      continue;
    }
    const existing = result[existingIdx]!;
    if (key.length > existing.key.length && key.includes(existing.key)) {
      // 保留包含更多定位信息的版本，同时在单行与多行等价时优先简洁可读文本
      if (!trimmed.includes("\n") || existing.raw.includes("\n")) {
        result[existingIdx] = { raw: trimmed, key };
      }
    }
  }
  return result.map((item) => item.raw);
}

function renderKaTeXHtml(code: string, displayMode: boolean): {
  html?: string;
  error?: string;
} {
  const trimmed = code.trim();
  if (!trimmed) {
    return { error: "请输入 LaTeX 公式源码后查看实时排版效果" };
  }
  try {
    const html = katex.renderToString(trimmed, {
      displayMode,
      throwOnError: true,
      strict: "ignore",
      trust: false,
      maxExpand: 1000
    });
    return { html };
  } catch (reason: unknown) {
    return {
      error:
        reason instanceof Error
          ? reason.message
          : "LaTeX 公式语法存在错误"
    };
  }
}

/**
 * 四大可视化块工作室右侧实时渲染器：
 * - `front-matter`：交回 `VisualBlockStudioDialog` 内置 5 画像真实封面/版头可视化预览；
 * - `math`：实时通过 KaTeX 渲染块级/行内数学公式并捕获语法错误；
 * - `mermaid`：220ms 防抖并行运行真实浏览器 Mermaid SVG 渲染与 `0.6.0` 静态语法校验；
 * - `echarts`：220ms 防抖并行运行 `renderStandaloneECharts` 真实 SVG 渲染与 `0.6.0` YAML 协议校验。
 */
export function StudioLivePreview({
  context,
  mermaidTheme = "default",
  onDiagnosticsChange,
  onRenderedSvgChange
}: StudioLivePreviewProps) {
  const renderInstanceId = useId().replace(/:/gu, "");
  const seqRef = useRef(0);
  const [svgMarkup, setSvgMarkup] = useState<string>("");
  const [renderError, setRenderError] = useState<string>("");
  const [rendering, setRendering] = useState(false);

  const onDiagnosticsRef = useRef(onDiagnosticsChange);
  const onRenderedSvgRef = useRef(onRenderedSvgChange);
  onDiagnosticsRef.current = onDiagnosticsChange;
  onRenderedSvgRef.current = onRenderedSvgChange;

  const katexState = useMemo(() => {
    if (context.kind !== "math") {
      return undefined;
    }
    return renderKaTeXHtml(context.code, context.mathMode === "block");
  }, [context.code, context.kind, context.mathMode]);

  useEffect(() => {
    if (context.kind === "front-matter") {
      setSvgMarkup("");
      setRenderError("");
      setRendering(false);
      onRenderedSvgRef.current?.(null);
      onDiagnosticsRef.current?.([]);
      return;
    }

    if (context.kind === "math") {
      setSvgMarkup("");
      setRenderError("");
      setRendering(false);
      onRenderedSvgRef.current?.(null);
      onDiagnosticsRef.current?.(
        katexState?.error && context.code.trim() ? [katexState.error] : []
      );
      return;
    }

    const controller = new AbortController();
    const trimmed = context.code.trim();
    if (!trimmed) {
      setSvgMarkup("");
      setRenderError(
        context.kind === "mermaid"
          ? "请输入 Mermaid 图表代码"
          : "请输入 ECharts YAML 配置"
      );
      setRendering(false);
      onRenderedSvgRef.current?.(null);
      onDiagnosticsRef.current?.([]);
      return;
    }

    setSvgMarkup("");
    setRenderError("");
    setRendering(true);
    const timer = window.setTimeout(() => {
      void (async () => {
        const diagnostics: string[] = [];
        try {
          if (context.kind === "mermaid") {
            seqRef.current += 1;
            const diagramId = `morphdoc-studio-mermaid-${renderInstanceId}-${seqRef.current}`;
            const sanitized = sanitizeMermaidSource(trimmed);
            const resolvedLayout = resolveMermaidLayout(
              sanitized,
              context.mermaidLayout
            );

            try {
              const [validationOutcome, renderOutcome] =
                await Promise.allSettled([
                  validateMermaidCode(
                    { code: trimmed, layout: context.mermaidLayout },
                    controller.signal
                  ),
                  (async () => {
                    const mermaid = await getStudioMermaid();
                    mermaid.initialize({
                      startOnLoad: false,
                      securityLevel: "strict",
                      theme: (mermaidTheme as "default") || "default",
                      layout: resolvedLayout
                    });
                    return mermaid.render(diagramId, sanitized);
                  })()
                ]);

              if (controller.signal.aborted) {
                return;
              }

              if (validationOutcome.status === "fulfilled") {
                const validation = validationOutcome.value;
                if (!validation.valid && Array.isArray(validation.errors)) {
                  diagnostics.push(...validation.errors);
                }
                if (Array.isArray(validation.warnings)) {
                  diagnostics.push(...validation.warnings);
                }
              }

              if (renderOutcome.status === "fulfilled" && renderOutcome.value.svg) {
                setSvgMarkup(renderOutcome.value.svg);
                setRenderError("");
                onRenderedSvgRef.current?.(renderOutcome.value.svg);
              } else {
                const reason =
                  renderOutcome.status === "rejected"
                    ? renderOutcome.reason
                    : undefined;
                const message =
                  reason instanceof Error ? reason.message : "Mermaid 图表渲染失败";
                diagnostics.push(message);
                setSvgMarkup("");
                onRenderedSvgRef.current?.(null);
                setRenderError(message);
              }
            } finally {
              // 清理 Mermaid 在失败或中断时可能遗留在 document.body 的临时容器 `#d<id>` / `#<id>`
              document.getElementById(`d${diagramId}`)?.remove();
              document.getElementById(diagramId)?.remove();
            }
          } else {
            const offscreenHost = document.createElement("div");
            offscreenHost.style.cssText =
              "position:fixed;left:-99999px;top:-99999px;width:640px;height:360px;visibility:hidden;";
            document.body.appendChild(offscreenHost);
            try {
              const [validationOutcome, renderOutcome] =
                await Promise.allSettled([
                  validateEChartsYaml({ yaml: trimmed }, controller.signal),
                  renderStandaloneECharts(offscreenHost, trimmed, {
                    theme: context.echartsTheme || "light",
                    width: 640,
                    height: 360,
                    signal: controller.signal
                  })
                ]);

              if (controller.signal.aborted) {
                return;
              }

              if (validationOutcome.status === "fulfilled") {
                const validation = validationOutcome.value;
                if (!validation.valid && Array.isArray(validation.errors)) {
                  diagnostics.push(...validation.errors);
                }
                if (Array.isArray(validation.warnings)) {
                  diagnostics.push(...validation.warnings);
                }
              }

              if (
                renderOutcome.status === "fulfilled" &&
                renderOutcome.value.svg
              ) {
                setSvgMarkup(renderOutcome.value.svg);
                setRenderError("");
                onRenderedSvgRef.current?.(renderOutcome.value.svg);
              } else {
                const reason =
                  renderOutcome.status === "rejected"
                    ? renderOutcome.reason
                    : undefined;
                const message =
                  reason instanceof Error
                    ? reason.message
                    : "ECharts 图表渲染失败";
                diagnostics.push(message);
                setSvgMarkup("");
                onRenderedSvgRef.current?.(null);
                setRenderError(message);
              }
            } finally {
              offscreenHost.remove();
            }
          }

          if (!controller.signal.aborted) {
            onDiagnosticsRef.current?.(dedupeStudioDiagnostics(diagnostics));
          }
        } catch (reason: unknown) {
          if (controller.signal.aborted) {
            return;
          }
          const fallbackMsg =
            reason instanceof Error ? reason.message : "实时图表预览失败";
          setSvgMarkup("");
          onRenderedSvgRef.current?.(null);
          setRenderError(fallbackMsg);
          onDiagnosticsRef.current?.([fallbackMsg]);
        } finally {
          if (!controller.signal.aborted) {
            setRendering(false);
          }
        }
      })();
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    context.code,
    context.echartsTheme,
    context.kind,
    context.mermaidLayout,
    katexState,
    mermaidTheme,
    renderInstanceId
  ]);

  if (context.kind === "front-matter") {
    return null;
  }

  if (context.kind === "math") {
    if (katexState?.error) {
      const showCompactBannerHint =
        Boolean(onDiagnosticsChange) && Boolean(context.code.trim());
      return (
        <div className="studio-live-preview studio-live-preview--error">
          <div className="studio-live-preview__error">
            {showCompactBannerHint
              ? "语法解析失败，请根据上方诊断提示修正公式后自动刷新预览"
              : katexState.error}
          </div>
        </div>
      );
    }
    return (
      <div className="studio-live-preview studio-live-preview--math">
        <div
          className="studio-live-preview__math"
          dangerouslySetInnerHTML={{ __html: katexState?.html ?? "" }}
        />
      </div>
    );
  }

  const hasNonEmptyCode = Boolean(context.code.trim());
  const showCompactRenderHint = Boolean(onDiagnosticsChange) && hasNonEmptyCode;

  return (
    <div className="studio-live-preview">
      {rendering && !svgMarkup ? (
        <div className="studio-live-preview__status">正在生成实时图表预览…</div>
      ) : null}
      {svgMarkup ? (
        <div
          className="studio-live-preview__svg"
          data-studio-rendered={context.kind}
        >
          <SvgBlobPreview
            svg={svgMarkup}
            alt={context.kind === "mermaid" ? "Mermaid 图表预览" : "ECharts 图表预览"}
            className="studio-live-preview__img"
          />
        </div>
      ) : null}
      {renderError && !svgMarkup ? (
        <div className="studio-live-preview__error">
          {showCompactRenderHint
            ? "语法解析失败，请根据上方诊断提示修正代码后自动刷新预览"
            : renderError}
        </div>
      ) : null}
    </div>
  );
}
