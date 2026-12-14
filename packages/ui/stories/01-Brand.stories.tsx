import type { Meta, StoryObj } from "@storybook/react-vite";
import webAppleTouch from "../../../brand/logo/web/apple-touch-icon.png";
import webFaviconDark from "../../../brand/logo/web/favicon-dark.png";
import webFaviconLight from "../../../brand/logo/web/favicon-light.png";
import pngDark32 from "../../../brand/logo/png/dark/logo-32.png";
import pngDark64 from "../../../brand/logo/png/dark/logo-64.png";
import pngLight32 from "../../../brand/logo/png/light/logo-32.png";
import pngLight64 from "../../../brand/logo/png/light/logo-64.png";
import tileDarkFull from "../../../brand/logo/tile/icon-ink-dark-1024.png";
import tileLightFull from "../../../brand/logo/tile/icon-xuan-light-1024.png";
import {
  AppTitlebar,
  HostPlatformProvider,
  LogoMark,
  Wordmark,
  logoVariantCatalog,
  type LogoVariant
} from "../src";

const meta: Meta = {
  title: "01 品牌与标识/品牌资产与多端图标"
};

export default meta;

const inspectionSizes = [16, 20, 24, 32, 48, 96, 160];

function VariantShowcaseCard({ variant }: { variant: LogoVariant }) {
  const info = logoVariantCatalog.find((item) => item.id === variant)!;

  return (
    <section
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "18px",
        padding: "22px",
        border: "1px solid var(--md-ui-border-subtle)",
        borderRadius: "var(--md-ui-radius-xl)",
        background: "var(--md-ui-bg-surface)"
      }}
    >
      <div>
        <h3
          style={{
            margin: "0 0 4px",
            fontFamily: "var(--md-ui-font-display)",
            fontSize: "19px"
          }}
        >
          {info.name}
        </h3>
        <div
          style={{
            fontSize: "12px",
            fontWeight: 600,
            color: "var(--md-ui-accent-primary)",
            marginBottom: "6px"
          }}
        >
          {info.subtitle}
        </div>
        <p
          style={{
            margin: 0,
            fontSize: "13px",
            color: "var(--md-ui-fg-secondary)",
            lineHeight: 1.65
          }}
        >
          {info.rationale}
        </p>
      </div>

      {/* 浅色宣纸与深色端砚实装对照 */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))",
          gap: "12px"
        }}
      >
        <div
          data-md-theme="light"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "10px",
            padding: "20px",
            borderRadius: "12px",
            background: "#FAF8F3",
            border: "1px solid rgba(30,29,27,0.1)",
            color: "#1E1D1B"
          }}
        >
          <LogoMark variant={variant} surface="light" size={112} />
          <span style={{ fontSize: "11px", color: "#5B564E" }}>
            浅色背景 · 徽墨黛青
          </span>
        </div>

        <div
          data-md-theme="dark"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "10px",
            padding: "20px",
            borderRadius: "12px",
            background: "#16181B",
            border: "1px solid rgba(255,255,255,0.08)",
            color: "#ECEAE3"
          }}
        >
          <LogoMark variant={variant} surface="dark" size={112} />
          <span style={{ fontSize: "11px", color: "#A39F95" }}>
            深色背景 · 月白玉青反色
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "10px",
            padding: "20px",
            borderRadius: "12px",
            background: "var(--md-ui-bg-elevated)",
            border: "1px solid var(--md-ui-border-subtle)"
          }}
        >
          <LogoMark variant={variant} size={96} tone="mono" />
          <span style={{ fontSize: "11px", color: "var(--md-ui-fg-secondary)" }}>
            单色水印态
          </span>
        </div>
      </div>

      {/* 全尺寸梯队 */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          gap: "18px",
          padding: "16px 18px",
          borderRadius: "var(--md-ui-radius-lg)",
          background: "var(--md-ui-bg-elevated)",
          border: "1px solid var(--md-ui-border-subtle)"
        }}
      >
        {inspectionSizes.map((size) => (
          <div
            key={size}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <LogoMark variant={variant} size={size} />
            <span
              className="md-ui-tabular"
              style={{ fontSize: "11px", color: "var(--md-ui-fg-muted)" }}
            >
              {size}px
            </span>
          </div>
        ))}
      </div>

      {/* Wordmark + 46px 融合标题栏实景 */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "20px",
          padding: "14px 18px",
          borderRadius: "var(--md-ui-radius-lg)",
          border: "1px solid var(--md-ui-border-subtle)",
          background: "var(--md-ui-bg-elevated)"
        }}
      >
        <Wordmark variant={variant} layout="showcase" badge="brand/ 单一来源" />
        <Wordmark variant={variant} layout="compact" badge="22px 顶栏" />
      </div>

      <div
        className="md-ui-root"
        data-md-theme="light"
        style={{
          border: "1px solid var(--md-ui-border-default)",
          borderRadius: "10px",
          overflow: "hidden"
        }}
      >
        <HostPlatformProvider platform="macos">
          <AppTitlebar
            documentName="东方墨韵同构设计方案.md"
            unsaved
            statusText="42px 融合标题栏实景"
            editorOpen={false}
            onToggleEditor={() => {}}
            onPrint={() => {}}
            compactInlineControls
            uiTheme="light"
            onToggleUiTheme={() => {}}
            logoVariant={variant}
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
                description: "导出 PDF",
                onSelect: () => {}
              }
            ]}
          />
        </HostPlatformProvider>
      </div>
    </section>
  );
}

export const BrandAssetLibrary: StoryObj = {
  name: "全套 brand/ 可复用素材库总览",
  render: () => (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "24px",
        maxWidth: "1100px",
        margin: "0 auto"
      }}
    >
      <header>
        <span className="md-ui-kicker">brand/ · 单一事实来源资产库</span>
        <h2
          style={{
            margin: "2px 0 6px",
            fontFamily: "var(--md-ui-font-display)",
            fontSize: "24px"
          }}
        >
          墨呈（MorphDoc）品牌素材库与全平台图标矩阵
        </h2>
        <p style={{ margin: 0, color: "var(--md-ui-fg-secondary)", fontSize: "13px" }}>
          全部设计令牌位于 <code>brand/tokens/tokens.json</code> 与 <code>tokens.css</code>；图标资产由 <code>scripts/build-brand-assets.py</code> 一键从原始母版生成，覆盖 Web、Windows 多尺寸 ICO 与 macOS 原生 ICNS。
        </p>
      </header>

      {logoVariantCatalog.map((item) => (
        <VariantShowcaseCard key={item.id} variant={item.id} />
      ))}

      {/* 平台交付文件实景预览 */}
      <section
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "16px",
          padding: "22px",
          border: "1px solid var(--md-ui-border-subtle)",
          borderRadius: "var(--md-ui-radius-xl)",
          background: "var(--md-ui-bg-surface)"
        }}
      >
        <div>
          <h3 style={{ margin: "0 0 4px", fontSize: "16px" }}>
            Web / Windows / macOS 交付图标实景检视
          </h3>
          <p style={{ margin: 0, fontSize: "12px", color: "var(--md-ui-fg-secondary)" }}>
            宣纸微黄白底（#FAF5E8 → #F1E8D5）与端砚深底反色（#20242A → #14161A）真实输出文件校验。
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "14px"
          }}
        >
          <div
            style={{
              padding: "16px",
              borderRadius: "var(--md-ui-radius-lg)",
              border: "1px solid var(--md-ui-border-subtle)",
              background: "var(--md-ui-bg-elevated)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "10px"
            }}
          >
            <img
              src={tileLightFull}
              alt="宣纸微黄白底铺满母图"
              style={{ width: "96px", height: "96px", borderRadius: "16px" }}
            />
            <strong style={{ fontSize: "12px" }}>PWA / Apple Touch 宣纸方图</strong>
            <code style={{ fontSize: "11px", color: "var(--md-ui-fg-muted)" }}>
              brand/logo/tile/icon-xuan-light-1024.png
            </code>
          </div>

          <div
            style={{
              padding: "16px",
              borderRadius: "var(--md-ui-radius-lg)",
              border: "1px solid var(--md-ui-border-subtle)",
              background: "var(--md-ui-bg-elevated)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "10px"
            }}
          >
            <img
              src={tileDarkFull}
              alt="端砚深底铺满母图"
              style={{ width: "96px", height: "96px", borderRadius: "16px" }}
            />
            <strong style={{ fontSize: "12px" }}>深色模式 PWA 方图</strong>
            <code style={{ fontSize: "11px", color: "var(--md-ui-fg-muted)" }}>
              brand/logo/tile/icon-ink-dark-1024.png
            </code>
          </div>

          <div
            style={{
              padding: "16px",
              borderRadius: "var(--md-ui-radius-lg)",
              border: "1px solid var(--md-ui-border-subtle)",
              background: "var(--md-ui-bg-elevated)",
              display: "flex",
              flexDirection: "column",
              gap: "10px"
            }}
          >
            <strong style={{ fontSize: "12px" }}>浏览器明暗标签页 Favicon</strong>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 10px",
                  borderRadius: "8px",
                  background: "#FFFFFF",
                  color: "#1E1D1B",
                  border: "1px solid rgba(0,0,0,0.1)",
                  fontSize: "12px"
                }}
              >
                <img src={webFaviconLight} alt="" width={16} height={16} />
                <span>墨呈</span>
              </div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 10px",
                  borderRadius: "8px",
                  background: "#1E2025",
                  color: "#ECEAE3",
                  border: "1px solid rgba(255,255,255,0.12)",
                  fontSize: "12px"
                }}
              >
                <img src={webFaviconDark} alt="" width={16} height={16} />
                <span>墨呈</span>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
              <img src={webAppleTouch} alt="" width={36} height={36} style={{ borderRadius: "8px" }} />
              <img src={pngLight32} alt="" width={32} height={32} />
              <img src={pngLight64} alt="" width={40} height={40} />
              <img src={pngDark32} alt="" width={32} height={32} />
              <img src={pngDark64} alt="" width={40} height={40} />
            </div>
          </div>
        </div>
      </section>
    </div>
  )
};
