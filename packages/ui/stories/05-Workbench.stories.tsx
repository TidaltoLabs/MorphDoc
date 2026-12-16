import { useMemo, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  ASSET_EXPORT_PRESETS,
  AssetExportDialog,
  DocumentActionDialog,
  ExportSettingsDrawer,
  ExportToast,
  HostPlatformProvider,
  MarkdownToolbar,
  PreviewMediaContextMenu,
  PrintDialog,
  VisualBlockStudioDialog,
  WorkspaceShell,
  defaultUiExportSettings,
  inspectEChartsYaml,
  parseFrontMatterYaml,
  type AssetExportOptions,
  type ExportToastState,
  type HostPlatform,
  type LogoVariant,
  type PreviewMediaTarget,
  type PreviewMode,
  type PreviewThemeGroup,
  type PrintJobOptions,
  type PrintPageThumbnail,
  type PrintPrinterInfo,
  type UiEffectsMode,
  type UiExportSettings,
  type UiTheme,
  type VisualStudioKind
} from "../src";
import { renderStudioStoryPreview } from "./studio-preview";

const meta: Meta = {
  title: "05 整页原型/同构工作台",
  parameters: {
    layout: "fullscreen"
  }
};

export default meta;

const defaultMarkdown = `---
title: 墨呈 · AI 时代沉浸预览优先工作台
subtitle: 徽墨黛青同构外壳与可视化创作基准
author: 数字化工程团队
date: 2026-12-15
version: "1.2.0"
language: zh-CN
---

# 墨呈 · AI 时代沉浸预览优先工作台

> 打开即呈现居正画卷。Markdown 源码默认隐于左侧悬浮窄轨之后，按需滑出修订；全站遵循「宣纸素笺 / 端砚松烟」深浅双套令牌。

## 1. 为什么是「预览优先」的极简布局？

- **可视区最大化**：仅保留 \`42px\` 极薄融合标题栏，去除层层叠叠的二级横条与常驻格式栏。
- **视野绝对居中**：无论是笔记本小屏还是宽屏显示器，文档纸张始终自然安放于案几正中央。
- **高频直达悬浮条**：主题快切、快速/精确/连续模式、页码与缩放聚于底部毛玻璃胶囊；文件与外观切换悬于左侧窄轨。

## 2. 内嵌流程图与 ECharts 图表工作流

\`\`\`mermaid
flowchart LR
    A["编写 Markdown 与围栏块"] --> B["安全过滤与统一渲染"]
    B --> C{"交付形式"}
    C -- "网页 / PDF" --> D["Chromium 精密分页"]
    C -- "Word" --> E["Pandoc DOCX"]
\`\`\`

\`\`\`echarts
version: 1
height: 80mm
theme: editorial
caption: 图 1 · 各季度核心指标交付趋势
option:
  title:
    text: 各季度核心指标交付趋势
  legend:
    show: true
    top: 8
  xAxis:
    type: category
    name: 季度
    data: [Q1, Q2, Q3, Q4]
  yAxis:
    type: value
    name: 交付量（份）
  series:
    - name: 计划交付
      type: bar
      data: [42, 56, 68, 84]
    - name: 实际完成
      type: bar
      data: [45, 60, 74, 92]
\`\`\`

$$
\\hat{H}\\psi(x, t) = i\\hbar \\frac{\\partial}{\\partial t}\\psi(x, t)
$$

## 3. 直连 PDF 分页引擎打印

点击右上角 **打印** 按钮，将跳过临时 PDF 导出，直接通过固定版本 Chromium / PDF 分页引擎渲染就绪后拉起系统打印对话框。

![同构渲染与高清图表导出示意](./assets/morphdoc-pipeline.png)
`;

interface DetectedFenceBlock {
  id: string;
  kind: VisualStudioKind;
  lineNumber: number;
  startOffset: number;
  endOffset: number;
  innerCode: string;
  summary: string;
}

interface WorkbenchStudioSession {
  kind: VisualStudioKind;
  initialCode?: string | undefined;
  blockRange?:
    | {
        startOffset: number;
        endOffset: number;
      }
    | undefined;
}

function detectWorkbenchFences(source: string): DetectedFenceBlock[] {
  const blocks: DetectedFenceBlock[] = [];
  const lineOf = (offset: number) =>
    source.slice(0, offset).split("\n").length;

  const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
  if (fmMatch && fmMatch[1] !== undefined) {
    const parsed = parseFrontMatterYaml(fmMatch[1]);
    blocks.push({
      id: "fence-front-matter-1",
      kind: "front-matter",
      lineNumber: 1,
      startOffset: 0,
      endOffset: fmMatch[0].length,
      innerCode: fmMatch[1],
      summary: parsed.title || "文档封面元数据"
    });
  }

  const codeFenceRegex = /```(mermaid|echarts)\r?\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null = null;
  while ((match = codeFenceRegex.exec(source)) !== null) {
    const kind = match[1] as "mermaid" | "echarts";
    const innerCode = (match[2] ?? "").replace(/\n$/, "");
    const firstLine = innerCode.split("\n")[0]?.trim() ?? "";
    blocks.push({
      id: `fence-${kind}-${match.index}`,
      kind,
      lineNumber: lineOf(match.index),
      startOffset: match.index,
      endOffset: match.index + match[0].length,
      innerCode,
      summary:
        kind === "echarts"
          ? inspectEChartsYaml(innerCode).titleText || "ECharts 图表"
          : firstLine || "Mermaid 图表"
    });
  }

  const mathBlockRegex = /(?:^|\n)\$\$\r?\n([\s\S]*?)\r?\n\$\$/g;
  while ((match = mathBlockRegex.exec(source)) !== null) {
    const leadingNewline = match[0].startsWith("\n") ? 1 : 0;
    const startOffset = match.index + leadingNewline;
    blocks.push({
      id: `fence-math-${startOffset}`,
      kind: "math",
      lineNumber: lineOf(startOffset),
      startOffset,
      endOffset: match.index + match[0].length,
      innerCode: (match[1] ?? "").trim(),
      summary: "独立公式块 $$...$$"
    });
  }

  return blocks.sort((a, b) => a.startOffset - b.startOffset);
}

type PreviewSegment =
  | {
      type: "front-matter";
      title: string;
      subtitle: string;
      author: string;
      version: string;
      date: string;
    }
  | { type: "h1"; text: string }
  | { type: "h2"; text: string }
  | { type: "quote"; text: string }
  | { type: "mermaid"; code: string }
  | { type: "echarts"; code: string }
  | { type: "math"; code: string }
  | { type: "image"; alt: string; src: string }
  | { type: "paragraph"; text: string };

function parsePreviewSegments(source: string): PreviewSegment[] {
  const segments: PreviewSegment[] = [];
  let cursor = 0;

  const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
  if (fmMatch && fmMatch[1] !== undefined) {
    const fm = parseFrontMatterYaml(fmMatch[1]);
    segments.push({
      type: "front-matter",
      title: fm.title,
      subtitle: fm.subtitle,
      author: fm.author,
      version: fm.version,
      date: fm.date
    });
    cursor = fmMatch[0].length;
  }

  const body = source.slice(cursor);
  const blockPattern =
    /```(mermaid|echarts)\r?\n([\s\S]*?)```|(?:^|\n)\$\$\r?\n([\s\S]*?)\r?\n\$\$/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null = null;

  const pushPlainText = (plain: string) => {
    for (const rawBlock of plain.split(/\n{2,}/u)) {
      const trimmed = rawBlock.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith("# ")) {
        segments.push({ type: "h1", text: trimmed.slice(2) });
      } else if (trimmed.startsWith("## ")) {
        segments.push({ type: "h2", text: trimmed.slice(3) });
      } else if (trimmed.startsWith("> ")) {
        segments.push({ type: "quote", text: trimmed.slice(2) });
      } else if (/^!\[([^\]]*)\]\(([^)]+)\)$/.test(trimmed)) {
        const imgMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed)!;
        segments.push({
          type: "image",
          alt: imgMatch[1] || "文档插图",
          src: imgMatch[2] || ""
        });
      } else {
        segments.push({ type: "paragraph", text: trimmed });
      }
    }
  };

  while ((m = blockPattern.exec(body)) !== null) {
    if (m.index > lastIdx) {
      pushPlainText(body.slice(lastIdx, m.index));
    }
    if (m[1] === "mermaid" || m[1] === "echarts") {
      segments.push({
        type: m[1],
        code: (m[2] ?? "").trim()
      });
    } else if (m[3] !== undefined) {
      segments.push({
        type: "math",
        code: m[3].trim()
      });
    }
    lastIdx = m.index + m[0].length;
  }

  if (lastIdx < body.length) {
    pushPlainText(body.slice(lastIdx));
  }

  return segments;
}

const demoThemeGroups: PreviewThemeGroup[] = [
  {
    category: "modern",
    label: "现代简洁",
    themes: [
      { id: "slate", name: "Slate 素简" },
      { id: "github", name: "GitHub 经典" },
      { id: "typora-vue", name: "Vue 清新" }
    ]
  },
  {
    category: "formal",
    label: "政企正式",
    themes: [
      { id: "feasibility", name: "可研报告 · 正式", supportsCover: true },
      { id: "tender-classic", name: "投标文件 · 经典", supportsCover: true },
      { id: "custom-ink", name: "自定义 · 松烟书院", source: "local" as const }
    ]
  }
];

const defaultExportSettings: UiExportSettings = {
  ...defaultUiExportSettings,
  header: {
    ...defaultUiExportSettings.header,
    left: { enabled: true, content: "墨呈 · 架构设计白皮书" }
  }
};

interface InteractiveWorkbenchProps {
  initialEditorOpen?: boolean;
  initialUnsaved?: boolean;
  initialError?: string | undefined;
  initialStageState?: "ready" | "loading-precise" | "needs-precise" | undefined;
  globalTheme?: UiTheme | undefined;
  globalEffects?: UiEffectsMode | undefined;
}

const PAPER_MM: Record<string, [number, number]> = {
  A3: [297, 420],
  A4: [210, 297],
  A5: [148, 210],
  Letter: [215.9, 279.4],
  Legal: [215.9, 355.6]
};

function resolveStoryPaperWidthPx(
  format: string,
  orientation: "portrait" | "landscape"
): number {
  const [shortSide, longSide] = PAPER_MM[format] ?? PAPER_MM.A4!;
  const widthMm = orientation === "landscape" ? longSide : shortSide;
  return Math.round((widthMm * 96) / 25.4);
}

const workbenchDemoPrinters: PrintPrinterInfo[] = [
  {
    name: "HP_LaserJet_M404dn_Office",
    displayName: "HP LaserJet Pro M404dn · 行政区 3F",
    isDefault: true,
    statusLabel: "就绪"
  }
];

function createWorkbenchPrintThumbnails(): PrintPageThumbnail[] {
  return [1, 2, 3].map((page) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="210" height="297" viewBox="0 0 210 297"><rect width="210" height="297" fill="#ffffff"/><rect x="20" y="24" width="118" height="10" rx="2" fill="#21343b"/><rect x="20" y="44" width="170" height="6" rx="2" fill="#d8d4ca"/><rect x="20" y="58" width="150" height="6" rx="2" fill="#d8d4ca"/><rect x="20" y="72" width="162" height="6" rx="2" fill="#d8d4ca"/><text x="20" y="276" font-size="9" fill="#6b7280">第 ${page} 页</text></svg>`;
    return {
      pageNumber: page,
      imageUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    };
  });
}

function InteractiveWorkbench({
  initialEditorOpen = false,
  initialUnsaved = false,
  initialError,
  initialStageState = "ready",
  globalTheme,
  globalEffects
}: InteractiveWorkbenchProps) {
  const [markdown, setMarkdown] = useState(defaultMarkdown);
  const [docName, setDocName] = useState("AI时代沉浸预览工作台.md");
  const [unsaved, setUnsaved] = useState(initialUnsaved);
  const [editorOpen, setEditorOpen] = useState(initialEditorOpen);
  const [editorWidthRatio, setEditorWidthRatio] = useState(0.42);
  const [previewMode, setPreviewMode] = useState<PreviewMode>(
    initialStageState === "ready" ? "quick" : "precise"
  );
  const [stageState, setStageState] = useState<
    "ready" | "loading-precise" | "needs-precise" | "error"
  >(initialError ? "error" : initialStageState);
  const [themeId, setThemeId] = useState("slate");
  const [coverEnabled, setCoverEnabled] = useState(true);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [printDialogOpen, setPrintDialogOpen] = useState(false);
  const [hasSystemPrinters, setHasSystemPrinters] = useState(true);
  const [exportSettings, setExportSettings] =
    useState<UiExportSettings>(defaultExportSettings);
  const [dialogType, setDialogType] = useState<"unsaved" | "new-location" | null>(
    null
  );
  const [toast, setToast] = useState<ExportToastState | null>(null);
  const [printing, setPrinting] = useState(false);
  const [localTheme, setLocalTheme] = useState<UiTheme | null>(null);
  const [localEffects, setLocalEffects] = useState<UiEffectsMode | null>(null);
  const [localPlatform, setLocalPlatform] = useState<HostPlatform | null>(null);
  const [logoVariant, setLogoVariant] = useState<LogoVariant>("mark");
  const [toolbarHint, setToolbarHint] = useState<string | undefined>(undefined);
  const [inspectorControlsOpen, setInspectorControlsOpen] = useState(false);
  const [fileDropDemoOpen, setFileDropDemoOpen] = useState(false);
  const [scrollSyncEnabled, setScrollSyncEnabled] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [outlinePinned, setOutlinePinned] = useState(false);
  const [fenceNavigatorPinned, setFenceNavigatorPinned] = useState(false);
  const [activeOutlineId, setActiveOutlineId] = useState<string | undefined>(
    undefined
  );
  const editorTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [studioSession, setStudioSession] =
    useState<WorkbenchStudioSession | null>(null);
  const [mediaMenuState, setMediaMenuState] = useState<{
    x: number;
    y: number;
    target: PreviewMediaTarget;
  } | null>(null);
  const [assetExportSession, setAssetExportSession] = useState<{
    target: PreviewMediaTarget;
    code?: string | undefined;
  } | null>(null);

  const commitMarkdownChange = (nextMarkdown: string) => {
    setMarkdown((prev) => {
      if (prev === nextMarkdown) {
        return prev;
      }
      setUndoStack((hist) => [...hist.slice(-24), prev]);
      setRedoStack([]);
      return nextMarkdown;
    });
    setUnsaved(true);
  };

  const detectedFences = useMemo(
    () => detectWorkbenchFences(markdown),
    [markdown]
  );

  const outlineItems = useMemo(() => {
    const lines = markdown.split("\n");
    const items: Array<{
      id: string;
      text: string;
      level: 1 | 2 | 3 | 4 | 5 | 6;
      pageNumber: number;
      sourceLine: number;
    }> = [];
    let inFence = false;
    let inFrontMatter = false;
    lines.forEach((line, index) => {
      const trimmed = line.trim();
      if (index === 0 && trimmed === "---") {
        inFrontMatter = true;
        return;
      }
      if (inFrontMatter) {
        if (trimmed === "---") {
          inFrontMatter = false;
        }
        return;
      }
      if (/^```|^\$\$/.test(trimmed)) {
        inFence = !inFence;
        return;
      }
      if (inFence) {
        return;
      }
      const m = /^(#{1,6})\s+(.+)$/.exec(trimmed);
      if (m && m[1] && m[2]) {
        items.push({
          id: `heading-${index + 1}`,
          text: m[2].trim(),
          level: m[1].length as 1 | 2 | 3 | 4 | 5 | 6,
          pageNumber: Math.max(1, Math.min(6, Math.floor(index / 18) + 1)),
          sourceLine: index + 1
        });
      }
    });
    return items;
  }, [markdown]);

  const editorMetrics = useMemo(() => {
    const lines = markdown.split("\n").length;
    const chars = markdown.replace(/\s+/g, "").length;
    return { lines, chars };
  }, [markdown]);
  const workbenchPrintThumbnails = useMemo(
    () => createWorkbenchPrintThumbnails(),
    []
  );

  const activeThemeSupportsCover = useMemo(
    () =>
      demoThemeGroups
        .flatMap((g) => g.themes)
        .some((t) => t.id === themeId && Boolean(t.supportsCover)),
    [themeId]
  );

  const previewSegments = useMemo(
    () => parsePreviewSegments(markdown),
    [markdown]
  );

  const insertTextAtEditorCaret = (snippet: string, wrapPair?: [string, string]) => {
    const textarea = editorTextareaRef.current;
    if (!textarea) {
      commitMarkdownChange(`${markdown}\n${snippet}`);
      return;
    }
    const start = textarea.selectionStart ?? markdown.length;
    const end = textarea.selectionEnd ?? markdown.length;
    const selected = markdown.slice(start, end);
    const inserted = wrapPair
      ? `${wrapPair[0]}${selected || snippet}${wrapPair[1]}`
      : snippet;
    const next = `${markdown.slice(0, start)}${inserted}${markdown.slice(end)}`;
    commitMarkdownChange(next);
    window.requestAnimationFrame(() => {
      textarea.focus();
      const pos = start + inserted.length;
      textarea.setSelectionRange(pos, pos);
    });
  };

  const openStudioFromToolbar = (kind: VisualStudioKind) => {
    setToolbarHint(kind);
    if (kind === "front-matter") {
      const existingFm = detectedFences.find((b) => b.kind === "front-matter");
      if (existingFm) {
        setStudioSession({
          kind: "front-matter",
          initialCode: existingFm.innerCode,
          blockRange: {
            startOffset: existingFm.startOffset,
            endOffset: existingFm.endOffset
          }
        });
        return;
      }
    }
    setStudioSession({ kind });
  };

  const handleToolbarCommand = (cmd: string) => {
    setToolbarHint(cmd);
    if (cmd === "undo") {
      setUndoStack((hist) => {
        const last = hist[hist.length - 1];
        if (last === undefined) return hist;
        setRedoStack((r) => [...r, markdown]);
        setMarkdown(last);
        setUnsaved(true);
        return hist.slice(0, -1);
      });
      return;
    }
    if (cmd === "redo") {
      setRedoStack((hist) => {
        const nextVal = hist[hist.length - 1];
        if (nextVal === undefined) return hist;
        setUndoStack((u) => [...u, markdown]);
        setMarkdown(nextVal);
        setUnsaved(true);
        return hist.slice(0, -1);
      });
      return;
    }
    if (cmd === "bold") return insertTextAtEditorCaret("加粗文本", ["**", "**"]);
    if (cmd === "italic") return insertTextAtEditorCaret("斜体文本", ["*", "*"]);
    if (cmd === "strikethrough") return insertTextAtEditorCaret("删除文本", ["~~", "~~"]);
    if (cmd === "inline-code") return insertTextAtEditorCaret("code", ["`", "`"]);
    if (cmd === "quote") return insertTextAtEditorCaret("\n> 引用要点说明\n");
    if (cmd === "unordered-list") return insertTextAtEditorCaret("\n- 无序列表项\n");
    if (cmd === "ordered-list") return insertTextAtEditorCaret("\n1. 有序列表项\n");
    if (cmd === "task-list") return insertTextAtEditorCaret("\n- [ ] 待办任务项\n");
    if (cmd === "code-block")
      return insertTextAtEditorCaret("\n```ts\nconsole.log('MorphDoc');\n```\n");
    if (cmd === "link")
      return insertTextAtEditorCaret("[参考链接](https://example.com)");
    if (cmd === "image")
      return insertTextAtEditorCaret("![示意图](./assets/diagram.png)");
    if (cmd === "horizontal-rule") return insertTextAtEditorCaret("\n---\n");
    if (cmd.startsWith("heading-")) {
      const lvl = Number(cmd.replace("heading-", ""));
      if (lvl >= 1 && lvl <= 6) {
        return insertTextAtEditorCaret(`\n${"#".repeat(lvl)} ${lvl} 级标题\n`);
      }
      return insertTextAtEditorCaret("\n正文段落内容\n");
    }
  };

  const triggerExport = (format: "PDF" | "DOCX") => {
    setToast({
      status: "progress",
      title: `正在导出 ${format}`,
      detail: `${docName}（${exportSettings.paperFormat}）`
    });
    window.setTimeout(() => {
      setToast({
        status: "success",
        title: `${format} 导出完成`,
        detail: `已写入 ~/Documents/${docName.replace(/\.md$/u, "")}.${format.toLowerCase()}`
      });
    }, 900);
  };

  const triggerDirectPrint = () => {
    setPrintDialogOpen(true);
  };

  const handlePrintSubmit = (printOptions: PrintJobOptions) => {
    if (printing) {
      return;
    }
    setPrinting(true);
    setToast({
      status: "progress",
      title: "正在通过 PDF 分页引擎投递打印",
      detail: `${docName} · ${printOptions.copies} 份`
    });
    window.setTimeout(() => {
      setPrinting(false);
      setPrintDialogOpen(false);
      setToast({
        status: "success",
        title: "已投递至打印队列",
        detail: `${printOptions.deviceName || "系统打印面板"} · ${printOptions.copies} 份`
      });
    }, 900);
  };

  const docActions = {
    onOpenMarkdown: () => setDialogType("unsaved"),
    onNewMarkdown: () => setDialogType("new-location"),
    onSaveMarkdown: () => {
      setUnsaved(false);
      setToast({
        status: "success",
        title: "已保存文件",
        detail: docName
      });
    },
    onSaveMarkdownAs: () => {
      setDocName("AI时代沉浸预览工作台-副本.md");
      setUnsaved(false);
    },
    onOpenTutorial: (id: string) => {
      setDocName(`教程-${id}.md`);
    },
    onOpenThemeSample: (id: string) => {
      setThemeId(id);
    },
    onOpenThemeDirectory: () => {
      setToast({
        status: "success",
        title: "已打开主题目录",
        detail: "~/Library/Application Support/MorphDoc/themes"
      });
    },
    onRefreshThemes: () => {
      setToast({
        status: "success",
        title: "主题清单已刷新",
        detail: "已加载 15 套内置主题与 1 套本地主题"
      });
    }
  };

  const effectiveTheme: UiTheme = localTheme ?? globalTheme ?? "light";
  const effectiveEffects: UiEffectsMode = localEffects ?? globalEffects ?? "liquid";

  const content = (
    <div
      className="md-ui-root"
      data-md-theme={effectiveTheme}
      data-md-effects={effectiveEffects}
      style={{
        position: "relative",
        height: "100vh",
        display: "flex",
        flexDirection: "column"
      }}
    >
      <div style={{ flex: 1, minHeight: 0 }}>
        <WorkspaceShell
          editorOpen={editorOpen}
          onEditorOpenChange={setEditorOpen}
          editorWidthRatio={editorWidthRatio}
          onEditorWidthRatioChange={setEditorWidthRatio}
          scrollSyncEnabled={scrollSyncEnabled}
          onToggleScrollSync={() => {
            setScrollSyncEnabled((prev) => {
              const next = !prev;
              setToast({
                status: "success",
                title: next ? "已开启单向同步滚动" : "已解除滚动绑定",
                detail: next
                  ? "预览将根据标题锚点单向跟随源码位置"
                  : "源码与预览恢复各自独立滚动"
              });
              return next;
            });
          }}
          outlineOpen={outlineOpen}
          onOutlineOpenChange={setOutlineOpen}
          outlineItems={outlineItems}
          activeOutlineId={activeOutlineId ?? outlineItems[0]?.id}
          outlinePinned={outlinePinned}
          onOutlinePinnedChange={setOutlinePinned}
          onSelectOutlineItem={(item) => {
            setActiveOutlineId(item.id);
            setPage(item.pageNumber ?? 1);
            setToast({
              status: "success",
              title: `定位标题：${item.text}`,
              detail: `第 ${item.pageNumber ?? 1} 页 · 源码第 ${item.sourceLine ?? 1} 行`
            });
          }}
          fenceBlocks={detectedFences}
          fenceNavigatorPinned={fenceNavigatorPinned}
          onFenceNavigatorPinnedChange={setFenceNavigatorPinned}
          onSelectFenceBlock={(block) => {
            const matched = detectedFences.find((item) => item.id === block.id);
            if (!matched) {
              return;
            }
            setStudioSession({
              kind: matched.kind,
              initialCode: matched.innerCode,
              blockRange: {
                startOffset: matched.startOffset,
                endOffset: matched.endOffset
              }
            });
          }}
          editorFooter={
            <>
              <span>
                {editorMetrics.chars} 字 · {editorMetrics.lines} 行 · 预计{" "}
                {Math.max(1, Math.ceil(editorMetrics.lines / 28))} 页
              </span>
              <span>
                {scrollSyncEnabled
                  ? "单向同步跟随：开启"
                  : "独立滚动：默认关闭"}
              </span>
            </>
          }
          fileDropActive={fileDropDemoOpen}
          fileDropHint="Storybook 拖拽打开演示态"
          documentActions={docActions}
          tutorials={[
            { id: "quickstart", name: "5 分钟上手墨呈" },
            { id: "charts", name: "Mermaid 与 ECharts 混排规范" }
          ]}
          themeSampleGroups={demoThemeGroups.map((g) => ({
            id: g.category,
            label: g.label,
            items: g.themes.map((t) => ({ id: t.id, name: t.name }))
          }))}
          uiTheme={effectiveTheme}
          onToggleUiTheme={() =>
            setLocalTheme(effectiveTheme === "dark" ? "light" : "dark")
          }
          uiEffects={effectiveEffects}
          onToggleUiEffects={() => {
            const next: UiEffectsMode =
              effectiveEffects === "liquid" ? "reduced" : "liquid";
            setLocalEffects(next);
            setToast({
              status: "success",
              title:
                next === "liquid"
                  ? "已开启水滴液态玻璃特效"
                  : "已切换至极简省电模式",
              detail:
                next === "liquid"
                  ? "已启用实时毛玻璃折射与水滴流动动效"
                  : "已关闭模糊滤镜与过渡动画，零 GPU 合成开销"
            });
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          titlebar={{
            documentName: docName,
            unsaved,
            statusText: initialError
              ? initialError
              : unsaved
                ? "未保存"
                : "预览已同步",
            hasError: Boolean(initialError),
            logoVariant,
            printing,
            onPrint: triggerDirectPrint,
            exportCommands: [
              {
                id: "pdf",
                label: "PDF",
                description: "使用固定版本 Chromium 导出可搜索 PDF",
                onSelect: () => triggerExport("PDF")
              },
              {
                id: "docx",
                label: "DOCX",
                description: "通过 Pandoc 生成可编辑 Word 文档",
                onSelect: () => triggerExport("DOCX")
              }
            ]
          }}
          editorToolbar={
            <MarkdownToolbar
              activeHintId={toolbarHint}
              disabledCommands={{
                undo: undoStack.length === 0,
                redo: redoStack.length === 0
              }}
              onOpenStudio={openStudioFromToolbar}
              onCommand={handleToolbarCommand}
              onInsertTable={(cols, rows) => {
                const header = `| ${Array.from({ length: cols }, (_, i) => `列${i + 1}`).join(" | ")} |`;
                const sep = `| ${Array.from({ length: cols }, () => "---").join(" | ")} |`;
                const body = Array.from(
                  { length: Math.max(1, rows - 1) },
                  (_, r) =>
                    `| ${Array.from({ length: cols }, (__, c) => `数据${r + 1}-${c + 1}`).join(" | ")} |`
                ).join("\n");
                setToolbarHint("table");
                insertTextAtEditorCaret(`\n${header}\n${sep}\n${body}\n`);
              }}
            />
          }
          editorContent={
            <textarea
              ref={editorTextareaRef}
              aria-label="Markdown 源文本编辑器"
              value={markdown}
              onChange={(event) => {
                commitMarkdownChange(event.target.value);
              }}
              style={{
                display: "block",
                width: "100%",
                height: "100%",
                minHeight: "100%",
                padding: "16px 20px",
                border: 0,
                resize: "none",
                outline: "none",
                background: "transparent",
                color: "var(--md-ui-fg-primary)",
                fontFamily: "var(--md-ui-font-mono)",
                fontSize: "13px",
                lineHeight: 1.7
              }}
            />
          }
          preview={{
            documentTitle: "墨呈 · 东方墨韵产品外壳设计基线",
            previewMode,
            onPreviewModeChange: setPreviewMode,
            themeId,
            themeGroups: demoThemeGroups,
            onThemeChange: setThemeId,
            coverEnabled,
            onCoverEnabledChange: (next) => {
              setCoverEnabled(next);
              setToast({
                status: "success",
                title: next ? "已开启主题独立封面页" : "已隐藏独立封面页",
                detail: next ? "支持封面的主题将渲染专用封面首页" : "预览直接从正文首页开始"
              });
            },
            currentPage: page,
            totalPages: 6,
            onPageChange: setPage,
            zoomPercent: zoom,
            onZoomChange: setZoom,
            paperWidthPx: resolveStoryPaperWidthPx(
              exportSettings.paperFormat,
              exportSettings.orientation
            ),
            stageState: initialError ? "error" : stageState,
            errorMessage: initialError,
            onRequestPreciseGenerate: () => {
              setStageState("loading-precise");
              window.setTimeout(() => {
                setStageState("ready");
                setToast({
                  status: "success",
                  title: "精确 PDF 分页完成",
                  detail: "已切换至固定版本 Chromium 实测页面"
                });
              }, 900);
            },
            children: (
              <article
                style={{
                  padding: "56px 60px",
                  fontFamily:
                    themeId === "custom-ink"
                      ? "var(--md-ui-font-display)"
                      : "var(--md-ui-font-sans)",
                  lineHeight: 1.8,
                  color: "#1f2328"
                }}
              >
                <div
                  style={{
                    marginBottom: "18px",
                    paddingBottom: "10px",
                    borderBottom: "1px solid #e6e3dc",
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "11px",
                    color: "#6b7280"
                  }}
                >
                  <span>
                    {exportSettings.header.enabled &&
                    exportSettings.header.left.enabled
                      ? exportSettings.header.left.content
                      : "无页眉"}
                  </span>
                  <span>
                    主题：{themeId} · {exportSettings.paperFormat}（
                    {exportSettings.orientation === "portrait" ? "纵向" : "横向"}）
                  </span>
                </div>
                {previewSegments.map((seg, idx) => {
                  if (seg.type === "front-matter") {
                    if (!activeThemeSupportsCover || !coverEnabled) {
                      return null;
                    }
                    return (
                      <section
                        key={idx}
                        data-preview-cover-page="true"
                        aria-label="主题独立封面页"
                        style={{
                          minHeight: "640px",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          padding: "72px 36px 52px",
                          marginBottom: "40px",
                          borderBottom: "2px dashed #d6d2c7",
                          textAlign: "center"
                        }}
                      >
                        <div>
                          <div
                            style={{
                              fontSize: "12px",
                              letterSpacing: "0.18em",
                              color: "#1d4b58",
                              fontWeight: 700,
                              marginBottom: "28px"
                            }}
                          >
                            {themeId === "tender-classic"
                              ? "投标文件 · 专用封面"
                              : "可行性研究报告 · 专用封面"}
                          </div>
                          <h1
                            style={{
                              fontSize: "28px",
                              lineHeight: 1.4,
                              margin: "0 0 14px",
                              color: "#111827"
                            }}
                          >
                            {seg.title || "未命名文档"}
                          </h1>
                          {seg.subtitle ? (
                            <p
                              style={{
                                fontSize: "15px",
                                color: "#4b5563",
                                margin: 0
                              }}
                            >
                              {seg.subtitle}
                            </p>
                          ) : null}
                        </div>

                        <div
                          style={{
                            width: "72%",
                            margin: "0 auto",
                            paddingTop: "20px",
                            borderTop: "1px solid #d6d2c7",
                            display: "grid",
                            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                            gap: "12px",
                            fontSize: "12px",
                            color: "#4b5563"
                          }}
                        >
                          <div>
                            <div style={{ color: "#9ca3af", marginBottom: "2px" }}>编制单位</div>
                            <strong>{seg.author || "研发团队"}</strong>
                          </div>
                          <div>
                            <div style={{ color: "#9ca3af", marginBottom: "2px" }}>版本</div>
                            <strong>{seg.version || "v1.0"}</strong>
                          </div>
                          <div>
                            <div style={{ color: "#9ca3af", marginBottom: "2px" }}>日期</div>
                            <strong>{seg.date || "2026-12-15"}</strong>
                          </div>
                        </div>
                      </section>
                    );
                  }
                  if (seg.type === "mermaid") {
                    const mermaidIndex = previewSegments
                      .slice(0, idx)
                      .filter((item) => item.type === "mermaid").length;
                    return (
                      <div
                        key={idx}
                        data-preview-media="mermaid"
                        title="右键可复制图片、复制 SVG、另存为高清图片或在工作室编辑"
                        onContextMenu={(event) => {
                          event.preventDefault();
                          setMediaMenuState({
                            x: event.clientX,
                            y: event.clientY,
                            target: {
                              kind: "mermaid",
                              title: `Mermaid 流程图 #${mermaidIndex + 1}`,
                              blockId: `preview-mermaid-${idx}`,
                              fenceIndex: mermaidIndex
                            }
                          });
                        }}
                        style={{
                          margin: "16px 0",
                          padding: "14px 16px",
                          border: "1px solid #dce5e7",
                          borderRadius: "10px",
                          background: "#f8fbfc",
                          cursor: "context-menu"
                        }}
                      >
                        <div style={{ fontSize: "11px", color: "#1d4b58", fontWeight: 700, marginBottom: "8px" }}>
                          Mermaid 图形渲染预览（右键操作）
                        </div>
                        <pre style={{ margin: 0, fontSize: "12px", whiteSpace: "pre-wrap", color: "#374151" }}>
                          {seg.code}
                        </pre>
                      </div>
                    );
                  }
                  if (seg.type === "echarts") {
                    const ec = inspectEChartsYaml(seg.code);
                    const echartsIndex = previewSegments
                      .slice(0, idx)
                      .filter((item) => item.type === "echarts").length;
                    return (
                      <div
                        key={idx}
                        data-preview-media="echarts"
                        title="右键可复制图片、复制 SVG、另存为高清图片或在工作室编辑"
                        onContextMenu={(event) => {
                          event.preventDefault();
                          setMediaMenuState({
                            x: event.clientX,
                            y: event.clientY,
                            target: {
                              kind: "echarts",
                              title: ec.titleText || `ECharts 图表 #${echartsIndex + 1}`,
                              blockId: `preview-echarts-${idx}`,
                              fenceIndex: echartsIndex
                            }
                          });
                        }}
                        style={{
                          margin: "16px 0",
                          padding: "14px 16px",
                          border: "1px solid #dce5e7",
                          borderRadius: "10px",
                          background: "#f8fbfc",
                          cursor: "context-menu"
                        }}
                      >
                        <div style={{ fontSize: "12px", fontWeight: 700, color: "#111827", textAlign: "center" }}>
                          {ec.titleText || "ECharts 数据图表"}
                        </div>
                        <div style={{ fontSize: "11px", color: "#6b7280", textAlign: "center", marginBottom: "8px" }}>
                          主题 {ec.theme} · 高度 {ec.height} · 图例：
                          {ec.legendShow ? ec.legendPosition : "关闭"}
                          {ec.xAxisName ? ` · X轴(${ec.xAxisName})` : ""}
                          {ec.yAxisName ? ` · Y轴(${ec.yAxisName})` : ""}
                        </div>
                        <svg viewBox="0 0 360 110" width="100%" height="110" aria-hidden="true">
                          <line x1="36" y1="92" x2="324" y2="92" stroke="#9ca3af" />
                          <rect x="64" y="42" width="32" height="50" rx="4" fill="#1d4b58" />
                          <rect x="134" y="28" width="32" height="64" rx="4" fill="#2c6f7e" />
                          <rect x="204" y="18" width="32" height="74" rx="4" fill="#4690a0" />
                          <rect x="274" y="8" width="32" height="84" rx="4" fill="#7bb3be" />
                        </svg>
                        {ec.caption ? (
                          <div style={{ fontSize: "11px", color: "#4b5563", textAlign: "center", marginTop: "4px" }}>
                            {ec.caption}
                          </div>
                        ) : null}
                      </div>
                    );
                  }
                  if (seg.type === "image") {
                    return (
                      <figure
                        key={idx}
                        data-preview-media="image"
                        title="右键可复制或另存为图片"
                        onContextMenu={(event) => {
                          event.preventDefault();
                          setMediaMenuState({
                            x: event.clientX,
                            y: event.clientY,
                            target: {
                              kind: "image",
                              title: seg.alt,
                              alt: seg.alt,
                              src: seg.src,
                              blockId: `preview-image-${idx}`
                            }
                          });
                        }}
                        style={{
                          margin: "16px 0",
                          padding: "12px 14px",
                          border: "1px solid #e5e2da",
                          borderRadius: "10px",
                          background: "#faf9f5",
                          cursor: "context-menu",
                          textAlign: "center"
                        }}
                      >
                        <svg viewBox="0 0 380 86" width="100%" height="86" aria-hidden="true">
                          <rect x="8" y="10" width="94" height="66" rx="8" fill="#1d4b58" opacity="0.14" stroke="#1d4b58" />
                          <text x="55" y="47" textAnchor="middle" fontSize="11" fill="#1d4b58">Markdown</text>
                          <path d="M104 43h38" stroke="#1d4b58" strokeWidth="1.8" />
                          <rect x="144" y="10" width="92" height="66" rx="8" fill="#2c6f7e" opacity="0.16" stroke="#2c6f7e" />
                          <text x="190" y="47" textAnchor="middle" fontSize="11" fill="#1d4b58">同源渲染</text>
                          <path d="M238 43h38" stroke="#1d4b58" strokeWidth="1.8" />
                          <rect x="278" y="10" width="94" height="66" rx="8" fill="#7bb3be" opacity="0.24" stroke="#1d4b58" />
                          <text x="325" y="47" textAnchor="middle" fontSize="11" fill="#1d4b58">高清图 / PDF</text>
                        </svg>
                        <figcaption style={{ marginTop: "6px", fontSize: "11px", color: "#6b7280" }}>
                          {seg.alt} · {seg.src}（右键操作）
                        </figcaption>
                      </figure>
                    );
                  }
                  if (seg.type === "math") {
                    return (
                      <div
                        key={idx}
                        style={{
                          margin: "14px 0",
                          padding: "12px 16px",
                          borderRadius: "8px",
                          background: "#f7f5ef",
                          textAlign: "center",
                          fontFamily: "Georgia, serif",
                          fontStyle: "italic",
                          fontSize: "16px"
                        }}
                      >
                        {seg.code}
                      </div>
                    );
                  }
                  if (seg.type === "h1") {
                    return (
                      <h1
                        key={idx}
                        style={{
                          fontSize: "24px",
                          margin: "0 0 14px",
                          color: "#111827"
                        }}
                      >
                        {seg.text}
                      </h1>
                    );
                  }
                  if (seg.type === "h2") {
                    return (
                      <h2
                        key={idx}
                        style={{
                          fontSize: "17px",
                          margin: "22px 0 10px",
                          paddingBottom: "4px",
                          borderBottom: "1px solid #ece9e1",
                          color: "#1d4b58"
                        }}
                      >
                        {seg.text}
                      </h2>
                    );
                  }
                  if (seg.type === "quote") {
                    return (
                      <blockquote
                        key={idx}
                        style={{
                          margin: "12px 0",
                          padding: "8px 14px",
                          borderLeft: "3px solid #1d4b58",
                          background: "#f8f6f0",
                          color: "#4b5563"
                        }}
                      >
                        {seg.text}
                      </blockquote>
                    );
                  }
                  return (
                    <p
                      key={idx}
                      style={{
                        margin: "10px 0",
                        whiteSpace: "pre-wrap",
                        fontSize: "14px"
                      }}
                    >
                      {seg.text}
                    </p>
                  );
                })}
              </article>
            )
          }}
          overlays={
            <>
              <ExportSettingsDrawer
                open={settingsOpen}
                value={exportSettings}
                themeName={themeId}
                onChange={setExportSettings}
                onReset={() => setExportSettings(defaultExportSettings)}
                onClose={() => setSettingsOpen(false)}
              />
              <PrintDialog
                open={printDialogOpen}
                mode={(localPlatform ?? "macos") === "web" ? "web" : "desktop"}
                documentName={docName}
                layoutSummary={{
                  paperFormat: exportSettings.paperFormat,
                  orientation: exportSettings.orientation,
                  themeName: themeId,
                  totalPages: workbenchPrintThumbnails.length
                }}
                thumbnails={workbenchPrintThumbnails}
                printers={hasSystemPrinters ? workbenchDemoPrinters : []}
                printing={printing}
                onRefreshPrinters={() => setHasSystemPrinters((prev) => !prev)}
                onOpenLayoutSettings={() => {
                  setPrintDialogOpen(false);
                  setSettingsOpen(true);
                }}
                onSaveAsPdf={() => {
                  setPrintDialogOpen(false);
                  triggerExport("PDF");
                }}
                onSubmit={handlePrintSubmit}
                onClose={() => setPrintDialogOpen(false)}
              />
              {dialogType === "new-location" ? (
                <DocumentActionDialog
                  type="new-location"
                  open
                  onCurrentWindow={() => {
                    setMarkdown("# 新建空白文档\n\n");
                    setDocName("未命名文档.md");
                    setUnsaved(false);
                    setDialogType(null);
                  }}
                  onNewWindow={() => setDialogType(null)}
                  onCancel={() => setDialogType(null)}
                />
              ) : null}
              {dialogType === "unsaved" ? (
                <DocumentActionDialog
                  type="unsaved"
                  open
                  onSave={() => {
                    setUnsaved(false);
                    setDialogType(null);
                  }}
                  onDiscard={() => {
                    setUnsaved(false);
                    setDialogType(null);
                  }}
                  onCancel={() => setDialogType(null)}
                />
              ) : null}
              <ExportToast toast={toast} onDismiss={() => setToast(null)} />
              <VisualBlockStudioDialog
                open={studioSession !== null}
                kind={studioSession?.kind ?? "mermaid"}
                initialCode={studioSession?.initialCode}
                editingExistingBlock={Boolean(studioSession?.blockRange)}
                renderPreview={renderStudioStoryPreview}
                onCopyPreviewImage={(ctx) => {
                  setToast({
                    status: "success",
                    title: "已复制高清 PNG 图片到剪贴板",
                    detail: `${ctx.kind === "mermaid" ? "Mermaid" : "ECharts"} 2x 高清位图`
                  });
                }}
                onExportPreviewImage={(ctx) => {
                  const title =
                    ctx.kind === "echarts"
                      ? inspectEChartsYaml(ctx.code).titleText || "echarts-chart"
                      : "mermaid-diagram";
                  setAssetExportSession({
                    target: {
                      kind: ctx.kind === "echarts" ? "echarts" : "mermaid",
                      title
                    },
                    code: ctx.code
                  });
                }}
                onClose={() => setStudioSession(null)}
                onApply={(result) => {
                  const wrapped =
                    result.kind === "front-matter"
                      ? `---\n${result.code}\n---\n`
                      : result.kind === "math"
                        ? result.mathMode === "inline"
                          ? `$${result.code}$`
                          : `$$\n${result.code}\n$$`
                        : `\`\`\`${result.kind}\n${result.code}\n\`\`\``;

                  const range = studioSession?.blockRange;
                  const nextMarkdown = range
                    ? `${markdown.slice(0, range.startOffset)}${wrapped}${markdown.slice(range.endOffset)}`
                    : result.kind === "front-matter"
                      ? `${wrapped}\n${markdown.replace(/^---[\s\S]*?---\s*/, "")}`
                      : `${markdown.replace(/\n+$/, "")}\n\n${wrapped}\n`;

                  commitMarkdownChange(nextMarkdown);
                  setStudioSession(null);
                  setToast({
                    status: "success",
                    title: range ? "已原地更新围栏源码" : "已将工作室内容插入文档"
                  });
                }}
              />
              <PreviewMediaContextMenu
                open={mediaMenuState !== null}
                x={mediaMenuState?.x ?? 0}
                y={mediaMenuState?.y ?? 0}
                target={mediaMenuState?.target ?? null}
                onClose={() => setMediaMenuState(null)}
                onCopyPng={(target) => {
                  setToast({
                    status: "success",
                    title: "已复制图片（PNG）到剪贴板",
                    detail: target.title || target.kind
                  });
                }}
                onCopySvg={(target) => {
                  setToast({
                    status: "success",
                    title: "已复制矢量 SVG 源码",
                    detail: target.title || target.kind
                  });
                }}
                onSaveAs={(target) => {
                  if (target.kind === "image") {
                    setToast({
                      status: "success",
                      title: "已另存为图片文件",
                      detail: `${target.title || "image"}.png`
                    });
                    return;
                  }
                  const sameKind = detectedFences.filter((f) => f.kind === target.kind);
                  const matched = sameKind[target.fenceIndex ?? 0];
                  setAssetExportSession({
                    target,
                    code: matched?.innerCode
                  });
                }}
                onEditInStudio={(target) => {
                  if (target.kind !== "mermaid" && target.kind !== "echarts") {
                    return;
                  }
                  const sameKind = detectedFences.filter((f) => f.kind === target.kind);
                  const matched = sameKind[target.fenceIndex ?? 0];
                  setStudioSession({
                    kind: target.kind,
                    initialCode: matched?.innerCode,
                    blockRange: matched
                      ? {
                          startOffset: matched.startOffset,
                          endOffset: matched.endOffset
                        }
                      : undefined
                  });
                }}
              />
              <AssetExportDialog
                open={assetExportSession !== null}
                mediaKind={assetExportSession?.target.kind ?? "echarts"}
                mediaTitle={assetExportSession?.target.title}
                initialFileName={assetExportSession?.target.title || "morphdoc-chart"}
                renderThumbnail={
                  assetExportSession?.code &&
                  (assetExportSession.target.kind === "mermaid" ||
                    assetExportSession.target.kind === "echarts")
                    ? () =>
                        renderStudioStoryPreview(
                          {
                            kind: assetExportSession.target.kind as "mermaid" | "echarts",
                            code: assetExportSession.code!,
                            frontMatter: parseFrontMatterYaml(""),
                            mermaidLayout: "dagre",
                            echartsTheme: "editorial",
                            mathMode: "block"
                          },
                          { compact: true }
                        )
                    : undefined
                }
                onCopyPng={(opts: AssetExportOptions) => {
                  setToast({
                    status: "success",
                    title: "已复制高清 PNG 到剪贴板",
                    detail: `${opts.fileName}.${opts.format}（${opts.scale}x）`
                  });
                }}
                onExport={(opts: AssetExportOptions) => {
                  const presetSpec = ASSET_EXPORT_PRESETS.find((p) => p.id === opts.preset);
                  setAssetExportSession(null);
                  setToast({
                    status: "success",
                    title: `已导出 ${opts.format.toUpperCase()} 高清图片`,
                    detail: `${opts.fileName || "chart-export"}.${opts.format} · ${presetSpec?.label ?? opts.preset}`
                  });
                }}
                onClose={() => setAssetExportSession(null)}
              />
            </>
          }
        />
      </div>

      {/* 收纳至右下角的极简评审小浮标：绝不遮挡顶部 42px 融合标题栏真实比例 */}
      <div
        style={{
          position: "fixed",
          right: "14px",
          bottom: "18px",
          zIndex: 70,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: "8px"
        }}
      >
        {inspectorControlsOpen ? (
          <div
            style={{
              padding: "12px",
              borderRadius: "12px",
              border: "1px solid var(--md-ui-border-default)",
              background: "var(--md-ui-bg-elevated)",
              boxShadow: "var(--md-ui-shadow-popover)",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              fontSize: "12px",
              minWidth: "220px"
            }}
          >
            <strong style={{ color: "var(--md-ui-accent-primary)" }}>
              Storybook 评审控制台
            </strong>
            <label style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
              <span>LOGO 形态</span>
              <select
                value={logoVariant}
                onChange={(event) =>
                  setLogoVariant(event.target.value as LogoVariant)
                }
              >
                <option value="mark">透明水墨标</option>
                <option value="tile">宣纸微黄徽章</option>
              </select>
            </label>
            <label style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
              <span>宿主平台</span>
              <select
                value={localPlatform ?? "follow"}
                onChange={(event) => {
                  const val = event.target.value;
                  setLocalPlatform(val === "follow" ? null : (val as HostPlatform));
                }}
              >
                <option value="follow">跟随顶栏</option>
                <option value="web">Web</option>
                <option value="macos">macOS</option>
                <option value="windows">Windows</option>
              </select>
            </label>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              <button
                type="button"
                className="md-ui-chip"
                onClick={() => setDialogType("unsaved")}
              >
                未保存弹窗
              </button>
              <button
                type="button"
                className="md-ui-chip"
                onClick={() => setFileDropDemoOpen((prev) => !prev)}
              >
                {fileDropDemoOpen ? "关闭拖拽遮罩" : "演示文件拖拽遮罩"}
              </button>
              <button
                type="button"
                className="md-ui-chip"
                onClick={() =>
                  setToast({
                    status: "error",
                    title: "渲染警告",
                    detail: "示例模拟：第 2 个 ECharts 图表缺少 yAxis 配置"
                  })
                }
              >
                报错 Toast
              </button>
            </div>
          </div>
        ) : null}
        <button
          type="button"
          className="md-ui-chip"
          onClick={() => setInspectorControlsOpen((v) => !v)}
        >
          {inspectorControlsOpen ? "收起评审工具" : "评审工具"}
        </button>
      </div>
    </div>
  );

  if (localPlatform) {
    return (
      <HostPlatformProvider platform={localPlatform}>
        {content}
      </HostPlatformProvider>
    );
  }
  return content;
}

export const FullInteractiveWorkbench: StoryObj = {
  name: "沉浸预览优先（默认态）",
  render: (_args, context) => (
    <InteractiveWorkbench
      globalTheme={context.globals.theme as UiTheme | undefined}
      globalEffects={context.globals.effects as UiEffectsMode | undefined}
    />
  )
};

export const EditorDrawerExpanded: StoryObj = {
  name: "源码编辑区按需展开态",
  render: (_args, context) => (
    <InteractiveWorkbench
      initialEditorOpen
      initialUnsaved
      globalTheme={context.globals.theme as UiTheme | undefined}
      globalEffects={context.globals.effects as UiEffectsMode | undefined}
    />
  )
};

export const RenderErrorState: StoryObj = {
  name: "渲染异常阻断状态",
  render: (_args, context) => (
    <InteractiveWorkbench
      initialUnsaved
      initialError="渲染失败：第 42 行 Mermaid 语法存在未闭合括号"
      globalTheme={context.globals.theme as UiTheme | undefined}
      globalEffects={context.globals.effects as UiEffectsMode | undefined}
    />
  )
};

export const EmptyAndPreciseLoadingState: StoryObj = {
  name: "精确分页加载与待生成引导态",
  render: (_args, context) => (
    <InteractiveWorkbench
      initialStageState="needs-precise"
      globalTheme={context.globals.theme as UiTheme | undefined}
      globalEffects={context.globals.effects as UiEffectsMode | undefined}
    />
  )
};

export const NarrowResponsiveDrawer: StoryObj = {
  name: "窄屏响应式浮层编辑态",
  parameters: {
    viewport: {
      defaultViewport: "tablet"
    }
  },
  render: (_args, context) => (
    <InteractiveWorkbench
      initialEditorOpen
      initialUnsaved
      globalTheme={context.globals.theme as UiTheme | undefined}
      globalEffects={context.globals.effects as UiEffectsMode | undefined}
    />
  )
};
