import { useMemo, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  DocumentActionDialog,
  ExportSettingsDrawer,
  ExportToast,
  HostPlatformProvider,
  MarkdownToolbar,
  PrintDialog,
  WorkspaceShell,
  defaultUiExportSettings,
  type ExportToastState,
  type HostPlatform,
  type LogoVariant,
  type PreviewMode,
  type PrintJobOptions,
  type PrintPageThumbnail,
  type PrintPrinterInfo,
  type UiEffectsMode,
  type UiExportSettings,
  type UiTheme
} from "../src";

const meta: Meta = {
  title: "05 整页原型/同构工作台",
  parameters: {
    layout: "fullscreen"
  }
};

export default meta;

const defaultMarkdown = `# 墨呈 · AI 时代沉浸预览优先工作台

> 打开即呈现居正画卷。Markdown 源码默认隐于左侧悬浮窄轨之后，按需滑出修订；全站遵循「宣纸素笺 / 端砚松烟」深浅双套令牌。

## 1. 为什么是「预览优先」的极简布局？

- **可视区最大化**：仅保留 \`42px\` 极薄融合标题栏，去除层层叠叠的二级横条与常驻格式栏。
- **视野绝对居中**：无论是笔记本小屏还是宽屏显示器，文档纸张始终自然安放于案几正中央。
- **高频直达悬浮条**：主题快切、快速/精确/连续模式、页码与缩放聚于底部毛玻璃胶囊；文件与外观切换悬于左侧窄轨。

## 2. 直连 PDF 分页引擎打印

点击右上角 **打印** 按钮，将跳过临时 PDF 导出，直接通过固定版本 Chromium / PDF 分页引擎渲染就绪后拉起系统打印对话框。

| 输出路径 | 分页与样式来源 | 与预览一致性 |
| --- | --- | --- |
| 直接打印（Web / Desktop） | PDF 分页引擎内存出纸 | 100% 一致 |
| 导出 PDF | 固定版本 Chromium | 100% 一致 |
| 导出 DOCX | Pandoc + 媒体捕获 | 主题令牌对齐 |

\`\`\`ts
// 产品外壳按宿主能力自适应，Web / macOS / Windows 同构一套代码
export const host = useHostCapabilities();
\`\`\`
`;

const demoThemeGroups = [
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
      { id: "feasibility", name: "可研报告 · 正式" },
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
  const workbenchPrintThumbnails = useMemo(
    () => createWorkbenchPrintThumbnails(),
    []
  );

  const previewHtmlParagraphs = useMemo(
    () =>
      markdown
        .split(/\n{2,}/u)
        .map((block) => block.trim())
        .filter(Boolean),
    [markdown]
  );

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
              onCommand={(cmd) => {
                setToolbarHint(cmd);
                setMarkdown((prev) => `${prev}\n<!-- 插入格式指令: ${cmd} -->`);
                setUnsaved(true);
              }}
              onInsertTable={(cols, rows) => {
                const header = `| ${Array.from({ length: cols }, (_, i) => `列${i + 1}`).join(" | ")} |`;
                const sep = `| ${Array.from({ length: cols }, () => "---").join(" | ")} |`;
                const body = Array.from(
                  { length: Math.max(1, rows - 1) },
                  (_, r) =>
                    `| ${Array.from({ length: cols }, (__, c) => `数据${r + 1}-${c + 1}`).join(" | ")} |`
                ).join("\n");
                setToolbarHint("table");
                setMarkdown((prev) => `${prev}\n\n${header}\n${sep}\n${body}\n`);
                setUnsaved(true);
              }}
            />
          }
          editorContent={
            <textarea
              aria-label="Markdown 源文本编辑器"
              value={markdown}
              onChange={(event) => {
                setMarkdown(event.target.value);
                setUnsaved(true);
              }}
              style={{
                width: "100%",
                height: "100%",
                padding: "18px 20px",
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
                {previewHtmlParagraphs.map((block, idx) => {
                  if (block.startsWith("# ")) {
                    return (
                      <h1
                        key={idx}
                        style={{
                          fontSize: "24px",
                          margin: "0 0 14px",
                          color: "#111827"
                        }}
                      >
                        {block.slice(2)}
                      </h1>
                    );
                  }
                  if (block.startsWith("## ")) {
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
                        {block.slice(3)}
                      </h2>
                    );
                  }
                  if (block.startsWith("> ")) {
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
                        {block.slice(2)}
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
                      {block}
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
