import {
  MERMAID_DIAGRAM_PALETTES,
  detectMermaidDiagramType,
  detectMermaidFlowchartDirection,
  inspectEChartsYaml,
  type StudioPreviewContext
} from "../src";

/** 从 Mermaid 源码中提取用于实时预览示意图展示的代表节点文案（最多 3 个）。 */
function extractMermaidNodeLabels(code: string): [string, string, string] {
  const candidates: string[] = [];
  const labelPattern = /(?:\["([^"\n]+)"\]|\[([^\]\n]+)\]|\{"([^"\n]+)"\}|\{([^\}\n]+)\}|\("([^"\n]+)"\)|participant\s+([A-Za-z0-9_\u4e00-\u9fa5-]+)|class\s+([A-Za-z0-9_]+))/g;
  let m: RegExpExecArray | null = null;
  while ((m = labelPattern.exec(code)) !== null && candidates.length < 3) {
    const raw = (m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5] ?? m[6] ?? m[7] ?? "").trim();
    if (raw && !candidates.includes(raw)) {
      candidates.push(raw.length > 8 ? `${raw.slice(0, 7)}…` : raw);
    }
  }
  return [
    candidates[0] ?? "输入节点",
    candidates[1] ?? "处理流程",
    candidates[2] ?? "输出产物"
  ];
}

interface ParsedStorySeries {
  name: string;
  type: "bar" | "line" | "pie" | "radar";
  values: number[];
}

/** 轻量解析 ECharts YAML 中的类目与系列数据，以便 Storybook 动态响应参数调节。 */
function parseStoryEChartsData(code: string): {
  categories: string[];
  series: ParsedStorySeries[];
} {
  const lines = code.replace(/\r\n?/g, "\n").split("\n");
  let categories: string[] = [];
  const series: ParsedStorySeries[] = [];
  let inSeries = false;
  let current: ParsedStorySeries | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const xDataMatch = /^data:\s*\[([^\]]+)\]/.exec(trimmed);
    if (!inSeries && xDataMatch?.[1]) {
      categories = xDataMatch[1]
        .split(",")
        .map((s) => s.trim().replace(/^['"]|['"]$/g, ""))
        .filter(Boolean)
        .slice(0, 6);
      continue;
    }
    if (/^series:\s*$/.test(trimmed)) {
      inSeries = true;
      continue;
    }
    if (inSeries) {
      if (/^[a-zA-Z0-9_-]+\s*:/.test(trimmed) && !rawLine.startsWith(" ")) {
        inSeries = false;
        continue;
      }
      if (trimmed.startsWith("- ")) {
        if (current) {
          series.push(current);
        }
        current = {
          name: `系列 ${series.length + 1}`,
          type: "bar",
          values: [42, 68, 54, 86]
        };
        const inlineName = /^-\s*name:\s*(.+)$/.exec(trimmed);
        if (inlineName?.[1]) {
          current.name = inlineName[1].trim().replace(/^['"]|['"]$/g, "");
        }
        continue;
      }
      if (current) {
        const nameMatch = /^name:\s*(.+)$/.exec(trimmed);
        if (nameMatch?.[1]) {
          current.name = nameMatch[1].trim().replace(/^['"]|['"]$/g, "");
        }
        const typeMatch = /^type:\s*(.+)$/.exec(trimmed);
        if (typeMatch?.[1]) {
          const t = typeMatch[1].trim();
          if (t === "line" || t === "pie" || t === "radar" || t === "bar") {
            current.type = t;
          }
        }
        const valMatch = /^data:\s*\[([^\]]+)\]/.exec(trimmed);
        if (valMatch?.[1]) {
          const nums = valMatch[1]
            .split(",")
            .map((v) => Number(v.trim()))
            .filter((n) => Number.isFinite(n));
          if (nums.length > 0) {
            current.values = nums.slice(0, 6);
          }
        }
      }
    }
  }
  if (current) {
    series.push(current);
  }
  if (categories.length === 0) {
    categories = ["Q1", "Q2", "Q3", "Q4"];
  }
  if (series.length === 0) {
    series.push({
      name: "指标",
      type: "bar",
      values: [42, 58, 72, 90]
    });
  }
  return { categories, series };
}

const CHART_PALETTE = ["#1d4b58", "#2c6f7e", "#4690a0", "#7bb3be", "#9fc9d1"];

/**
 * Storybook 共享实时可视化工作室预览渲染器：
 * - `front-matter` 返回 `undefined`，由 `VisualBlockStudioDialog` 自动回退内置封面预览卡；
 * - `mermaid` / `echarts` / `math` 根据当前草稿动态重绘矢量预览与参数标签。
 */
export function renderStudioStoryPreview(
  ctx: StudioPreviewContext,
  options?: { compact?: boolean | undefined }
) {
  const compact = Boolean(options?.compact);
  if (ctx.kind === "front-matter") {
    return undefined;
  }

  if (ctx.kind === "mermaid") {
    const diagramType = detectMermaidDiagramType(ctx.code);
    const direction = detectMermaidFlowchartDirection(ctx.code);
    const isVertical =
      diagramType === "flowchart" && (direction === "TD" || direction === "BT");
    const typeLabel = MERMAID_DIAGRAM_PALETTES[diagramType].label;
    const [n1, n2, n3] = extractMermaidNodeLabels(ctx.code);

    return (
      <div
        style={{
          padding: compact ? 10 : 18,
          borderRadius: 12,
          border: compact ? 0 : "1px solid var(--md-ui-border-default)",
          background: compact ? "transparent" : "var(--md-ui-bg-elevated)"
        }}
      >
        {!compact ? (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginBottom: 12,
              fontSize: 12,
              color: "var(--md-ui-fg-muted)"
            }}
          >
            <span>
              Mermaid 实时预览 · {typeLabel}
              {diagramType === "flowchart" ? ` (${direction})` : ""}
            </span>
            <span>布局引擎：{ctx.mermaidLayout.toUpperCase()}</span>
          </div>
        ) : null}

        {isVertical ? (
          <svg viewBox="0 0 360 190" width="100%" height="182" aria-hidden="true">
            <rect
              x="92"
              y="8"
              width="176"
              height="38"
              rx="8"
              fill="var(--md-ui-accent-primary-soft)"
              stroke="var(--md-ui-accent-primary)"
            />
            <text x="180" y="31" textAnchor="middle" fill="currentColor" fontSize="12">
              {n1}
            </text>
            <path d="M180 46v26" stroke="var(--md-ui-accent-primary)" strokeWidth="2" />
            <polygon points="175,68 185,68 180,75" fill="var(--md-ui-accent-primary)" />
            <rect
              x="92"
              y="76"
              width="176"
              height="38"
              rx="8"
              fill="var(--md-ui-bg-surface)"
              stroke="var(--md-ui-border-strong)"
            />
            <text x="180" y="99" textAnchor="middle" fill="currentColor" fontSize="12">
              {n2}
            </text>
            <path d="M180 114v26" stroke="var(--md-ui-accent-primary)" strokeWidth="2" />
            <polygon points="175,136 185,136 180,143" fill="var(--md-ui-accent-primary)" />
            <rect
              x="92"
              y="144"
              width="176"
              height="38"
              rx="8"
              fill="var(--md-ui-bg-surface)"
              stroke="var(--md-ui-border-strong)"
            />
            <text x="180" y="167" textAnchor="middle" fill="currentColor" fontSize="12">
              {n3}
            </text>
          </svg>
        ) : (
          <svg
            viewBox="0 0 420 112"
            width="100%"
            height={compact ? "94" : "114"}
            aria-hidden="true"
          >
            <rect
              x="10"
              y="34"
              width="112"
              height="42"
              rx="8"
              fill="var(--md-ui-accent-primary-soft)"
              stroke="var(--md-ui-accent-primary)"
            />
            <text x="66" y="59" textAnchor="middle" fill="currentColor" fontSize="10.5">
              {n1}
            </text>
            <path d="M122 55h36" stroke="var(--md-ui-accent-primary)" strokeWidth="2" />
            <rect
              x="158"
              y="34"
              width="104"
              height="42"
              rx="8"
              fill="var(--md-ui-bg-surface)"
              stroke="var(--md-ui-border-strong)"
            />
            <text x="210" y="59" textAnchor="middle" fill="currentColor" fontSize="10.5">
              {n2}
            </text>
            <path d="M262 55h36" stroke="var(--md-ui-accent-primary)" strokeWidth="2" />
            <rect
              x="298"
              y="34"
              width="112"
              height="42"
              rx="8"
              fill="var(--md-ui-bg-surface)"
              stroke="var(--md-ui-border-strong)"
            />
            <text x="354" y="59" textAnchor="middle" fill="currentColor" fontSize="10.5">
              {n3}
            </text>
          </svg>
        )}

        {!compact ? (
          <pre
            style={{
              marginTop: 12,
              padding: 10,
              borderRadius: 8,
              background: "var(--md-ui-bg-subtle)",
              fontSize: 12,
              overflow: "auto"
            }}
          >
            {ctx.code}
          </pre>
        ) : null}
      </div>
    );
  }

  if (ctx.kind === "echarts") {
    const info = inspectEChartsYaml(ctx.code);
    const parsed = parseStoryEChartsData(ctx.code);
    const firstSeries = parsed.series[0]!;
    const maxVal = Math.max(
      1,
      ...parsed.series.flatMap((s) => s.values)
    );
    const legendBlock = info.legendShow ? (
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent:
            info.legendPosition === "left"
              ? "flex-start"
              : info.legendPosition === "right"
                ? "flex-end"
                : "center",
          gap: 10,
          margin: "4px 0",
          fontSize: 11,
          color: "var(--md-ui-fg-secondary)"
        }}
      >
        {parsed.series.map((s, idx) => (
          <span
            key={`${s.name}-${idx}`}
            style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: 2,
                background: CHART_PALETTE[idx % CHART_PALETTE.length]
              }}
            />
            {s.name}
          </span>
        ))}
      </div>
    ) : null;

    return (
      <div
        style={{
          padding: compact ? 2 : 18,
          borderRadius: 12,
          border: compact ? 0 : "1px solid var(--md-ui-border-default)",
          background: compact ? "transparent" : "var(--md-ui-bg-elevated)"
        }}
      >
        {!compact ? (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginBottom: 10,
              fontSize: 12,
              color: "var(--md-ui-fg-muted)"
            }}
          >
            <span>
              ECharts 实时预览 · 主题 {info.theme} · 高度 {info.height}
            </span>
            <span>
              系列：{parsed.series.length} · 图例：
              {info.legendShow ? `开启(${info.legendPosition})` : "关闭"} · 标签：
              {info.dataLabelShow ? "开" : "关"}
            </span>
          </div>
        ) : null}

        {info.titleText ? (
          <div
            style={{
              textAlign: "center",
              fontWeight: 700,
              fontSize: 15,
              marginBottom: 4
            }}
          >
            {info.titleText}
          </div>
        ) : null}

        {info.legendPosition !== "bottom" ? legendBlock : null}

        {info.cartesian && (info.xAxisName || info.yAxisName) ? (
          <div
            style={{
              textAlign: "center",
              fontSize: 11,
              color: "var(--md-ui-fg-secondary)",
              marginBottom: 6
            }}
          >
            {info.xAxisName ? `X 轴：${info.xAxisName}` : ""}
            {info.yAxisName ? ` · Y 轴：${info.yAxisName}` : ""}
            {info.dualYAxis && info.yAxisRightName
              ? ` · 右 Y 轴：${info.yAxisRightName}`
              : ""}
          </div>
        ) : null}

        {firstSeries.type === "pie" ? (
          <svg viewBox="0 0 360 156" width="100%" height={compact ? "110" : "150"} aria-hidden="true">
            <circle cx="180" cy="78" r="56" fill="#2c6f7e" opacity="0.24" />
            <path d="M180 78 L180 22 A56 56 0 0 1 232 98 Z" fill="#1d4b58" />
            <path d="M180 78 L232 98 A56 56 0 0 1 142 120 Z" fill="#4690a0" />
            <path d="M180 78 L142 120 A56 56 0 0 1 180 22 Z" fill="#7bb3be" />
            <circle cx="180" cy="78" r="24" fill="var(--md-ui-bg-elevated)" />
          </svg>
        ) : firstSeries.type === "line" ? (
          <svg viewBox="0 0 360 156" width="100%" height={compact ? "110" : "150"} aria-hidden="true">
            <line x1="36" y1="126" x2="334" y2="126" stroke="currentColor" opacity="0.3" />
            <line x1="36" y1="22" x2="36" y2="126" stroke="currentColor" opacity="0.2" />
            {parsed.series.map((s, sIdx) => {
              const pts = parsed.categories.map((_, i) => {
                const v = s.values[i] ?? s.values[s.values.length - 1] ?? 50;
                const x = 68 + i * (232 / Math.max(1, parsed.categories.length - 1));
                const y = 122 - (v / maxVal) * 86;
                return { x, y, v };
              });
              const d = pts
                .map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                .join(" ");
              const color = CHART_PALETTE[sIdx % CHART_PALETTE.length]!;
              return (
                <g key={sIdx}>
                  <path d={d} fill="none" stroke={color} strokeWidth="2.4" />
                  {pts.map((p, pIdx) => (
                    <g key={pIdx}>
                      <circle cx={p.x} cy={p.y} r="3.5" fill={color} />
                      {info.dataLabelShow ? (
                        <text
                          x={p.x}
                          y={p.y - 8}
                          textAnchor="middle"
                          fontSize="10"
                          fill="currentColor"
                        >
                          {p.v}
                        </text>
                      ) : null}
                    </g>
                  ))}
                </g>
              );
            })}
          </svg>
        ) : (
          <svg viewBox="0 0 360 156" width="100%" height={compact ? "94" : "150"} aria-hidden="true">
            <line x1="36" y1="126" x2="334" y2="126" stroke="currentColor" opacity="0.35" />
            {parsed.categories.slice(0, 4).map((cat, cIdx) => {
              const groupX = 56 + cIdx * 72;
              const barCount = Math.min(3, parsed.series.length);
              const barW = barCount === 1 ? 30 : Math.floor(44 / barCount);
              return (
                <g key={cat}>
                  {parsed.series.slice(0, 3).map((s, sIdx) => {
                    const v = s.values[cIdx] ?? s.values[0] ?? 40;
                    const h = Math.max(10, Math.round((v / maxVal) * 96));
                    const x = groupX + sIdx * (barW + 3);
                    const y = 126 - h;
                    return (
                      <g key={sIdx}>
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={h}
                          rx="3"
                          fill={CHART_PALETTE[sIdx % CHART_PALETTE.length]}
                        />
                        {info.dataLabelShow ? (
                          <text
                            x={x + barW / 2}
                            y={y - 5}
                            textAnchor="middle"
                            fontSize="9.5"
                            fill="currentColor"
                          >
                            {v}
                          </text>
                        ) : null}
                      </g>
                    );
                  })}
                  <text
                    x={groupX + (barCount * (barW + 3)) / 2 - 2}
                    y="142"
                    textAnchor="middle"
                    fontSize="10"
                    fill="currentColor"
                    opacity="0.72"
                  >
                    {cat}
                  </text>
                </g>
              );
            })}
          </svg>
        )}

        {info.legendPosition === "bottom" ? legendBlock : null}

        {info.caption ? (
          <div
            style={{
              marginTop: 6,
              textAlign: "center",
              fontSize: 12,
              color: "var(--md-ui-fg-secondary)"
            }}
          >
            {info.caption}
          </div>
        ) : null}

        {!compact ? (
          <pre
            style={{
              marginTop: 10,
              padding: 10,
              borderRadius: 8,
              background: "var(--md-ui-bg-subtle)",
              fontSize: 12,
              overflow: "auto"
            }}
          >
            {ctx.code}
          </pre>
        ) : null}
      </div>
    );
  }

  if (ctx.kind === "math") {
    return (
      <div
        style={{
          padding: 24,
          borderRadius: 12,
          border: "1px solid var(--md-ui-border-default)",
          background: "var(--md-ui-bg-elevated)",
          textAlign: "center"
        }}
      >
        <div
          style={{
            marginBottom: 14,
            fontSize: 12,
            color: "var(--md-ui-fg-muted)"
          }}
        >
          KaTeX 公式预览（{ctx.mathMode === "block" ? "独立公式块 $$...$$" : "行内公式 $...$"}）
        </div>
        <div
          style={{
            padding: "20px 16px",
            borderRadius: 10,
            background: "var(--md-ui-bg-subtle)",
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: 19,
            fontStyle: "italic"
          }}
        >
          {ctx.code || "请输入 LaTeX 公式"}
        </div>
      </div>
    );
  }

  return undefined;
}
