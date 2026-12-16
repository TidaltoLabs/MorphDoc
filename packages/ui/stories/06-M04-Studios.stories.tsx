import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  AssetExportDialog,
  Button,
  DocumentOutlinePanel,
  FenceBlockNavigator,
  MarkdownToolbar,
  PreviewMediaContextMenu,
  VisualBlockStudioDialog,
  WorkspaceShell,
  parseFrontMatterYaml,
  type AssetExportOptions,
  type DocumentOutlineItem,
  type EditorFenceBlockItem,
  type PreviewMediaTarget,
  type UiEffectsMode,
  type UiTheme,
  type VisualStudioKind
} from "../src";
import { renderStudioStoryPreview } from "./studio-preview";

const meta: Meta = {
  title: "06 M04 新功能/可视化块工作室与导航",
  parameters: {
    layout: "fullscreen"
  }
};

export default meta;

const demoOutlineItems: DocumentOutlineItem[] = [
  { id: "h1", text: "一、总览与设计原则", level: 1, pageNumber: 1, sourceLine: 12 },
  { id: "h2", text: "1.1 徽墨黛青同构隔离边界", level: 2, pageNumber: 1, sourceLine: 18 },
  { id: "h3", text: "1.2 标题锚点单向滚动同步", level: 2, pageNumber: 2, sourceLine: 36 },
  { id: "h4", text: "1.2.1 无标题比例回退策略", level: 3, pageNumber: 2, sourceLine: 44 },
  { id: "h5", text: "二、四类可视化工作室", level: 1, pageNumber: 3, sourceLine: 68 },
  { id: "h6", text: "2.1 Front Matter 四类扩展形态", level: 2, pageNumber: 3, sourceLine: 74 }
];

const officialYamlSample = [
  "title: 关于进一步推进数字办公标准建设的通知",
  "subtitle: 2026 年度技术规范与文档协同指引",
  "author: 数字化办公推进小组",
  "department: 综合研发管理部",
  "date: 2026-12-15",
  "version: v2.0",
  "keywords: [数字化转型, 公文排版, 协同规范]",
  "language: zh-CN",
  "document:",
  "  profile: official",
  "  issuer: 综合办公室",
  "  number: 研办发〔2026〕18号",
  "  secrecy: 内部公开",
  "  urgency: 平件",
  "  signatory: 李明",
  "  copyTo: [研发中心, 质量保障部]",
  "  printingOffice: 文印中心"
].join("\n");

export const MarkdownToolbarRedesign: StoryObj = {
  render: () => {
    const [lastCmd, setLastCmd] = useState("bold");
    const [openStudio, setOpenStudio] = useState<VisualStudioKind | null>(null);
    return (
      <div style={{ padding: 28, maxWidth: 680 }}>
        <p style={{ margin: "0 0 12px", fontSize: 13, color: "var(--md-ui-fg-secondary)" }}>
          统一 16×16 线性 SVG 图标 + 独立四大可视化工作室入口（当前激活：{lastCmd}）
        </p>
        <div
          style={{
            border: "1px solid var(--md-ui-border-default)",
            borderRadius: 12,
            overflow: "hidden"
          }}
        >
          <MarkdownToolbar
            activeHintId={lastCmd}
            activeCommands={{ [lastCmd]: true }}
            onCommand={(cmd) => setLastCmd(cmd)}
            onInsertTable={(c, r) => setLastCmd(`table-${c}x${r}`)}
            onOpenStudio={(kind) => {
              setLastCmd(kind);
              setOpenStudio(kind);
            }}
          />
        </div>
        <VisualBlockStudioDialog
          open={openStudio !== null}
          kind={openStudio ?? "mermaid"}
          renderPreview={renderStudioStoryPreview}
          onApply={() => setOpenStudio(null)}
          onClose={() => setOpenStudio(null)}
        />
      </div>
    );
  }
};

export const DocumentOutlineFloatingCard: StoryObj = {
  render: (_args, context) => {
    const [open, setOpen] = useState(true);
    const [pinned, setPinned] = useState(false);
    const [activeId, setActiveId] = useState("h3");
    const [editorOpen, setEditorOpen] = useState(false);
    const [syncEnabled, setSyncEnabled] = useState(false);
    const [localTheme, setLocalTheme] = useState<UiTheme | null>(null);
    const [localEffects, setLocalEffects] = useState<UiEffectsMode | null>(null);

    const effectiveTheme =
      localTheme ?? ((context.globals.theme as UiTheme | undefined) ?? "light");
    const effectiveEffects =
      localEffects ??
      ((context.globals.effects as UiEffectsMode | undefined) ?? "liquid");

    return (
      <div
        className="md-ui-root"
        data-md-theme={effectiveTheme}
        data-md-effects={effectiveEffects}
        style={{ height: "100vh" }}
      >
        <WorkspaceShell
          editorOpen={editorOpen}
          onEditorOpenChange={setEditorOpen}
          scrollSyncEnabled={syncEnabled}
          onToggleScrollSync={() => setSyncEnabled((s) => !s)}
          outlineOpen={open}
          onOutlineOpenChange={setOpen}
          outlineItems={demoOutlineItems}
          activeOutlineId={activeId}
          outlinePinned={pinned}
          onOutlinePinnedChange={setPinned}
          onSelectOutlineItem={(item) => setActiveId(item.id)}
          documentActions={{
            onOpenMarkdown: () => undefined,
            onNewMarkdown: () => undefined,
            onSaveMarkdown: () => undefined
          }}
          uiTheme={effectiveTheme}
          onToggleUiTheme={() =>
            setLocalTheme(effectiveTheme === "dark" ? "light" : "dark")
          }
          uiEffects={effectiveEffects}
          onToggleUiEffects={() =>
            setLocalEffects(effectiveEffects === "liquid" ? "reduced" : "liquid")
          }
          onOpenSettings={() => undefined}
          editorContent={
            <div style={{ padding: 16, fontSize: 13 }}>
              开启编辑区时，左侧窄轨显现「同步滚动」按钮（默认关闭）。
            </div>
          }
          titlebar={{
            documentName: "M04 大纲与同步示例.md",
            unsaved: false,
            statusText: "预览居中 · 大纲浮层不挤压纸张",
            exportCommands: []
          }}
          preview={{
            previewMode: "quick",
            onPreviewModeChange: () => undefined,
            themeId: "slate",
            themeGroups: [
              {
                category: "modern",
                label: "现代",
                themes: [{ id: "slate", name: "Slate 素简" }]
              }
            ],
            onThemeChange: () => undefined,
            currentPage: 2,
            totalPages: 3,
            onPageChange: () => undefined,
            zoomPercent: 100,
            onZoomChange: () => undefined,
            children: (
              <div style={{ padding: "48px 56px", lineHeight: 1.8 }}>
                <h1>一、总览与设计原则</h1>
                <p>居正纸张舞台保持几何位置不变，悬浮大纲卡片覆盖在墨水窄轨右侧。</p>
              </div>
            )
          }}
        />
        {!open ? (
          <div style={{ position: "fixed", bottom: 20, right: 20, zIndex: 99 }}>
            <DocumentOutlinePanel
              open={false}
              items={demoOutlineItems}
              onSelectItem={() => undefined}
              onClose={() => undefined}
            />
          </div>
        ) : null}
      </div>
    );
  }
};

function renderReopenFallback(label: string, onReopen: () => void) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center"
      }}
    >
      <Button variant="primary" onClick={onReopen}>
        重新打开{label}
      </Button>
    </div>
  );
}

export const FrontMatterStudio: StoryObj = {
  render: () => {
    const [open, setOpen] = useState(true);
    return (
      <div style={{ minHeight: "100vh" }}>
        {!open
          ? renderReopenFallback("Front Matter 封面工作室", () => setOpen(true))
          : null}
        <VisualBlockStudioDialog
          open={open}
          kind="front-matter"
          editingExistingBlock
          initialCode={officialYamlSample}
          renderPreview={renderStudioStoryPreview}
          onApply={() => setOpen(false)}
          onClose={() => setOpen(false)}
        />
      </div>
    );
  }
};

export const MermaidStudio: StoryObj = {
  render: () => {
    const [open, setOpen] = useState(true);
    const [exportOpen, setExportOpen] = useState(false);
    const [hint, setHint] = useState<string | null>(null);
    return (
      <div style={{ minHeight: "100vh" }}>
        {!open
          ? renderReopenFallback("Mermaid 图表工作室", () => setOpen(true))
          : null}
        <VisualBlockStudioDialog
          open={open}
          kind="mermaid"
          editingExistingBlock
          renderPreview={renderStudioStoryPreview}
          onCopyPreviewImage={() => setHint("已复制 Mermaid PNG 到剪贴板")}
          onExportPreviewImage={() => setExportOpen(true)}
          diagnostics={hint ? [hint] : undefined}
          onApply={() => setOpen(false)}
          onClose={() => setOpen(false)}
        />
        <AssetExportDialog
          open={exportOpen}
          mediaKind="mermaid"
          mediaTitle="Mermaid 流程图"
          initialFileName="mermaid-diagram"
          onExport={(opts) => {
            setExportOpen(false);
            setHint(`已导出 ${opts.fileName}.${opts.format}（${opts.preset}）`);
          }}
          onClose={() => setExportOpen(false)}
        />
      </div>
    );
  }
};

export const EChartsStudio: StoryObj = {
  render: () => {
    const [open, setOpen] = useState(true);
    const [exportOpen, setExportOpen] = useState(false);
    return (
      <div style={{ minHeight: "100vh" }}>
        {!open
          ? renderReopenFallback("ECharts 图表工作室", () => setOpen(true))
          : null}
        <VisualBlockStudioDialog
          open={open}
          kind="echarts"
          renderPreview={renderStudioStoryPreview}
          onExportPreviewImage={() => setExportOpen(true)}
          onCopyPreviewImage={() => undefined}
          diagnostics={["提示：双轴图建议明确标注第二纵轴单位，避免图例重叠。"]}
          onApply={() => setOpen(false)}
          onClose={() => setOpen(false)}
        />
        <AssetExportDialog
          open={exportOpen}
          mediaKind="echarts"
          mediaTitle="各季度核心指标交付趋势"
          initialFileName="echarts-quarterly"
          onExport={() => setExportOpen(false)}
          onClose={() => setExportOpen(false)}
        />
      </div>
    );
  }
};

export const MathFormulaStudio: StoryObj = {
  render: () => {
    const [open, setOpen] = useState(true);
    return (
      <div style={{ minHeight: "100vh" }}>
        {!open
          ? renderReopenFallback("KaTeX 数学公式工作室", () => setOpen(true))
          : null}
        <VisualBlockStudioDialog
          open={open}
          kind="math"
          renderPreview={renderStudioStoryPreview}
          onApply={() => setOpen(false)}
          onClose={() => setOpen(false)}
        />
      </div>
    );
  }
};

const longOutlineItems: DocumentOutlineItem[] = Array.from(
  { length: 34 },
  (_, index) => {
    const idx = index + 1;
    const level: 1 | 2 | 3 =
      index % 7 === 0 ? 1 : index % 3 === 0 ? 2 : 3;
    return {
      id: `long-h-${idx}`,
      text:
        level === 1
          ? `第 ${Math.floor(index / 7) + 1} 章 · 同构工作台系统架构总纲`
          : level === 2
            ? `${idx}. 渲染隔离、滚动插值与样式边界校验规则`
            : `${idx}.1 超长目录边界下的固定图钉与独立容器滚动验证条目`,
      level,
      pageNumber: Math.floor(index / 4) + 1,
      sourceLine: idx * 14
    };
  }
);

/**
 * 超长 34 项标题 + 初始图钉锁定状态压测场景：
 * 验证 `pinned=true` 时大纲锚定于左侧窄轨外侧分道（x=64px），与 LiquidRail 物理零重叠，
 * 且卡片内部独立滚动、不挤压纸张或触碰底部指挥条；悬停 LiquidRail 时水滴标签浮于大纲上方。
 */
export const LongOutlinePinnedScroll: StoryObj = {
  render: (_args, context) => {
    const [open, setOpen] = useState(true);
    const [pinned, setPinned] = useState(true);
    const [activeId, setActiveId] = useState("long-h-1");
    const [editorOpen, setEditorOpen] = useState(false);
    const [syncEnabled, setSyncEnabled] = useState(false);
    const [localTheme, setLocalTheme] = useState<UiTheme | null>(null);
    const [localEffects, setLocalEffects] = useState<UiEffectsMode | null>(null);

    const effectiveTheme =
      localTheme ?? ((context.globals.theme as UiTheme | undefined) ?? "light");
    const effectiveEffects =
      localEffects ??
      ((context.globals.effects as UiEffectsMode | undefined) ?? "liquid");

    return (
      <div
        className="md-ui-root"
        data-md-theme={effectiveTheme}
        data-md-effects={effectiveEffects}
        style={{ height: "100vh" }}
      >
        <WorkspaceShell
          editorOpen={editorOpen}
          onEditorOpenChange={setEditorOpen}
          scrollSyncEnabled={syncEnabled}
          onToggleScrollSync={() => setSyncEnabled((s) => !s)}
          outlineOpen={open}
          onOutlineOpenChange={setOpen}
          outlineItems={longOutlineItems}
          activeOutlineId={activeId}
          outlinePinned={pinned}
          onOutlinePinnedChange={setPinned}
          onSelectOutlineItem={(item) => setActiveId(item.id)}
          documentActions={{
            onOpenMarkdown: () => undefined,
            onNewMarkdown: () => undefined,
            onSaveMarkdown: () => undefined
          }}
          uiTheme={effectiveTheme}
          onToggleUiTheme={() =>
            setLocalTheme(effectiveTheme === "dark" ? "light" : "dark")
          }
          uiEffects={effectiveEffects}
          onToggleUiEffects={() =>
            setLocalEffects(effectiveEffects === "liquid" ? "reduced" : "liquid")
          }
          onOpenSettings={() => undefined}
          editorContent={
            <div style={{ padding: 16, fontSize: 13 }}>
              分栏开启后大纲与左侧窄轨整体平移，仍保持严格分道零重叠。
            </div>
          }
          titlebar={{
            documentName: "M04 超长目录固定滚动压测.md",
            unsaved: false,
            statusText: "34 项标题 · 图钉锁定 + 独立滚动",
            exportCommands: []
          }}
          preview={{
            previewMode: "quick",
            onPreviewModeChange: () => undefined,
            themeId: "slate",
            themeGroups: [
              {
                category: "modern",
                label: "现代",
                themes: [{ id: "slate", name: "Slate 素简" }]
              }
            ],
            onThemeChange: () => undefined,
            currentPage: 1,
            totalPages: 9,
            onPageChange: () => undefined,
            zoomPercent: 100,
            onZoomChange: () => undefined,
            children: (
              <div style={{ padding: "48px 56px", lineHeight: 1.8 }}>
                <h1>第 1 章 · 同构工作台系统架构总纲</h1>
                <p>
                  本场景用于压测 34 级超长大纲在 <code>pinned=true</code>{" "}
                  常驻态下与左侧 <code>LiquidRail</code> 的空间分道与层级共存。
                </p>
                {longOutlineItems.slice(1, 14).map((item) => (
                  <p key={item.id} style={{ color: "#4b5563" }}>
                    <strong>{item.text}</strong> — 对应源码第 {item.sourceLine} 行。
                  </p>
                ))}
              </div>
            )
          }}
        />
      </div>
    );
  }
};

const demoFenceBlocks: EditorFenceBlockItem[] = [
  {
    id: "demo-fm-1",
    kind: "front-matter",
    lineNumber: 1,
    summary: "墨呈 · AI 时代沉浸预览优先工作台"
  },
  {
    id: "demo-mermaid-1",
    kind: "mermaid",
    lineNumber: 59,
    summary: "flowchart LR · 交付管线"
  },
  {
    id: "demo-echarts-1",
    kind: "echarts",
    lineNumber: 67,
    summary: "图 1 · 各季度核心指标交付趋势"
  },
  {
    id: "demo-math-1",
    kind: "math",
    lineNumber: 94,
    summary: "薛定谔方程独立公式块"
  }
];

/**
 * 编辑区右上角三态湿墨「围栏块直达」独立演练故事：
 * 验证右上角水滴形态、向右上反向径向扩散与收缩、图钉常驻以及 0 围栏彻底自动隐藏。
 */
export const FenceBlockNavigatorDroplet: StoryObj = {
  render: () => {
    const [hasFences, setHasFences] = useState(true);
    const [pinned, setPinned] = useState(false);
    const [lastSelected, setLastSelected] = useState<string>("尚未点击条目");

    return (
      <div
        style={{
          padding: 24,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          minHeight: "100vh"
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 10
          }}
        >
          <Button
            variant={hasFences ? "secondary" : "primary"}
            onClick={() => setHasFences((prev) => !prev)}
          >
            {hasFences ? "清空围栏（验证 0 块自动隐藏）" : "恢复 4 个围栏块"}
          </Button>
          <Button
            variant="secondary"
            onClick={() => setPinned((prev) => !prev)}
          >
            {pinned ? "切换为未固定（水滴态）" : "切换为图钉固定"}
          </Button>
          <span
            style={{
              fontSize: 12,
              color: "var(--md-ui-fg-secondary)"
            }}
          >
            最近选择：{lastSelected}
          </span>
        </div>

        <div
          className="md-ui-editor-pane__stage"
          style={{
            width: 480,
            maxWidth: "100%",
            height: 460,
            border: "1px solid var(--md-ui-border-default)",
            borderRadius: "var(--md-ui-radius-lg)",
            background: "var(--md-ui-bg-editor)"
          }}
        >
          <div
            className="md-ui-editor-pane__surface"
            style={{ padding: "18px 20px", fontFamily: "var(--md-ui-font-mono)", fontSize: 13, lineHeight: 1.7 }}
          >
            {hasFences ? (
              <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>{`---
title: 墨呈 · AI 时代沉浸预览优先工作台
---

# 第 1 章 渲染管线

\`\`\`mermaid
flowchart LR
  A["Markdown 源码"] --> B["Chromium PDF"]
\`\`\`

\`\`\`echarts
version: 1
height: 80mm
option:
  title:
    text: 各季度核心指标交付趋势
\`\`\`

$$
\\hat{H}\\psi(x, t) = i\\hbar \\frac{\\partial}{\\partial t}\\psi(x, t)
$$`}</pre>
            ) : (
              <p style={{ margin: 0, color: "var(--md-ui-fg-muted)" }}>
                当前仅含纯正文 Markdown，无任何可编辑可视化围栏块，右上角水滴自动彻底隐去。
              </p>
            )}
          </div>
          <FenceBlockNavigator
            blocks={hasFences ? demoFenceBlocks : []}
            pinned={pinned}
            onPinnedChange={setPinned}
            onSelectBlock={(block) =>
              setLastSelected(`${block.kind}（L${block.lineNumber}）· ${block.summary ?? ""}`)
            }
          />
        </div>
      </div>
    );
  }
};

/**
 * 预览图类右键上下文菜单与高清图表导出（对齐 `morphdoc-server@0.6.0` `AssetService`）演练故事：
 * 验证 Mermaid / ECharts / 普通图片三类媒体右键菜单差异与 5 档高清导出预设联动。
 */
export const PreviewMediaContextMenuAndExport: StoryObj = {
  render: () => {
    const [menu, setMenu] = useState<{
      x: number;
      y: number;
      target: PreviewMediaTarget;
    } | null>(null);
    const [exportTarget, setExportTarget] = useState<PreviewMediaTarget | null>(null);
    const [lastAction, setLastAction] = useState("请在下方任意图表/图片上点击右键，或使用快捷触发按钮");

    const sampleEchartsCode = [
      "version: 1",
      "height: 80mm",
      "theme: editorial",
      "caption: 图 1 · 交付性能趋势",
      "option:",
      "  title:",
      "    text: 季度核心指标",
      "  legend:",
      "    show: true",
      "    top: 8",
      "  xAxis:",
      "    type: category",
      "    data: [Q1, Q2, Q3, Q4]",
      "  series:",
      "    - name: 计划",
      "      type: bar",
      "      data: [42, 56, 68, 84]",
      "    - name: 实际",
      "      type: bar",
      "      data: [45, 60, 74, 92]"
    ].join("\n");

    const openMenuFor = (
      x: number,
      y: number,
      target: PreviewMediaTarget
    ) => {
      setMenu({ x, y, target });
    };

    return (
      <div
        style={{
          padding: 28,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          gap: 16
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 10
          }}
        >
          <Button
            variant="secondary"
            size="sm"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              openMenuFor(rect.left, rect.bottom + 8, {
                kind: "echarts",
                title: "季度核心指标"
              });
            }}
          >
            唤起 ECharts 右键菜单
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              openMenuFor(rect.left, rect.bottom + 8, {
                kind: "image",
                title: "architecture-flow.png",
                alt: "架构流水线示意"
              });
            }}
          >
            唤起普通图片右键菜单
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() =>
              setExportTarget({
                kind: "echarts",
                title: "季度核心指标"
              })
            }
          >
            直接打开高清导出弹窗
          </Button>
          <span style={{ fontSize: 12, color: "var(--md-ui-fg-secondary)" }}>
            最近操作：{lastAction}
          </span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 16
          }}
        >
          <div
            data-story-card="mermaid"
            onContextMenu={(e) => {
              e.preventDefault();
              openMenuFor(e.clientX, e.clientY, {
                kind: "mermaid",
                title: "渲染链路流程图"
              });
            }}
            style={{
              padding: 16,
              borderRadius: 12,
              border: "1px solid var(--md-ui-border-default)",
              background: "var(--md-ui-bg-elevated)",
              cursor: "context-menu"
            }}
          >
            <strong style={{ display: "block", marginBottom: 8, fontSize: 13 }}>
              Mermaid 图表（右键测试 4 项菜单）
            </strong>
            {renderStudioStoryPreview({
              kind: "mermaid",
              code: "flowchart LR\n  A[\"源码\"] --> B[\"SVG / PNG\"]\n  B --> C[\"高清直出\"]",
              frontMatter: parseFrontMatterYaml(""),
              mermaidLayout: "dagre",
              echartsTheme: "editorial",
              mathMode: "block"
            })}
          </div>

          <div
            data-story-card="echarts"
            onContextMenu={(e) => {
              e.preventDefault();
              openMenuFor(e.clientX, e.clientY, {
                kind: "echarts",
                title: "季度核心指标"
              });
            }}
            style={{
              padding: 16,
              borderRadius: 12,
              border: "1px solid var(--md-ui-border-default)",
              background: "var(--md-ui-bg-elevated)",
              cursor: "context-menu"
            }}
          >
            <strong style={{ display: "block", marginBottom: 8, fontSize: 13 }}>
              ECharts 图表（右键测试 4 项菜单）
            </strong>
            {renderStudioStoryPreview({
              kind: "echarts",
              code: sampleEchartsCode,
              frontMatter: parseFrontMatterYaml(""),
              mermaidLayout: "dagre",
              echartsTheme: "editorial",
              mathMode: "block"
            })}
          </div>

          <figure
            data-story-card="image"
            onContextMenu={(e) => {
              e.preventDefault();
              openMenuFor(e.clientX, e.clientY, {
                kind: "image",
                title: "architecture-flow.png",
                alt: "同构架构图"
              });
            }}
            style={{
              margin: 0,
              padding: 16,
              borderRadius: 12,
              border: "1px solid var(--md-ui-border-default)",
              background: "var(--md-ui-bg-elevated)",
              cursor: "context-menu"
            }}
          >
            <strong style={{ display: "block", marginBottom: 8, fontSize: 13 }}>
              普通 Markdown 图片（仅复制 + 另存为）
            </strong>
            <svg viewBox="0 0 320 120" width="100%" height="120" aria-hidden="true">
              <rect x="8" y="16" width="304" height="88" rx="10" fill="var(--md-ui-accent-primary-soft)" stroke="var(--md-ui-accent-primary)" />
              <text x="160" y="65" textAnchor="middle" fill="currentColor" fontSize="13">
                PNG / WebP 静态资源示意图
              </text>
            </svg>
          </figure>
        </div>

        <PreviewMediaContextMenu
          open={menu !== null}
          x={menu?.x ?? 0}
          y={menu?.y ?? 0}
          target={menu?.target ?? null}
          onClose={() => setMenu(null)}
          onCopyPng={(target) => setLastAction(`已复制 PNG：${target.title ?? target.kind}`)}
          onCopySvg={(target) => setLastAction(`已复制 SVG：${target.title ?? target.kind}`)}
          onSaveAs={(target) => setExportTarget(target)}
          onEditInStudio={(target) =>
            setLastAction(`准备打开 ${target.kind} 工作室编辑：${target.title ?? ""}`)
          }
        />

        <AssetExportDialog
          open={exportTarget !== null}
          mediaKind={exportTarget?.kind ?? "echarts"}
          mediaTitle={exportTarget?.title}
          initialFileName={exportTarget?.title || "morphdoc-asset"}
          renderThumbnail={
            exportTarget?.kind === "echarts"
              ? () =>
                  renderStudioStoryPreview(
                    {
                      kind: "echarts",
                      code: sampleEchartsCode,
                      frontMatter: parseFrontMatterYaml(""),
                      mermaidLayout: "dagre",
                      echartsTheme: "editorial",
                      mathMode: "block"
                    },
                    { compact: true }
                  )
              : undefined
          }
          onCopyPng={(opts: AssetExportOptions) =>
            setLastAction(`已直接复制 PNG（${opts.scale}x）`)
          }
          onExport={(opts: AssetExportOptions) => {
            setLastAction(
              `导出成功：${opts.fileName}.${opts.format}（预设=${opts.preset}，背景=${opts.background}，缩放=${opts.scale}x）`
            );
            setExportTarget(null);
          }}
          onClose={() => setExportTarget(null)}
        />
      </div>
    );
  }
};
