import {
  formatYamlScalar,
  lineIndent,
  unquoteYamlScalar
} from "./yaml-scalar";

export type EChartsLegendPosition = "top" | "bottom" | "left" | "right";

export interface StudioTemplateItem {
  id: string;
  label: string;
  code: string;
}

export interface EChartsInspectorState {
  /** 是否识别为直角坐标系图表（bar / line / scatter 等支持 X/Y 轴） */
  cartesian: boolean;
  /** 检测到的系列类型清单 */
  seriesTypes: string[];
  /** 当前系列是否支持自动追加标准 `{ name, value }` / 对比系列 */
  canAppendSeries: boolean;
  /** 顶层排版高度（如 `80mm`） */
  height: string;
  /** 顶层显式声明的主题（未显式声明时为 `undefined`） */
  explicitTheme?: string | undefined;
  /** 顶层图表主题 ID（兜底 `"editorial"` 供 UI 回显） */
  theme: string;
  /** 顶层文档图注 `caption` */
  caption: string;
  /** 主标题 `option.title.text` */
  titleText: string;
  /** 副标题 `option.title.subtext` */
  titleSubtext: string;
  /** 图例是否显示 */
  legendShow: boolean;
  /** 图例方位 */
  legendPosition: EChartsLegendPosition;
  /** X 轴名称 / 单位 */
  xAxisName: string;
  /** 主 Y 轴名称 / 单位 */
  yAxisName: string;
  /** 是否启用双 Y 轴 */
  dualYAxis: boolean;
  /** 右侧第二 Y 轴名称 / 单位 */
  yAxisRightName: string;
  /** 系列是否显示数据标签 */
  dataLabelShow: boolean;
  /** 当前系列数量 */
  seriesCount: number;
}

export interface EChartsYamlPatch {
  height?: string;
  theme?: string;
  caption?: string;
  titleText?: string;
  titleSubtext?: string;
  legendShow?: boolean;
  legendPosition?: EChartsLegendPosition;
  xAxisName?: string;
  yAxisName?: string;
  dualYAxis?: boolean;
  yAxisRightName?: string;
  dataLabelShow?: boolean;
}

export const ECHARTS_THEME_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "editorial", label: "编辑雅墨 (editorial)" },
  { value: "aurora-glass", label: "青瓷流光 (aurora-glass)" },
  { value: "midnight-glass", label: "深空夜墨 (midnight-glass)" },
  { value: "tech-blue", label: "科技湛蓝 (tech-blue)" },
  { value: "vintage", label: "温润复古 (vintage)" },
  { value: "infographic", label: "信息图 (infographic)" }
];

export const ECHARTS_HEIGHT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "65mm", label: "紧凑 65mm" },
  { value: "80mm", label: "标准 80mm" },
  { value: "100mm", label: "宽松 100mm" },
  { value: "120mm", label: "大图 120mm" }
];

export const DEFAULT_ECHARTS_TEMPLATES: StudioTemplateItem[] = [
  {
    id: "bar",
    label: "柱状对比",
    code: [
      "version: 1",
      "height: 80mm",
      "theme: editorial",
      "caption: 图 1 · 各季度核心指标交付对比",
      "option:",
      "  title:",
      "    text: 各季度核心指标交付趋势",
      "  legend:",
      "    show: true",
      "    top: 8",
      "  xAxis:",
      "    type: category",
      "    name: 季度",
      "    data: [Q1, Q2, Q3, Q4]",
      "  yAxis:",
      "    type: value",
      "    name: 交付量（份）",
      "  series:",
      "    - name: 计划交付",
      "      type: bar",
      "      data: [42, 56, 68, 84]",
      "    - name: 实际完成",
      "      type: bar",
      "      data: [45, 60, 74, 92]"
    ].join("\n")
  },
  {
    id: "line",
    label: "折线趋势",
    code: [
      "version: 1",
      "height: 80mm",
      "theme: editorial",
      "caption: 图 2 · 月度导出与打印吞吐量走势",
      "option:",
      "  title:",
      "    text: 月度文档导出与打印吞吐量",
      "  legend:",
      "    show: true",
      "    top: 8",
      "  xAxis:",
      "    type: category",
      "    name: 月份",
      "    data: [一月, 二月, 三月, 四月, 五月]",
      "  yAxis:",
      "    type: value",
      "    name: 次 / 月",
      "  series:",
      "    - name: PDF 导出",
      "      type: line",
      "      smooth: true",
      "      data: [128, 164, 210, 245, 312]",
      "    - name: DOCX 导出",
      "      type: line",
      "      smooth: true",
      "      data: [64, 82, 95, 118, 140]"
    ].join("\n")
  },
  {
    id: "dual",
    label: "双轴分析",
    code: [
      "version: 1",
      "height: 85mm",
      "theme: tech-blue",
      "caption: 图 3 · 收入规模与同比增长率双轴分析",
      "option:",
      "  title:",
      "    text: 收入规模与同比增长率",
      "  legend:",
      "    show: true",
      "    top: 8",
      "  xAxis:",
      "    type: category",
      "    name: 年份",
      "    data: [2023, 2024, 2025, 2026]",
      "  yAxis:",
      "    - type: value",
      "      name: 销售额（万元）",
      "    - type: value",
      "      name: 增长率（%）",
      "  series:",
      "    - name: 销售额（万元）",
      "      type: bar",
      "      data: [320, 410, 535, 690]",
      "    - name: 增长率（%）",
      "      type: line",
      "      yAxisIndex: 1",
      "      data: [18, 28, 30, 29]"
    ].join("\n")
  },
  {
    id: "pie",
    label: "环形分布",
    code: [
      "version: 1",
      "height: 80mm",
      "theme: editorial",
      "caption: 图 4 · 企业公文与技术报告导出占比",
      "option:",
      "  title:",
      "    text: 文档形态分布占比",
      "  legend:",
      "    show: true",
      "    bottom: 6",
      "  series:",
      "    - name: 导出占比",
      "      type: pie",
      "      radius: [42%, 68%]",
      "      data:",
      "        - name: 项目报告",
      "          value: 44",
      "        - name: 红头公文",
      "          value: 26",
      "        - name: 工作简报",
      "          value: 18",
      "        - name: 投标标书",
      "          value: 12"
    ].join("\n")
  },
  {
    id: "funnel",
    label: "漏斗转化",
    code: [
      "version: 1",
      "height: 80mm",
      "theme: aurora-glass",
      "caption: 图 5 · 文档审校流转漏斗",
      "option:",
      "  title:",
      "    text: 文档评审到签发转化率",
      "  legend:",
      "    show: true",
      "    bottom: 6",
      "  series:",
      "    - name: 转化阶段",
      "      type: funnel",
      "      data:",
      "        - name: 初稿导入",
      "          value: 100",
      "        - name: 规范校验",
      "          value: 86",
      "        - name: 排版评审",
      "          value: 68",
      "        - name: 正式签发",
      "          value: 54"
    ].join("\n")
  },
  {
    id: "sankey",
    label: "桑基流向",
    code: [
      "version: 1",
      "height: 85mm",
      "theme: editorial",
      "caption: 图 6 · 内容源向各交付通道流量去向",
      "option:",
      "  title:",
      "    text: 内容输入与交付通道流向",
      "  series:",
      "    - type: sankey",
      "      data:",
      "        - name: Markdown 源码",
      "        - name: Web 预览",
      "        - name: Desktop 客户端",
      "        - name: 精密 PDF",
      "      links:",
      "        - source: Markdown 源码",
      "          target: Web 预览",
      "          value: 60",
      "        - source: Markdown 源码",
      "          target: Desktop 客户端",
      "          value: 40",
      "        - source: Web 预览",
      "          target: 精密 PDF",
      "          value: 52"
    ].join("\n")
  }
];

interface SectionRange {
  /** key 所在行索引；-1 表示未找到 */
  headerIndex: number;
  /** 子块结束（不含）行索引 */
  endIndex: number;
  /** key 的缩进空白 */
  indent: number;
  /** 该 key 行冒号右侧是否带有行内非空值（如 `{ text: "A" }`） */
  inlineValue: string;
}

/**
 * 在 `[rangeStart, rangeEnd)` 内寻找缩进恰好等于 `targetIndent` 的 `key:` 区块。
 */
function findYamlBlock(
  lines: string[],
  key: string,
  targetIndent: number,
  rangeStart = 0,
  rangeEnd = lines.length
): SectionRange {
  const regex = new RegExp(`^${key}\\s*:(.*)$`, "u");
  for (let i = rangeStart; i < rangeEnd; i += 1) {
    const raw = lines[i] ?? "";
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    if (lineIndent(raw) === targetIndent) {
      const m = regex.exec(trimmed);
      if (m) {
        let end = i + 1;
        while (end < rangeEnd) {
          const nextRaw = lines[end] ?? "";
          const nextTrimmed = nextRaw.trim();
          if (nextTrimmed && !nextTrimmed.startsWith("#")) {
            if (lineIndent(nextRaw) <= targetIndent) {
              break;
            }
          }
          end += 1;
        }
        return {
          headerIndex: i,
          endIndex: end,
          indent: targetIndent,
          inlineValue: (m[1] ?? "").trim()
        };
      }
    }
  }
  return {
    headerIndex: -1,
    endIndex: rangeEnd,
    indent: targetIndent,
    inlineValue: ""
  };
}

/** 将 `{ a: 1, b: [10, 20] }` 这类单行流式对象拆分为标准缩进子行，支持嵌套括号与引号内逗号，避免破坏 YAML */
function parseSimpleFlowObject(inlineValue: string): Record<string, string> | null {
  const trimmed = inlineValue.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) {
    return null;
  }
  const inner = trimmed.slice(1, -1).trim();
  if (!inner) {
    return {};
  }
  const parts: string[] = [];
  let start = 0;
  let braceDepth = 0;
  let bracketDepth = 0;
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i]!;
    if (quote) {
      if (quote === '"' && ch === "\\") {
        i += 1;
        continue;
      }
      if (quote === "'" && ch === "'" && inner[i + 1] === "'") {
        i += 1;
        continue;
      }
      if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === "{") {
      braceDepth += 1;
    } else if (ch === "}") {
      braceDepth -= 1;
      if (braceDepth < 0) return null;
    } else if (ch === "[") {
      bracketDepth += 1;
    } else if (ch === "]") {
      bracketDepth -= 1;
      if (bracketDepth < 0) return null;
    } else if (ch === "," && braceDepth === 0 && bracketDepth === 0) {
      parts.push(inner.slice(start, i));
      start = i + 1;
    }
  }
  if (quote !== null || braceDepth !== 0 || bracketDepth !== 0) {
    return null;
  }
  parts.push(inner.slice(start));

  const pairs: Record<string, string> = {};
  for (const part of parts) {
    const colonIdx = part.indexOf(":");
    if (colonIdx <= 0) {
      return null;
    }
    const k = part.slice(0, colonIdx).trim();
    const v = part.slice(colonIdx + 1).trim();
    if (!/^[A-Za-z0-9_-]+$/u.test(k)) {
      return null;
    }
    pairs[k] = v;
  }
  return pairs;
}

function getOptionScope(lines: string[]): {
  hasOptionWrapper: boolean;
  start: number;
  end: number;
  childIndent: number;
} {
  const optBlock = findYamlBlock(lines, "option", 0);
  if (optBlock.headerIndex !== -1) {
    let childIndent = 2;
    for (let i = optBlock.headerIndex + 1; i < optBlock.endIndex; i += 1) {
      const raw = lines[i] ?? "";
      if (raw.trim() && !raw.trim().startsWith("#")) {
        childIndent = lineIndent(raw);
        break;
      }
    }
    return {
      hasOptionWrapper: true,
      start: optBlock.headerIndex + 1,
      end: optBlock.endIndex,
      childIndent
    };
  }
  return {
    hasOptionWrapper: false,
    start: 0,
    end: lines.length,
    childIndent: 0
  };
}

function ensureOptionWrapper(lines: string[]): string[] {
  const opt = findYamlBlock(lines, "option", 0);
  if (opt.headerIndex !== -1) {
    return lines;
  }
  const topMetaKeys = new Set(["version", "height", "aspectRatio", "theme", "caption"]);
  const metaLines: string[] = [];
  const optionLines: string[] = [];
  let inMetaBlock = false;
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      if (optionLines.length > 0) optionLines.push(raw);
      continue;
    }
    if (lineIndent(raw) === 0) {
      const m = /^([A-Za-z0-9_-]+)\s*:/u.exec(trimmed);
      if (m && m[1] && topMetaKeys.has(m[1])) {
        metaLines.push(raw);
        inMetaBlock = true;
        continue;
      }
      inMetaBlock = false;
    }
    if (inMetaBlock) {
      metaLines.push(raw);
    } else {
      optionLines.push(`  ${raw}`);
    }
  }
  if (metaLines.length === 0) {
    metaLines.push("version: 1");
  }
  return [...metaLines, "option:", ...optionLines];
}

function readTopLevelScalar(lines: string[], key: string): string {
  const regex = new RegExp(`^${key}\\s*:\\s*(.+)$`, "u");
  for (const raw of lines) {
    if (lineIndent(raw) !== 0) {
      continue;
    }
    const m = regex.exec(raw.trim());
    if (m && m[1] !== undefined) {
      return unquoteYamlScalar(m[1]);
    }
  }
  return "";
}

function setTopLevelScalar(
  lines: string[],
  key: string,
  value: string | undefined
): string[] {
  const next = [...lines];
  const regex = new RegExp(`^${key}\\s*:`, "u");
  let foundIndex = -1;
  for (let i = 0; i < next.length; i += 1) {
    const raw = next[i] ?? "";
    if (lineIndent(raw) === 0 && regex.test(raw.trim())) {
      foundIndex = i;
      break;
    }
  }
  const trimmed = value?.trim() ?? "";
  if (!trimmed) {
    if (foundIndex !== -1) {
      next.splice(foundIndex, 1);
    }
    return next;
  }
  const lineText = `${key}: ${formatYamlScalar(trimmed)}`;
  if (foundIndex !== -1) {
    next[foundIndex] = lineText;
    return next;
  }
  const optBlock = findYamlBlock(next, "option", 0);
  const insertAt = optBlock.headerIndex !== -1 ? optBlock.headerIndex : 0;
  next.splice(insertAt, 0, lineText);
  return next;
}

/** 仅读取指定 section 直接子缩进级别（不串读 `axisLabel`/`textStyle` 等深层同名子键） */
function readNestedScalar(
  lines: string[],
  sectionKey: string,
  propKey: string,
  optionStart: number,
  optionEnd: number,
  optionIndent: number
): string {
  const sec = findYamlBlock(lines, sectionKey, optionIndent, optionStart, optionEnd);
  if (sec.headerIndex === -1) {
    return "";
  }
  if (sec.inlineValue) {
    const flow = parseSimpleFlowObject(sec.inlineValue);
    if (flow && flow[propKey] !== undefined) {
      return unquoteYamlScalar(flow[propKey]!);
    }
    return "";
  }

  let directChildIndent: number | undefined;
  const regex = new RegExp(`^${propKey}\\s*:\\s*(.+)$`, "u");
  for (let i = sec.headerIndex + 1; i < sec.endIndex; i += 1) {
    const raw = lines[i] ?? "";
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const indent = lineIndent(raw);
    if (trimmed.startsWith("-")) {
      continue;
    }
    if (directChildIndent === undefined) {
      directChildIndent = indent;
    }
    if (indent !== directChildIndent) {
      continue;
    }
    const m = regex.exec(trimmed);
    if (m && m[1] !== undefined) {
      return unquoteYamlScalar(m[1]);
    }
  }
  return "";
}

/** 在指定父键区间 `[parentStart, parentEnd)` 内探测子属性的缩进宽度（未找到时回落 `fallbackIndent`） */
function detectChildIndent(
  lines: string[],
  rangeStart: number,
  rangeEnd: number,
  fallbackIndent: number
): number {
  for (let i = rangeStart; i < rangeEnd; i += 1) {
    const raw = lines[i] ?? "";
    const trimmed = raw.trim();
    if (trimmed && !trimmed.startsWith("#")) {
      return lineIndent(raw);
    }
  }
  return fallbackIndent;
}

/**
 * 原地更新 `option.<sectionKey>` 下的直接子键（保留其他定制键如 `min`/`max`/`axisLabel`）；
 * 若遇流式行内对象 `{ ... }`，先自动展开为标准缩进子块。
 */
function setSectionProperties(
  lines: string[],
  sectionKey: string,
  updates: Record<string, string | undefined>,
  removeKeys: string[] = []
): string[] {
  const next = [...lines];
  const scope = getOptionScope(next);
  const sec = findYamlBlock(
    next,
    sectionKey,
    scope.childIndent,
    scope.start,
    scope.end
  );
  const sectionPad = " ".repeat(scope.childIndent);

  if (sec.headerIndex === -1) {
    const propPad = " ".repeat(scope.childIndent + 2);
    const entries = Object.entries(updates).filter(
      ([, v]) => v !== undefined && v.trim() !== ""
    );
    if (entries.length === 0) {
      return next;
    }
    const newBlock = [
      `${sectionPad}${sectionKey}:`,
      ...entries.map(([k, v]) => `${propPad}${k}: ${v}`)
    ];
    const seriesSec = findYamlBlock(
      next,
      "series",
      scope.childIndent,
      scope.start,
      scope.end
    );
    const insertAt = seriesSec.headerIndex !== -1 ? seriesSec.headerIndex : scope.end;
    next.splice(insertAt, 0, ...newBlock);
    return next;
  }

  let bodyLines = next.slice(sec.headerIndex + 1, sec.endIndex);
  let headerRewritten = false;
  if (sec.inlineValue) {
    const flowObj = parseSimpleFlowObject(sec.inlineValue);
    if (!flowObj) {
      // 无法安全拆分非空标量或复杂流式值时保持不动避免破坏语法
      return next;
    }
    const expandedPad = " ".repeat(scope.childIndent + 2);
    bodyLines = Object.entries(flowObj).map(
      ([k, v]) => `${expandedPad}${k}: ${v}`
    );
    next[sec.headerIndex] = `${sectionPad}${sectionKey}:`;
    headerRewritten = true;
  }

  const directIndent = detectChildIndent(
    bodyLines,
    0,
    bodyLines.length,
    scope.childIndent + 2
  );
  const propPad = " ".repeat(directIndent);
  const remaining = new Map(Object.entries(updates));
  const updatedBody: string[] = [];
  const removeSet = new Set(removeKeys);

  let idx = 0;
  while (idx < bodyLines.length) {
    const raw = bodyLines[idx] ?? "";
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      updatedBody.push(raw);
      idx += 1;
      continue;
    }
    const indent = lineIndent(raw);
    if (indent === directIndent) {
      const m = /^([A-Za-z0-9_-]+)\s*:/u.exec(trimmed);
      if (m && m[1]) {
        const key = m[1];
        if (removeSet.has(key)) {
          idx += 1;
          while (idx < bodyLines.length) {
            const subRaw = bodyLines[idx] ?? "";
            const subTrimmed = subRaw.trim();
            if (subTrimmed && !subTrimmed.startsWith("#") && lineIndent(subRaw) <= directIndent) {
              break;
            }
            idx += 1;
          }
          continue;
        }
        if (remaining.has(key)) {
          const val = remaining.get(key);
          remaining.delete(key);
          // 跳过该键原有嵌套子行
          idx += 1;
          while (idx < bodyLines.length) {
            const subRaw = bodyLines[idx] ?? "";
            const subTrimmed = subRaw.trim();
            if (subTrimmed && !subTrimmed.startsWith("#") && lineIndent(subRaw) <= directIndent) {
              break;
            }
            idx += 1;
          }
          if (val !== undefined && val.trim() !== "") {
            updatedBody.push(`${propPad}${key}: ${val}`);
          }
          continue;
        }
      }
    }
    updatedBody.push(raw);
    idx += 1;
  }

  for (const [key, val] of remaining.entries()) {
    if (val !== undefined && val.trim() !== "") {
      updatedBody.push(`${propPad}${key}: ${val}`);
    }
  }

  if (updatedBody.every((l) => !l.trim())) {
    next.splice(sec.headerIndex, sec.endIndex - sec.headerIndex);
  } else if (headerRewritten) {
    next.splice(sec.headerIndex + 1, 0, ...updatedBody);
  } else {
    next.splice(
      sec.headerIndex + 1,
      sec.endIndex - sec.headerIndex - 1,
      ...updatedBody
    );
  }
  return next;
}

/**
 * 动态探测并拆分 YAML 列表项（兼容 `parentIndent` 同缩进 `- ` 或缩进 +2/+4 的列表写法）。
 */
function splitYamlListItems(
  lines: string[],
  startIndex: number,
  endIndex: number,
  fallbackIndent: number
): { itemIndent: number; items: Array<{ start: number; end: number }> } {
  let detectedIndent = -1;
  for (let i = startIndex; i < endIndex; i += 1) {
    const raw = lines[i] ?? "";
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    if (trimmed.startsWith("- ") || trimmed === "-") {
      detectedIndent = lineIndent(raw);
    }
    break;
  }

  if (detectedIndent < 0) {
    return { itemIndent: fallbackIndent, items: [] };
  }

  const items: Array<{ start: number; end: number }> = [];
  let currentStart = -1;
  const dashPrefix = `${" ".repeat(detectedIndent)}- `;
  for (let i = startIndex; i < endIndex; i += 1) {
    const raw = lines[i] ?? "";
    const trimmed = raw.trim();
    if (
      raw.startsWith(dashPrefix) ||
      (trimmed === "-" && lineIndent(raw) === detectedIndent)
    ) {
      if (currentStart !== -1) {
        items.push({ start: currentStart, end: i });
      }
      currentStart = i;
    }
  }
  if (currentStart !== -1) {
    items.push({ start: currentStart, end: endIndex });
  }
  return { itemIndent: detectedIndent, items };
}

/** 原地修改单个 YAML 列表项内的顶层属性（例如双 Y 轴第 0/1 项的 `name`），保留其原有缩进与其他属性 */
function patchYamlListItemScalar(
  slice: string[],
  itemIndent: number,
  key: string,
  formattedValue: string | undefined,
  emptyItemFallback = "{}"
): string[] {
  const nextSlice = [...slice];
  const firstLine = nextSlice[0] ?? "";
  const firstTrimmed = firstLine.trim();
  const dashBody = firstTrimmed.startsWith("- ")
    ? firstTrimmed.slice(2).trimStart()
    : "";
  // 探测列表项内属性的真实缩进：优先沿用后续属性行，否则比 `- ` 起始对齐（+2 空格）
  let propIndent = itemIndent + 2;
  for (let k = 1; k < nextSlice.length; k += 1) {
    const r = nextSlice[k] ?? "";
    if (r.trim() && !r.trim().startsWith("#")) {
      propIndent = lineIndent(r);
      break;
    }
  }
  const propPad = " ".repeat(propIndent);
  const keyRegex = new RegExp(`^${key}\\s*:`, "u");

  if (dashBody && keyRegex.test(dashBody)) {
    if (formattedValue) {
      nextSlice[0] = `${" ".repeat(itemIndent)}- ${key}: ${formattedValue}`;
    } else if (nextSlice.length > 1) {
      const secondTrimmed = nextSlice[1]!.trim();
      nextSlice.splice(0, 2, `${" ".repeat(itemIndent)}- ${secondTrimmed}`);
    } else {
      nextSlice[0] = `${" ".repeat(itemIndent)}- ${emptyItemFallback}`;
    }
    return nextSlice;
  }

  for (let i = 1; i < nextSlice.length; i += 1) {
    const raw = nextSlice[i] ?? "";
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    if (lineIndent(raw) === propIndent && keyRegex.test(trimmed)) {
      if (formattedValue) {
        nextSlice[i] = `${propPad}${key}: ${formattedValue}`;
      } else {
        nextSlice.splice(i, 1);
      }
      return nextSlice;
    }
  }

  if (formattedValue) {
    nextSlice.push(`${propPad}${key}: ${formattedValue}`);
  }
  return nextSlice;
}

/**
 * 解析 ECharts YAML 源码的当前结构状态，供左侧快捷工具栏同步显示。
 */
export function inspectEChartsYaml(code: string): EChartsInspectorState {
  const lines = code.replace(/\r\n?/gu, "\n").split("\n");
  const scope = getOptionScope(lines);

  const height = readTopLevelScalar(lines, "height") || "80mm";
  const rawTheme = readTopLevelScalar(lines, "theme");
  const explicitTheme = rawTheme || undefined;
  const theme = rawTheme || "editorial";
  const caption = readTopLevelScalar(lines, "caption");

  const titleText = readNestedScalar(
    lines,
    "title",
    "text",
    scope.start,
    scope.end,
    scope.childIndent
  );
  const titleSubtext = readNestedScalar(
    lines,
    "title",
    "subtext",
    scope.start,
    scope.end,
    scope.childIndent
  );

  const legendShowRaw = readNestedScalar(
    lines,
    "legend",
    "show",
    scope.start,
    scope.end,
    scope.childIndent
  );
  const legendSec = findYamlBlock(
    lines,
    "legend",
    scope.childIndent,
    scope.start,
    scope.end
  );
  const legendShow =
    legendSec.headerIndex === -1 ? false : legendShowRaw !== "false";

  let legendPosition: EChartsLegendPosition = "top";
  if (legendSec.headerIndex !== -1) {
    const orientVal = readNestedScalar(
      lines,
      "legend",
      "orient",
      scope.start,
      scope.end,
      scope.childIndent
    );
    const leftVal = readNestedScalar(
      lines,
      "legend",
      "left",
      scope.start,
      scope.end,
      scope.childIndent
    );
    const rightVal = readNestedScalar(
      lines,
      "legend",
      "right",
      scope.start,
      scope.end,
      scope.childIndent
    );
    const bottomVal = readNestedScalar(
      lines,
      "legend",
      "bottom",
      scope.start,
      scope.end,
      scope.childIndent
    );
    if (orientVal === "vertical") {
      if (rightVal && rightVal !== "center" && rightVal !== "auto") {
        legendPosition = "right";
      } else {
        legendPosition = "left";
      }
    } else if (bottomVal) {
      legendPosition = "bottom";
    } else if (leftVal && leftVal !== "center" && leftVal !== "auto") {
      legendPosition = "left";
    } else if (rightVal && rightVal !== "center" && rightVal !== "auto") {
      legendPosition = "right";
    } else {
      legendPosition = "top";
    }
  }

  const xAxisName = readNestedScalar(
    lines,
    "xAxis",
    "name",
    scope.start,
    scope.end,
    scope.childIndent
  );

  // 分析 Y 轴（单轴对象 vs 双轴列表）
  const ySec = findYamlBlock(
    lines,
    "yAxis",
    scope.childIndent,
    scope.start,
    scope.end
  );
  let yAxisName = "";
  let yAxisRightName = "";
  let dualYAxis = false;

  if (ySec.headerIndex !== -1) {
    const { items: yItems } = splitYamlListItems(
      lines,
      ySec.headerIndex + 1,
      ySec.endIndex,
      scope.childIndent + 2
    );
    if (yItems.length >= 2) {
      dualYAxis = true;
      const readFromSlice = (s: number, e: number) => {
        for (let idx = s; idx < e; idx += 1) {
          const stripped = (lines[idx] ?? "").trim().replace(/^-\s+/u, "");
          const m = /^name\s*:\s*(.+)$/u.exec(stripped);
          if (m && m[1] !== undefined) return unquoteYamlScalar(m[1]);
        }
        return "";
      };
      yAxisName = readFromSlice(yItems[0]!.start, yItems[0]!.end);
      yAxisRightName = readFromSlice(yItems[1]!.start, yItems[1]!.end);
    } else {
      yAxisName = readNestedScalar(
        lines,
        "yAxis",
        "name",
        scope.start,
        scope.end,
        scope.childIndent
      );
    }
  }

  // 分析 series 类型、数量及数据标签状态
  const seriesSec = findYamlBlock(
    lines,
    "series",
    scope.childIndent,
    scope.start,
    scope.end
  );
  let seriesCount = 0;
  let dataLabelShow = false;
  const detectedSeriesTypes: string[] = [];

  if (seriesSec.headerIndex !== -1) {
    const { items: sItems } = splitYamlListItems(
      lines,
      seriesSec.headerIndex + 1,
      seriesSec.endIndex,
      scope.childIndent + 2
    );
    seriesCount = sItems.length;
    const seriesSliceText = lines
      .slice(seriesSec.headerIndex + 1, seriesSec.endIndex)
      .join("\n");
    if (/^\s*label\s*:\s*\n\s*show\s*:\s*true\b/mu.test(seriesSliceText)) {
      dataLabelShow = true;
    }
    const typeMatches = seriesSliceText.matchAll(/^\s*(?:-\s*)?type\s*:\s*([A-Za-z]+)/gmu);
    for (const m of typeMatches) {
      if (m[1]) detectedSeriesTypes.push(m[1].toLowerCase());
    }
  }

  const nonCartesianTypes = new Set([
    "pie",
    "funnel",
    "sankey",
    "radar",
    "gauge",
    "tree",
    "treemap",
    "sunburst",
    "chord",
    "graph"
  ]);
  const xSec = findYamlBlock(lines, "xAxis", scope.childIndent, scope.start, scope.end);
  const isNonCartesian =
    detectedSeriesTypes.length > 0 &&
    detectedSeriesTypes.every((t) => nonCartesianTypes.has(t)) &&
    xSec.headerIndex === -1;
  const appendableNonCartesian =
    detectedSeriesTypes.length > 0 &&
    detectedSeriesTypes.every((t) => t === "pie" || t === "funnel");
  const canAppendSeries =
    seriesSec.headerIndex !== -1 && (!isNonCartesian || appendableNonCartesian);

  return {
    cartesian: !isNonCartesian,
    seriesTypes: detectedSeriesTypes,
    canAppendSeries,
    height,
    explicitTheme,
    theme,
    caption,
    titleText,
    titleSubtext,
    legendShow,
    legendPosition,
    xAxisName,
    yAxisName,
    dualYAxis,
    yAxisRightName,
    dataLabelShow,
    seriesCount
  };
}

/**
 * 将结构化快捷操作无损写入 ECharts YAML 源码，保持原有数据序列与定制字段完整。
 */
export function patchEChartsYaml(
  code: string,
  patch: EChartsYamlPatch
): string {
  let lines = ensureOptionWrapper(code.replace(/\r\n?/gu, "\n").split("\n"));

  if (patch.height !== undefined) {
    lines = setTopLevelScalar(lines, "height", patch.height);
  }
  if (patch.theme !== undefined) {
    lines = setTopLevelScalar(lines, "theme", patch.theme);
  }
  if (patch.caption !== undefined) {
    lines = setTopLevelScalar(lines, "caption", patch.caption);
  }

  if (patch.titleText !== undefined || patch.titleSubtext !== undefined) {
    const titleUpdates: Record<string, string | undefined> = {};
    if (patch.titleText !== undefined) {
      titleUpdates.text = patch.titleText.trim()
        ? formatYamlScalar(patch.titleText)
        : undefined;
    }
    if (patch.titleSubtext !== undefined) {
      titleUpdates.subtext = patch.titleSubtext.trim()
        ? formatYamlScalar(patch.titleSubtext)
        : undefined;
    }
    lines = setSectionProperties(lines, "title", titleUpdates);
  }

  if (patch.legendShow !== undefined || patch.legendPosition !== undefined) {
    const cur = inspectEChartsYaml(lines.join("\n"));
    const nextShow = patch.legendShow ?? cur.legendShow;
    const nextPos = patch.legendPosition ?? cur.legendPosition;
    const posUpdates: Record<string, string | undefined> = {
      show: nextShow ? "true" : "false"
    };
    if (nextPos === "top") posUpdates.top = "8";
    else if (nextPos === "bottom") posUpdates.bottom = "6";
    else if (nextPos === "left") {
      posUpdates.left = "8";
      posUpdates.orient = "vertical";
    } else if (nextPos === "right") {
      posUpdates.right = "8";
      posUpdates.orient = "vertical";
    }
    const allPosKeys = ["top", "bottom", "left", "right", "orient"];
    const removeKeys = allPosKeys.filter((k) => !(k in posUpdates));
    lines = setSectionProperties(lines, "legend", posUpdates, removeKeys);
  }

  if (patch.xAxisName !== undefined) {
    lines = setSectionProperties(lines, "xAxis", {
      name: patch.xAxisName.trim() ? formatYamlScalar(patch.xAxisName) : undefined
    });
  }

  if (
    patch.yAxisName !== undefined ||
    patch.dualYAxis !== undefined ||
    patch.yAxisRightName !== undefined
  ) {
    const cur = inspectEChartsYaml(lines.join("\n"));
    const nextDual = patch.dualYAxis ?? cur.dualYAxis;
    const scope = getOptionScope(lines);
    const ySec = findYamlBlock(
      lines,
      "yAxis",
      scope.childIndent,
      scope.start,
      scope.end
    );
    const secPad = " ".repeat(scope.childIndent);
    const propPad = " ".repeat(scope.childIndent + 2);
    const itemPropPad = " ".repeat(scope.childIndent + 4);

    if (nextDual) {
      if (cur.dualYAxis && ySec.headerIndex !== -1) {
        // 已是双 Y 轴：原地更新对应项的 `name`，允许用户删空为空串而不强行回弹默认值
        const { itemIndent, items } = splitYamlListItems(
          lines,
          ySec.headerIndex + 1,
          ySec.endIndex,
          scope.childIndent + 2
        );
        if (items.length >= 2) {
          for (let idx = Math.min(1, items.length - 1); idx >= 0; idx -= 1) {
            const targetVal =
              idx === 0 ? patch.yAxisName : patch.yAxisRightName;
            if (targetVal === undefined) {
              continue;
            }
            const formatted = targetVal.trim()
              ? formatYamlScalar(targetVal)
              : undefined;
            const item = items[idx]!;
            const nextSlice = patchYamlListItemScalar(
              lines.slice(item.start, item.end),
              itemIndent,
              "name",
              formatted,
              "type: value"
            );
            lines.splice(item.start, item.end - item.start, ...nextSlice);
          }
        }
      } else {
        // 由单轴切换开启双 Y 轴时构造成对条目
        const leftName = patch.yAxisName ?? cur.yAxisName;
        const rightName = patch.yAxisRightName ?? cur.yAxisRightName;
        const dualLines = [
          `${secPad}yAxis:`,
          `${propPad}- type: value`,
          ...(leftName.trim()
            ? [`${itemPropPad}name: ${formatYamlScalar(leftName)}`]
            : [`${itemPropPad}name: 主轴数值`]),
          `${propPad}- type: value`,
          ...(rightName.trim()
            ? [`${itemPropPad}name: ${formatYamlScalar(rightName)}`]
            : [`${itemPropPad}name: 比率（%）`])
        ];
        if (ySec.headerIndex !== -1) {
          lines.splice(
            ySec.headerIndex,
            ySec.endIndex - ySec.headerIndex,
            ...dualLines
          );
        } else {
          const seriesSec = findYamlBlock(
            lines,
            "series",
            scope.childIndent,
            scope.start,
            scope.end
          );
          lines.splice(
            seriesSec.headerIndex !== -1 ? seriesSec.headerIndex : scope.end,
            0,
            ...dualLines
          );
        }
      }
    } else if (cur.dualYAxis && ySec.headerIndex !== -1) {
      // 由双 Y 轴切回单 Y 轴：保留第一条的除 name 外定制属性或收拢为单轴
      const leftName = patch.yAxisName ?? cur.yAxisName;
      const singleLines = [
        `${secPad}yAxis:`,
        `${propPad}type: value`,
        ...(leftName.trim() ? [`${propPad}name: ${formatYamlScalar(leftName)}`] : [])
      ];
      lines.splice(
        ySec.headerIndex,
        ySec.endIndex - ySec.headerIndex,
        ...singleLines
      );
    } else if (patch.yAxisName !== undefined) {
      // 单轴直接原地更新 `yAxis.name`，绝不抹除用户的 `min` / `max` / `axisLabel` 或横向图 `type: category`
      const nextNameFormatted = patch.yAxisName.trim()
        ? formatYamlScalar(patch.yAxisName)
        : undefined;
      if (ySec.headerIndex === -1) {
        if (nextNameFormatted) {
          lines = setSectionProperties(lines, "yAxis", {
            type: "value",
            name: nextNameFormatted
          });
        }
      } else {
        lines = setSectionProperties(lines, "yAxis", {
          name: nextNameFormatted
        });
      }
    }
  }

  if (patch.dataLabelShow !== undefined) {
    const scope = getOptionScope(lines);
    const seriesSec = findYamlBlock(
      lines,
      "series",
      scope.childIndent,
      scope.start,
      scope.end
    );
    if (seriesSec.headerIndex !== -1) {
      const { itemIndent, items } = splitYamlListItems(
        lines,
        seriesSec.headerIndex + 1,
        seriesSec.endIndex,
        scope.childIndent + 2
      );
      for (let idx = items.length - 1; idx >= 0; idx -= 1) {
        const item = items[idx]!;
        let slice = lines.slice(item.start, item.end);
        const propIndent = itemIndent + 2;
        const propPad = " ".repeat(propIndent);
        // 若 series 条目本身是单行流式对象 `- { type: line, ... }`，先展开为块级对象避免追加缩进破坏 YAML
        const firstTrimmed = (slice[0] ?? "").trim();
        const dashBody = firstTrimmed.startsWith("- ")
          ? firstTrimmed.slice(2).trimStart()
          : "";
        if (dashBody.startsWith("{")) {
          const flowEntries = Object.entries(parseSimpleFlowObject(dashBody) ?? {});
          if (flowEntries.length === 0) {
            continue;
          }
          const [firstEntry, ...restEntries] = flowEntries;
          slice = [
            `${" ".repeat(itemIndent)}- ${firstEntry![0]}: ${firstEntry![1]}`,
            ...restEntries.map(([k, v]) => `${propPad}${k}: ${v}`),
            ...slice.slice(1)
          ];
        }
        const labelSec = findYamlBlock(slice, "label", propIndent);
        if (patch.dataLabelShow) {
          if (labelSec.headerIndex === -1) {
            slice.push(`${propPad}label:`, `${propPad}  show: true`);
          } else {
            // 原地修改 `label.show: true`，保留原有 `formatter`/`color`/`position`
            const subIndent = detectChildIndent(
              slice,
              labelSec.headerIndex + 1,
              labelSec.endIndex,
              propIndent + 2
            );
            const subPad = " ".repeat(subIndent);
            let showUpdated = false;
            for (let k = labelSec.headerIndex + 1; k < labelSec.endIndex; k += 1) {
              if (
                lineIndent(slice[k] ?? "") === subIndent &&
                /^show\s*:/u.test((slice[k] ?? "").trim())
              ) {
                slice[k] = `${subPad}show: true`;
                showUpdated = true;
                break;
              }
            }
            if (!showUpdated) {
              slice.splice(labelSec.headerIndex + 1, 0, `${subPad}show: true`);
            }
          }
        } else if (labelSec.headerIndex !== -1) {
          // 仅将 `show` 更新为 `false`，保留原有 `label` 子属性
          const subIndent = detectChildIndent(
            slice,
            labelSec.headerIndex + 1,
            labelSec.endIndex,
            propIndent + 2
          );
          const subPad = " ".repeat(subIndent);
          let showUpdated = false;
          for (let k = labelSec.headerIndex + 1; k < labelSec.endIndex; k += 1) {
            if (
              lineIndent(slice[k] ?? "") === subIndent &&
              /^show\s*:/u.test((slice[k] ?? "").trim())
            ) {
              slice[k] = `${subPad}show: false`;
              showUpdated = true;
              break;
            }
          }
          if (!showUpdated) {
            slice.splice(labelSec.headerIndex + 1, 0, `${subPad}show: false`);
          }
        }
        lines.splice(item.start, item.end - item.start, ...slice);
      }
    }
  }

  return lines.join("\n");
}

/** 估算 X 轴数据点数量（支持单行 `[...]` 与多行 YAML `- ...` 列表） */
function estimateXAxisPointCount(lines: string[], xSec: SectionRange): number {
  if (xSec.headerIndex === -1) {
    return 4;
  }
  const dataSec = findYamlBlock(
    lines,
    "data",
    xSec.indent + 2,
    xSec.headerIndex + 1,
    xSec.endIndex
  );
  if (dataSec.headerIndex === -1) {
    return 4;
  }
  if (dataSec.inlineValue.startsWith("[") && dataSec.inlineValue.endsWith("]")) {
    const inner = dataSec.inlineValue.slice(1, -1).trim();
    if (!inner) {
      return 4;
    }
    return Math.max(2, inner.split(",").length);
  }
  const { items } = splitYamlListItems(
    lines,
    dataSec.headerIndex + 1,
    dataSec.endIndex,
    dataSec.indent + 2
  );
  return items.length >= 2 ? items.length : 4;
}

/**
 * 为支持的图表追加示例序列：
 * - 直角坐标系在 `series:` 末尾追加对齐 X 轴长度的对比折线系列；
 * - 饼图/漏斗图仅在最后一个系列含 `data:` 列表时定位其实际 `data:` 子块末尾插入切片；
 * - `sankey`/`radar`/`graph`/`gauge` 等不兼容简单 `{ name, value }` 结构的图表保持源码无损不变。
 */
export function appendEChartsSampleSeries(code: string): string {
  const lines = ensureOptionWrapper(code.replace(/\r\n?/gu, "\n").split("\n"));
  const scope = getOptionScope(lines);
  const seriesSec = findYamlBlock(
    lines,
    "series",
    scope.childIndent,
    scope.start,
    scope.end
  );
  if (seriesSec.headerIndex === -1) {
    return lines.join("\n");
  }

  const info = inspectEChartsYaml(lines.join("\n"));
  if (!info.canAppendSeries) {
    return lines.join("\n");
  }

  const { itemIndent, items: sItems } = splitYamlListItems(
    lines,
    seriesSec.headerIndex + 1,
    seriesSec.endIndex,
    scope.childIndent + 2
  );

  if (!info.cartesian) {
    // 饼图/漏斗图：仅向首个包含 `data:` 块级列表的系列追加 `{ name, value }`
    const firstSeries = sItems[0];
    if (!firstSeries) {
      return lines.join("\n");
    }
    const propIndent = itemIndent + 2;
    const dataSec = findYamlBlock(
      lines,
      "data",
      propIndent,
      firstSeries.start + 1,
      firstSeries.end
    );
    if (dataSec.headerIndex === -1 || dataSec.inlineValue) {
      return lines.join("\n");
    }
    const { itemIndent: dataItemIndent } = splitYamlListItems(
      lines,
      dataSec.headerIndex + 1,
      dataSec.endIndex,
      propIndent + 2
    );
    const dataItemPad = " ".repeat(dataItemIndent);
    const dataPropPad = " ".repeat(dataItemIndent + 2);
    lines.splice(
      dataSec.endIndex,
      0,
      `${dataItemPad}- name: 其他新增项`,
      `${dataPropPad}value: 15`
    );
    return lines.join("\n");
  }

  const xSec = findYamlBlock(lines, "xAxis", scope.childIndent, scope.start, scope.end);
  const pointCount = estimateXAxisPointCount(lines, xSec);
  const sampleValues = Array.from(
    { length: pointCount },
    (_, i) => 48 + ((i * 19 + info.seriesCount * 11) % 60)
  );
  const itemPad = " ".repeat(itemIndent);
  const propPad = " ".repeat(itemIndent + 2);
  lines.splice(
    seriesSec.endIndex,
    0,
    `${itemPad}- name: 对比系列 ${info.seriesCount + 1}`,
    `${propPad}type: line`,
    `${propPad}data: [${sampleValues.join(", ")}]`
  );
  return lines.join("\n");
}
