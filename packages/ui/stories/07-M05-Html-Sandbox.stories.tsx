import { useEffect, useMemo, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import MarkdownIt from "markdown-it";
import {
  markdownItHtml,
  renderMarkdownWithHtml,
  stripHtmlToPlainText,
  type HtmlColorScheme,
  type HtmlDetailsMode,
  type HtmlFencedMode,
  type HtmlRawMode
} from "@tidaltolabs/markdown-html";
import { extractHtmlImageSources } from "@tidaltolabs/markdown-html/assets";
import { Badge, Button, Select } from "../src";
import {
  HTML_SANDBOX_PRESETS,
  HTML_SANDBOX_THEMES,
  README_IMAGE_SOURCE_MAP,
  buildSandboxIframeHtml,
  type HtmlSandboxPresetId,
  type HtmlSandboxThemeId
} from "./m05-html-samples";

const meta: Meta = {
  title: "07 M05 孵化沙箱/安全 HTML 与混合嵌套评审",
  parameters: {
    layout: "fullscreen"
  }
};

export default meta;

interface SandboxHeadingRow {
  level: number;
  rawHtml: string;
  plainText: string;
}

interface MarkdownHtmlSandboxPanelProps {
  initialPreset?: HtmlSandboxPresetId;
  initialTheme?: HtmlSandboxThemeId;
  initialRawHtml?: HtmlRawMode;
  initialFencedHtml?: HtmlFencedMode;
  initialColorScheme?: HtmlColorScheme;
  initialDetailsMode?: HtmlDetailsMode;
  initialShowSource?: boolean;
  initialTab?: "diagnostics" | "outline" | "assets";
}

function extractHeadingComparison(html: string): SandboxHeadingRow[] {
  if (typeof DOMParser === "undefined" || !html) {
    return [];
  }
  const doc = new DOMParser().parseFromString(`<div id="r">${html}</div>`, "text/html");
  const rows: SandboxHeadingRow[] = [];
  for (const el of Array.from(doc.querySelectorAll("#r h1, #r h2, #r h3, #r h4, #r h5, #r h6"))) {
    const level = Number.parseInt(el.tagName.slice(1), 10);
    rows.push({
      level,
      rawHtml: el.innerHTML.trim(),
      plainText: stripHtmlToPlainText(el.innerHTML)
    });
  }
  return rows;
}

function MarkdownHtmlSandboxPanel({
  initialPreset = "readme",
  initialTheme = "typora-github",
  initialRawHtml = "safe",
  initialFencedHtml = "explicit",
  initialColorScheme = "light",
  initialDetailsMode = "native",
  initialShowSource = false,
  initialTab = "diagnostics"
}: MarkdownHtmlSandboxPanelProps) {
  const [presetId, setPresetId] = useState<HtmlSandboxPresetId>(initialPreset);
  const [source, setSource] = useState<string>(
    () => HTML_SANDBOX_PRESETS.find((item) => item.id === initialPreset)?.markdown ?? ""
  );
  const [themeId, setThemeId] = useState<HtmlSandboxThemeId>(initialTheme);
  const [rawHtml, setRawHtml] = useState<HtmlRawMode>(initialRawHtml);
  const [fencedHtml, setFencedHtml] = useState<HtmlFencedMode>(initialFencedHtml);
  const [colorScheme, setColorScheme] = useState<HtmlColorScheme>(initialColorScheme);
  const [detailsMode, setDetailsMode] = useState<HtmlDetailsMode>(initialDetailsMode);
  const [showSource, setShowSource] = useState<boolean>(initialShowSource);
  const [activeTab, setActiveTab] = useState<"diagnostics" | "outline" | "assets">(initialTab);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [isWideStage, setIsWideStage] = useState<boolean>(true);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === "undefined") {
      return;
    }
    const update = () => {
      setIsWideStage(el.getBoundingClientRect().width >= 960);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const activePreset = HTML_SANDBOX_PRESETS.find((item) => item.id === presetId) ?? HTML_SANDBOX_PRESETS[0]!;
  const activeTheme = HTML_SANDBOX_THEMES.find((item) => item.id === themeId) ?? HTML_SANDBOX_THEMES[0]!;

  const rendered = useMemo(() => {
    const policy = {
      rawHtml,
      fencedHtml,
      colorScheme,
      detailsMode,
      allowScopedStyle: true,
      allowMarkdownInHtml: true
    };
    const md = new MarkdownIt({ html: rawHtml === "safe", linkify: true }).use(markdownItHtml, {
      policy,
      imageSourceMap: README_IMAGE_SOURCE_MAP
    });
    const output = renderMarkdownWithHtml(source, md, {
      policy,
      imageSourceMap: README_IMAGE_SOURCE_MAP
    });
    const imageSources = extractHtmlImageSources(source, { colorScheme });
    const headings = extractHeadingComparison(output.html);
    const iframeHtml = buildSandboxIframeHtml({
      bodyHtml: output.html,
      themeCss: activeTheme.css,
      colorScheme
    });
    return {
      ...output,
      imageSources,
      headings,
      iframeHtml
    };
  }, [source, rawHtml, fencedHtml, colorScheme, detailsMode, activeTheme.css]);

  const warningCount = rendered.diagnostics.filter((d) => d.severity === "warning").length;
  const infoCount = rendered.diagnostics.filter((d) => d.severity === "info").length;

  const selectPreset = (nextId: HtmlSandboxPresetId) => {
    setPresetId(nextId);
    const matched = HTML_SANDBOX_PRESETS.find((item) => item.id === nextId);
    if (matched) {
      setSource(matched.markdown);
    }
  };

  return (
    <div
      ref={rootRef}
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        background: "var(--md-ui-bg-canvas)",
        color: "var(--md-ui-fg-primary)"
      }}
    >
      {/* 顶栏控制条（严格位于 .md-ui-root 内） */}
      <header
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 6,
          padding: "10px 16px",
          borderBottom: "1px solid var(--md-ui-border-default)",
          background: "var(--md-ui-bg-surface)"
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
            <strong style={{ fontSize: 14, marginRight: 6 }}>M05 安全 HTML 评审沙箱</strong>
            {HTML_SANDBOX_PRESETS.map((preset) => (
              <Button
                key={preset.id}
                size="sm"
                variant={preset.id === presetId ? "primary" : "ghost"}
                onClick={() => selectPreset(preset.id)}
              >
                {preset.label}
              </Button>
            ))}
          </div>
          <Button
            size="sm"
            variant={showSource ? "secondary" : "ghost"}
            onClick={() => setShowSource((v) => !v)}
          >
            {showSource ? "收起源码" : "展开源码"}
          </Button>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 10,
            fontSize: 12
          }}
        >
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ color: "var(--md-ui-fg-secondary)" }}>文档主题</span>
            <Select
              ariaLabel="选择文档主题"
              value={themeId}
              options={HTML_SANDBOX_THEMES.map((t) => ({ value: t.id, label: t.label }))}
              onChange={(value) => setThemeId(value as HtmlSandboxThemeId)}
            />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ color: "var(--md-ui-fg-secondary)" }}>原生 HTML</span>
            <Select
              ariaLabel="选择原生 HTML 策略"
              value={rawHtml}
              options={[
                { value: "safe", label: "safe（受控白名单）" },
                { value: "off", label: "off（严格转义）" }
              ]}
              onChange={(value) => setRawHtml(value as HtmlRawMode)}
            />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ color: "var(--md-ui-fg-secondary)" }}>围栏 HTML</span>
            <Select
              ariaLabel="选择围栏 HTML 策略"
              value={fencedHtml}
              options={[
                { value: "explicit", label: "explicit（显式围栏）" },
                { value: "code", label: "code（全部高亮）" },
                { value: "render-all", label: "render-all（含普通 html）" }
              ]}
              onChange={(value) => setFencedHtml(value as HtmlFencedMode)}
            />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ color: "var(--md-ui-fg-secondary)" }}>文档色彩</span>
            <Select
              ariaLabel="选择文档色彩模式"
              value={colorScheme}
              options={[
                { value: "light", label: "light（浅色/打印）" },
                { value: "dark", label: "dark（深色预览）" }
              ]}
              onChange={(value) => setColorScheme(value as HtmlColorScheme)}
            />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ color: "var(--md-ui-fg-secondary)" }}>details 折叠</span>
            <Select
              ariaLabel="选择 details 折叠模式"
              value={detailsMode}
              options={[
                { value: "native", label: "native（可折叠）" },
                { value: "expand-all", label: "expand-all（打印展开）" }
              ]}
              onChange={(value) => setDetailsMode(value as HtmlDetailsMode)}
            />
          </label>
        </div>

        <p style={{ margin: 0, fontSize: 12, color: "var(--md-ui-fg-secondary)" }}>
          {activePreset.description}
        </p>
      </header>

      {/* 主舞台：可选源码编辑器 + 居中物理纸张宽度的隔离 iframe（窄画布自动上下堆叠防溢出） */}
      <main
        style={{
          flex: 1,
          display: "grid",
          gridTemplateColumns:
            showSource && isWideStage
              ? "minmax(260px, 0.9fr) minmax(0, 1.35fr)"
              : "minmax(0, 1fr)",
          gap: 14,
          padding: 16,
          alignItems: "start",
          justifyContent: "center"
        }}
      >
        {showSource ? (
          <section
            style={{
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              border: "1px solid var(--md-ui-border-default)",
              borderRadius: 10,
              overflow: "hidden",
              background: "var(--md-ui-bg-surface)"
            }}
          >
            <div
              style={{
                padding: "8px 12px",
                fontSize: 12,
                fontWeight: 600,
                borderBottom: "1px solid var(--md-ui-border-default)"
              }}
            >
              Markdown 源码（实时重绘）
            </div>
            <textarea
              aria-label="Markdown 源码编辑器"
              value={source}
              spellCheck={false}
              onChange={(event) => setSource(event.target.value)}
              style={{
                width: "100%",
                boxSizing: "border-box",
                minHeight: isWideStage ? 560 : 280,
                padding: 14,
                border: "none",
                resize: "vertical",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                fontSize: 12.5,
                lineHeight: 1.55,
                background: "transparent",
                color: "var(--md-ui-fg-primary)",
                outline: "none"
              }}
            />
          </section>
        ) : null}

        <section
          style={{
            minWidth: 0,
            width: "100%",
            maxWidth: 794,
            margin: "0 auto",
            borderRadius: 10,
            overflow: "hidden",
            border: "1px solid var(--md-ui-border-default)",
            boxShadow: "0 12px 32px rgba(15, 23, 42, 0.08)",
            background: colorScheme === "dark" ? "#16191e" : "#ffffff"
          }}
        >
          <iframe
            title="安全 HTML 隔离预览画卷"
            srcDoc={rendered.iframeHtml}
            sandbox="allow-same-origin"
            style={{
              display: "block",
              width: "100%",
              height: "clamp(540px, calc(100vh - 280px), 780px)",
              border: "none",
              background: colorScheme === "dark" ? "#16191e" : "#ffffff"
            }}
          />
        </section>
      </main>

      {/* 底部观察栏：诊断 / 纯文本大纲 / 有效图片资产清单 */}
      <footer
        style={{
          borderTop: "1px solid var(--md-ui-border-default)",
          background: "var(--md-ui-bg-surface)",
          padding: "12px 20px 18px"
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <Button
            size="sm"
            variant={activeTab === "diagnostics" ? "primary" : "ghost"}
            onClick={() => setActiveTab("diagnostics")}
          >
            安全与合并诊断（{rendered.diagnostics.length}）
          </Button>
          <Button
            size="sm"
            variant={activeTab === "outline" ? "primary" : "ghost"}
            onClick={() => setActiveTab("outline")}
          >
            纯文本大纲（{rendered.headings.length}）
          </Button>
          <Button
            size="sm"
            variant={activeTab === "assets" ? "primary" : "ghost"}
            onClick={() => setActiveTab("assets")}
          >
            有效图片资源（{rendered.imageSources.length}）
          </Button>
          <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
            <Badge tone={warningCount > 0 ? "warning" : "success"}>警告 {warningCount}</Badge>
            <Badge tone="neutral">提示 {infoCount}</Badge>
          </div>
        </div>

        <div
          style={{
            maxHeight: 220,
            overflow: "auto",
            border: "1px solid var(--md-ui-border-default)",
            borderRadius: 8,
            padding: "10px 14px 20px",
            fontSize: 12,
            lineHeight: 1.55
          }}
        >
          {activeTab === "diagnostics" ? (
            rendered.diagnostics.length === 0 ? (
              <p style={{ margin: 0, color: "var(--md-ui-fg-secondary)" }}>当前文档零安全拦截与合并诊断。</p>
            ) : (
              <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
                {rendered.diagnostics.map((diag, idx) => (
                  <li key={`${diag.code}-${idx}`}>
                    <code>{diag.code}</code> ·{" "}
                    <strong style={{ color: diag.severity === "warning" ? "#b45309" : "inherit" }}>
                      {diag.severity}
                    </strong>{" "}
                    — {diag.message}
                    {diag.scopeId ? ` [scope=${diag.scopeId}]` : ""}
                    {diag.property ? ` [prop=${diag.property}]` : ""}
                    {diag.tag ? ` [tag=${diag.tag}]` : ""}
                  </li>
                ))}
              </ul>
            )
          ) : null}

          {activeTab === "outline" ? (
            rendered.headings.length === 0 ? (
              <p style={{ margin: 0, color: "var(--md-ui-fg-secondary)" }}>未检测到标题。</p>
            ) : (
              <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 4 }}>
                {rendered.headings.map((row, idx) => (
                  <li key={`${row.plainText}-${idx}`} style={{ paddingLeft: (row.level - 1) * 14 }}>
                    <span style={{ opacity: 0.6, marginRight: 6 }}>H{row.level}</span>
                    <strong>{row.plainText}</strong>
                    {row.rawHtml !== row.plainText ? (
                      <code style={{ marginLeft: 8, opacity: 0.7 }}>{row.rawHtml}</code>
                    ) : null}
                  </li>
                ))}
              </ul>
            )
          ) : null}

          {activeTab === "assets" ? (
            rendered.imageSources.length === 0 ? (
              <p style={{ margin: 0, color: "var(--md-ui-fg-secondary)" }}>当前模式无待抓取的 HTML 图片资源。</p>
            ) : (
              <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 3 }}>
                {rendered.imageSources.map((src) => (
                  <li key={src}>
                    <code>{src}</code>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </div>
      </footer>
    </div>
  );
}

/** 交互式总控沙箱（默认加载真实 MorphDoc README.md） */
export const InteractiveSandbox: StoryObj = {
  render: () => <MarkdownHtmlSandboxPanel initialPreset="readme" initialShowSource={true} />
};

/** 聚焦真实 MorphDoc README.md 在 typora-github 下的完整排版 */
export const RealMorphDocReadme: StoryObj = {
  render: () => (
    <MarkdownHtmlSandboxPanel
      initialPreset="readme"
      initialTheme="typora-github"
      initialColorScheme="light"
      initialDetailsMode="expand-all"
      initialTab="assets"
    />
  )
};

/** 8 类混合嵌套与 6 层冲突合并（在 formal-report 主题下核验抗主题覆盖） */
export const MixedNestingAndCssConflicts: StoryObj = {
  render: () => (
    <MarkdownHtmlSandboxPanel
      initialPreset="css-conflicts"
      initialTheme="formal-report"
      initialTab="diagnostics"
    />
  )
};

/** 显式 Scoped HTML 卡片与红队安全拦截（slate 主题） */
export const ScopedHtmlCardsAndRedTeam: StoryObj = {
  render: () => (
    <MarkdownHtmlSandboxPanel
      initialPreset="scoped-cards"
      initialTheme="slate"
      initialTab="diagnostics"
    />
  )
};
