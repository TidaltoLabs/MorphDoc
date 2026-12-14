import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  AppTitlebar,
  Button,
  DocumentActionDialog,
  ExportSettingsDrawer,
  ExportToast,
  HostPlatformProvider,
  MarkdownToolbar,
  PreviewStage,
  defaultUiExportSettings,
  type ExportToastState,
  type HostPlatform,
  type PreviewMode,
  type UiExportSettings,
  type UiTheme
} from "../src";

const meta: Meta = {
  title: "04 产品外壳/标题栏与核心模块"
};

export default meta;

const sampleThemeGroups = [
  {
    category: "modern",
    label: "现代简洁",
    themes: [
      { id: "slate", name: "Slate 素简" },
      { id: "github", name: "GitHub 经典" }
    ]
  },
  {
    category: "formal",
    label: "政企正式",
    themes: [
      { id: "feasibility", name: "可研报告 · 正式", source: "local" as const }
    ]
  }
];

const initialSettings: UiExportSettings = {
  ...defaultUiExportSettings,
  header: {
    ...defaultUiExportSettings.header,
    left: { enabled: true, content: "墨呈 · 技术方案" },
    right: { enabled: true, content: "内部评审稿" }
  }
};

export const CrossPlatformTitlebars: StoryObj = {
  name: "三端极薄 42px 融合标题栏对照（含打印入口）",
  render: () => {
    const [editorOpen, setEditorOpen] = useState(false);
    const [uiTheme, setUiTheme] = useState<UiTheme>("light");
    const [printing, setPrinting] = useState(false);
    const platforms: Array<{
      id: HostPlatform;
      label: string;
      docName: string;
      unsaved: boolean;
    }> = [
      {
        id: "web",
        label: "Web 浏览器端（极薄 42px 顶栏）",
        docName: "产品架构白皮书.md",
        unsaved: false
      },
      {
        id: "macos",
        label: "Desktop · macOS（hiddenInset 左侧交通灯融入）",
        docName: "季度研发复盘与路线图.md",
        unsaved: true
      },
      {
        id: "windows",
        label: "Desktop · Windows（右侧最小化/最大化/关闭控件）",
        docName: "接口契约与排版验收.md",
        unsaved: true
      }
    ];

    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "22px",
          maxWidth: "1200px",
          margin: "0 auto"
        }}
      >
        {platforms.map((entry) => (
          <div
            key={entry.id}
            style={{ display: "flex", flexDirection: "column", gap: "8px" }}
          >
            <span className="md-ui-kicker">{entry.label}</span>
            <HostPlatformProvider platform={entry.id}>
              <div
                style={{
                  border: "1px solid var(--md-ui-border-default)",
                  borderRadius: "10px",
                  overflow: "hidden",
                  boxShadow: "var(--md-ui-shadow-popover)"
                }}
              >
                <AppTitlebar
                  documentName={entry.docName}
                  unsaved={entry.unsaved}
                  statusText={entry.unsaved ? "已改动" : "已同步"}
                  editorOpen={editorOpen}
                  onToggleEditor={() => setEditorOpen((v) => !v)}
                  printing={printing}
                  onPrint={() => {
                    setPrinting(true);
                    window.setTimeout(() => setPrinting(false), 900);
                  }}
                  compactInlineControls
                  uiTheme={uiTheme}
                  onToggleUiTheme={() =>
                    setUiTheme((t) => (t === "light" ? "dark" : "light"))
                  }
                  documentActions={{
                    onOpenMarkdown: () => {},
                    onNewMarkdown: () => {},
                    onSaveMarkdown: () => {},
                    onSaveMarkdownAs: () => {}
                  }}
                  onOpenSettings={() => {}}
                  exportCommands={[
                    {
                      id: "pdf",
                      label: "PDF",
                      description: "固定版本 Chromium 高保真可搜索 PDF",
                      onSelect: () => {}
                    },
                    {
                      id: "docx",
                      label: "DOCX",
                      description: "保留公式、图表图像与可编辑表格的 Word 文档",
                      onSelect: () => {}
                    }
                  ]}
                />
              </div>
            </HostPlatformProvider>
          </div>
        ))}
      </div>
    );
  }
};

export const StageAndDockModule: StoryObj = {
  name: "居正案几舞台、底部指挥胶囊与排版抽屉",
  render: () => {
    const [lastCmd, setLastCmd] = useState<string | undefined>(undefined);
    const [mode, setMode] = useState<PreviewMode>("quick");
    const [themeId, setThemeId] = useState("slate");
    const [page, setPage] = useState(2);
    const [zoom, setZoom] = useState(100);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [settings, setSettings] = useState<UiExportSettings>(initialSettings);

    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "18px",
          maxWidth: "1080px",
          margin: "0 auto"
        }}
      >
        <div
          style={{
            border: "1px solid var(--md-ui-border-default)",
            borderRadius: "var(--md-ui-radius-lg)"
          }}
        >
          <MarkdownToolbar
            onCommand={setLastCmd}
            onInsertTable={(cols, rows) => setLastCmd(`table:${cols}x${rows}`)}
            activeHintId={lastCmd}
          />
        </div>

        <div
          style={{
            height: "560px",
            display: "flex",
            border: "1px solid var(--md-ui-border-default)",
            borderRadius: "var(--md-ui-radius-xl)",
            overflow: "hidden"
          }}
        >
          <PreviewStage
            documentTitle="案几舞台预览"
            previewMode={mode}
            onPreviewModeChange={setMode}
            themeId={themeId}
            themeGroups={sampleThemeGroups}
            onThemeChange={setThemeId}
            currentPage={page}
            totalPages={8}
            onPageChange={setPage}
            zoomPercent={zoom}
            onZoomChange={setZoom}
            onOpenSettings={() => setDrawerOpen(true)}
          >
            <div style={{ padding: "48px 54px", lineHeight: 1.75 }}>
              <h1 style={{ marginTop: 0 }}>画卷居正 · 沉浸预览舞台</h1>
              <p>
                去掉顶部冗余二级横条后，纸张直接铺展在视野正中，主题切换、分页模式、页码跳转与缩放统一收敛于底部毛玻璃指挥胶囊。
              </p>
              <p>
                当前纸张：{settings.paperFormat} ·{" "}
                {settings.orientation === "portrait" ? "纵向" : "横向"} · 上边距{" "}
                {settings.margins.top}
              </p>
            </div>
          </PreviewStage>
        </div>

        <ExportSettingsDrawer
          open={drawerOpen}
          value={settings}
          themeName="Slate 素简"
          onChange={setSettings}
          onResetMarginsToTheme={() =>
            setSettings((prev) => ({
              ...prev,
              marginMode: "theme",
              margins: { ...initialSettings.margins }
            }))
          }
          onResetDecorationsToTheme={() =>
            setSettings((prev) => ({
              ...prev,
              pageDecorationsMode: "theme",
              header: { ...initialSettings.header },
              footer: { ...initialSettings.footer }
            }))
          }
          onReset={() => setSettings(initialSettings)}
          onClose={() => setDrawerOpen(false)}
        />
      </div>
    );
  }
};

export const ExportSettingsDrawerPreview: StoryObj = {
  name: "导出与排版设置抽屉（默认展开验收）",
  render: () => {
    const [open, setOpen] = useState(true);
    const [settings, setSettings] = useState<UiExportSettings>(initialSettings);

    return (
      <div style={{ minHeight: "640px", padding: "20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
            重新打开导出与排版设置抽屉
          </Button>
          <span style={{ fontSize: "12px", color: "var(--md-ui-fg-secondary)" }}>
            当前配置：{settings.paperFormat} ·{" "}
            {settings.orientation === "portrait" ? "纵向" : "横向"} · 边距（
            {settings.marginMode === "theme" ? "跟随主题" : "自定义"}）：
            {settings.margins.top}
          </span>
        </div>

        <ExportSettingsDrawer
          open={open}
          value={settings}
          themeName="Slate 素简"
          onChange={setSettings}
          onResetMarginsToTheme={() =>
            setSettings((prev) => ({
              ...prev,
              marginMode: "theme",
              margins: { ...initialSettings.margins }
            }))
          }
          onResetDecorationsToTheme={() =>
            setSettings((prev) => ({
              ...prev,
              pageDecorationsMode: "theme",
              header: { ...initialSettings.header },
              footer: { ...initialSettings.footer }
            }))
          }
          onReset={() => setSettings(initialSettings)}
          onClose={() => setOpen(false)}
        />
      </div>
    );
  }
};

export const DialogsAndToastsMatrix: StoryObj = {
  name: "弹窗与 Toast 全状态矩阵",
  render: () => {
    const [dialogMode, setDialogMode] = useState<
      "none" | "new-location" | "unsaved" | "unsaved-busy"
    >("none");
    const samples: Array<{ id: string; toast: ExportToastState }> = [
      {
        id: "progress",
        toast: {
          status: "progress",
          title: "正在通过 Chromium 渲染 PDF",
          detail: "第 3 / 8 页 · 正在等待 ECharts 图表矢量捕获…"
        }
      },
      {
        id: "success",
        toast: {
          status: "success",
          title: "DOCX 导出成功",
          detail: "~/Documents/架构白皮书.docx"
        }
      },
      {
        id: "error",
        toast: {
          status: "error",
          title: "PDF 打印拉起失败",
          detail: "第 18 行 Mermaid 图表存在非法语法，已中止打印。"
        }
      }
    ];

    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "20px",
          maxWidth: "960px",
          margin: "0 auto"
        }}
      >
        <section
          style={{
            padding: "18px 20px",
            border: "1px solid var(--md-ui-border-subtle)",
            borderRadius: "var(--md-ui-radius-xl)",
            background: "var(--md-ui-bg-surface)",
            display: "flex",
            flexDirection: "column",
            gap: "12px"
          }}
        >
          <h3 style={{ margin: 0, fontSize: "15px" }}>文档操作弹窗交互预览</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDialogMode("new-location")}
            >
              打开「新建文档位置」弹窗
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDialogMode("unsaved")}
            >
              打开「未保存变更拦截」弹窗
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDialogMode("unsaved-busy")}
            >
              打开「正在保存中」弹窗
            </Button>
          </div>
        </section>

        <section
          style={{
            padding: "18px 20px",
            border: "1px solid var(--md-ui-border-subtle)",
            borderRadius: "var(--md-ui-radius-xl)",
            background: "var(--md-ui-bg-surface)",
            display: "flex",
            flexDirection: "column",
            gap: "12px"
          }}
        >
          <h3 style={{ margin: 0, fontSize: "15px" }}>导出通知三态卡片</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
            {samples.map((entry) => (
              <ExportToast
                key={entry.id}
                toast={entry.toast}
                onDismiss={() => {}}
              />
            ))}
          </div>
        </section>

        {dialogMode === "new-location" ? (
          <DocumentActionDialog
            type="new-location"
            open
            onCurrentWindow={() => setDialogMode("none")}
            onNewWindow={() => setDialogMode("none")}
            onCancel={() => setDialogMode("none")}
          />
        ) : dialogMode === "unsaved" || dialogMode === "unsaved-busy" ? (
          <DocumentActionDialog
            type="unsaved"
            open
            busy={dialogMode === "unsaved-busy"}
            onSave={() => setDialogMode("none")}
            onDiscard={() => setDialogMode("none")}
            onCancel={() => setDialogMode("none")}
          />
        ) : null}
      </div>
    );
  }
};
