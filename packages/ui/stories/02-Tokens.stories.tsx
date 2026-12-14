import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  IconDroplet,
  IconEditPen,
  IconFolderOpen,
  IconMoon,
  IconSliders,
  IconSun,
  LiquidRail,
  colorTokenGroups,
  fontTokenList,
  radiusTokenList,
  typeScaleTokens,
  type LiquidRailItem,
  type UiEffectsMode,
  type UiTheme
} from "../src";

const meta: Meta = {
  title: "02 设计令牌/配色、字体与尺度"
};

export default meta;

export const PaletteAndTypography: StoryObj = {
  name: "宣纸浅色 × 端砚深色完整令牌",
  render: () => (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "28px",
        maxWidth: "1080px",
        margin: "0 auto"
      }}
    >
      <header>
        <span className="md-ui-kicker">Design Tokens · --md-ui-*</span>
        <h2
          style={{
            margin: "2px 0 6px",
            fontFamily: "var(--md-ui-font-display)",
            fontSize: "22px"
          }}
        >
          配色与字体令牌规范
        </h2>
        <p style={{ margin: 0, color: "var(--md-ui-fg-secondary)", fontSize: "13px" }}>
          全部视觉变量均以 <code>--md-ui-*</code> 命名空间隔离在产品外壳上，确保预览纸张与文档主题渲染零串色。
        </p>
      </header>

      {/* 色板分组 */}
      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        {colorTokenGroups.map((group) => (
          <section
            key={group.id}
            style={{
              padding: "18px 20px",
              border: "1px solid var(--md-ui-border-subtle)",
              borderRadius: "var(--md-ui-radius-xl)",
              background: "var(--md-ui-bg-surface)"
            }}
          >
            <h3 style={{ margin: "0 0 4px", fontSize: "15px" }}>{group.title}</h3>
            <p
              style={{
                margin: "0 0 14px",
                color: "var(--md-ui-fg-secondary)",
                fontSize: "12px"
              }}
            >
              {group.description}
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                gap: "12px"
              }}
            >
              {group.tokens.map((token) => (
                <div
                  key={token.name}
                  style={{
                    padding: "12px",
                    border: "1px solid var(--md-ui-border-subtle)",
                    borderRadius: "var(--md-ui-radius-lg)",
                    background: "var(--md-ui-bg-elevated)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px"
                  }}
                >
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <span
                      title="浅色令牌"
                      style={{
                        width: "32px",
                        height: "32px",
                        borderRadius: "8px",
                        background: token.lightValue,
                        border: "1px solid rgba(30,29,27,0.14)",
                        flex: "none"
                      }}
                    />
                    <span
                      title="深色令牌"
                      style={{
                        width: "32px",
                        height: "32px",
                        borderRadius: "8px",
                        background: token.darkValue,
                        border: "1px solid rgba(255,255,255,0.14)",
                        flex: "none"
                      }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: "13px", fontWeight: 700 }}>
                        {token.label}
                      </div>
                      <code
                        style={{
                          fontSize: "11px",
                          color: "var(--md-ui-fg-muted)",
                          fontFamily: "var(--md-ui-font-mono)"
                        }}
                      >
                        {token.cssVar}
                      </code>
                    </div>
                  </div>
                  <div
                    className="md-ui-tabular"
                    style={{
                      fontSize: "11px",
                      color: "var(--md-ui-fg-secondary)",
                      display: "flex",
                      justifyContent: "space-between"
                    }}
                  >
                    <span>浅 {token.lightValue}</span>
                    <span>深 {token.darkValue}</span>
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--md-ui-fg-muted)" }}>
                    {token.usage}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* 字体栈 */}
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
        <h3 style={{ margin: 0, fontSize: "15px" }}>三套字体栈令牌（Typography）</h3>
        {fontTokenList.map((font) => (
          <div
            key={font.name}
            style={{
              padding: "14px 16px",
              borderRadius: "var(--md-ui-radius-lg)",
              border: "1px solid var(--md-ui-border-subtle)",
              background: "var(--md-ui-bg-elevated)"
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "12px",
                flexWrap: "wrap",
                marginBottom: "6px"
              }}
            >
              <strong style={{ fontSize: "13px" }}>{font.label}</strong>
              <code
                style={{
                  fontSize: "11px",
                  fontFamily: "var(--md-ui-font-mono)",
                  color: "var(--md-ui-accent-primary)"
                }}
              >
                {font.cssVar}
              </code>
            </div>
            <div
              style={{
                fontFamily: font.stack,
                fontSize: "18px",
                marginBottom: "6px"
              }}
            >
              {font.sample}
            </div>
            <div style={{ fontSize: "12px", color: "var(--md-ui-fg-muted)" }}>
              {font.usage} · 字体回退链：{font.stack}
            </div>
          </div>
        ))}
      </section>

      {/* 字阶与圆角 */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "16px"
        }}
      >
        <section
          style={{
            padding: "18px 20px",
            border: "1px solid var(--md-ui-border-subtle)",
            borderRadius: "var(--md-ui-radius-xl)",
            background: "var(--md-ui-bg-surface)"
          }}
        >
          <h3 style={{ margin: "0 0 12px", fontSize: "15px" }}>字号阶梯</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {typeScaleTokens.map((item) => (
              <div
                key={item.name}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  gap: "10px",
                  borderBottom: "1px dashed var(--md-ui-border-subtle)",
                  paddingBottom: "6px"
                }}
              >
                <span style={{ fontSize: item.value }}>一稿多式 · {item.value}</span>
                <span style={{ fontSize: "11px", color: "var(--md-ui-fg-muted)" }}>
                  {item.usage}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section
          style={{
            padding: "18px 20px",
            border: "1px solid var(--md-ui-border-subtle)",
            borderRadius: "var(--md-ui-radius-xl)",
            background: "var(--md-ui-bg-surface)"
          }}
        >
          <h3 style={{ margin: "0 0 12px", fontSize: "15px" }}>圆角系统</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {radiusTokenList.map((item) => (
              <div
                key={item.name}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px"
                }}
              >
                <span
                  style={{
                    width: "40px",
                    height: "28px",
                    borderRadius: item.value,
                    border: "1.5px solid var(--md-ui-accent-primary)",
                    background: "var(--md-ui-accent-primary-soft)",
                    flex: "none"
                  }}
                />
                <div>
                  <div style={{ fontSize: "12px", fontWeight: 600 }}>
                    {item.name}（{item.value}）
                  </div>
                  <div style={{ fontSize: "11px", color: "var(--md-ui-fg-muted)" }}>
                    {item.usage}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
};

function LiquidRailFinalCard({
  title,
  badge,
  subtitle,
  theme,
  effects
}: {
  title: string;
  badge: string;
  subtitle: string;
  theme: UiTheme;
  effects: UiEffectsMode;
}) {
  const [editorActive, setEditorActive] = useState(true);

  const demoItems: LiquidRailItem[] = [
    {
      id: "files",
      label: "文件与示例",
      icon: <IconFolderOpen size={16} />,
      ariaLabel: "文件与示例"
    },
    {
      id: "editor",
      label: editorActive ? "收起源码" : "编辑源码",
      icon: <IconEditPen size={16} />,
      ariaLabel: "编辑源码",
      active: editorActive,
      onClick: () => setEditorActive((prev) => !prev)
    },
    {
      id: "theme",
      label: theme === "light" ? "端砚深色" : "宣纸浅色",
      icon: theme === "light" ? <IconMoon size={16} /> : <IconSun size={16} />,
      ariaLabel: "切换明暗"
    },
    {
      id: "effects",
      label: effects === "liquid" ? "水滴特效" : "省电关闭",
      icon: <IconDroplet size={16} />,
      ariaLabel: "水滴特效",
      active: effects === "liquid"
    },
    {
      id: "settings",
      label: "排版设置",
      icon: <IconSliders size={16} />,
      ariaLabel: "排版设置"
    }
  ];

  return (
    <div
      className="md-ui-root"
      data-md-theme={theme}
      data-md-effects={effects}
      style={{
        borderRadius: "16px",
        border: "1px solid var(--md-ui-border-default)",
        backgroundColor: "var(--md-ui-bg-canvas)",
        backgroundImage: "var(--md-ui-canvas-ink-wash)",
        color: "var(--md-ui-fg-primary)",
        padding: "16px",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        boxShadow: "var(--md-ui-shadow-popover)"
      }}
    >
      <div>
        <span className="md-ui-badge md-ui-badge--accent">{badge}</span>
        <h4
          style={{
            margin: "6px 0 2px",
            fontSize: "15px",
            fontFamily: "var(--md-ui-font-display)"
          }}
        >
          {title}
        </h4>
        <p
          style={{
            margin: 0,
            fontSize: "12px",
            color: "var(--md-ui-fg-secondary)",
            lineHeight: 1.45
          }}
        >
          {subtitle}
        </p>
      </div>

      {/* 交互体验区：悬停左侧写意垂露水柱，体验渗墨边、多珠水波与卷轴展字 */}
      <div
        style={{
          position: "relative",
          minHeight: "296px",
          borderRadius: "12px",
          border: "1px solid var(--md-ui-border-subtle)",
          backgroundColor: "var(--md-ui-bg-canvas)",
          backgroundImage: "var(--md-ui-canvas-ink-wash)",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          padding: "16px 14px 16px 76px"
        }}
      >
        <LiquidRail items={demoItems} uiEffects={effects} />

        <div
          style={{
            width: "168px",
            height: "248px",
            borderRadius: "4px",
            background: "#ffffff",
            color: "#222528",
            padding: "16px 14px",
            boxShadow: "var(--md-ui-shadow-paper)",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            opacity: theme === "light" ? 0.98 : 0.92
          }}
        >
          <span
            style={{
              fontSize: "11px",
              fontWeight: 700,
              color: "#21343b"
            }}
          >
            墨呈 · 徽墨黛青
          </span>
          <div
            style={{
              height: "6px",
              width: "82%",
              borderRadius: "3px",
              background: "#e7e4dc"
            }}
          />
          <div
            style={{
              height: "5px",
              width: "96%",
              borderRadius: "3px",
              background: "#efede6"
            }}
          />
          <div
            style={{
              height: "5px",
              width: "70%",
              borderRadius: "3px",
              background: "#efede6"
            }}
          />
          <div
            style={{
              marginTop: "auto",
              fontSize: "10px",
              color: "#7a7d7b"
            }}
          >
            ← 悬停左侧写意水柱
          </div>
        </div>
      </div>
    </div>
  );
}

export const LiquidInkRailShowcase: StoryObj = {
  name: "写意湿墨水柱明暗定稿展板",
  render: () => (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "20px",
        maxWidth: "1200px",
        margin: "0 auto"
      }}
    >
      <header>
        <span className="md-ui-kicker">Final Baseline · 徽墨黛青 × 写意湿墨水柱</span>
        <h2
          style={{
            margin: "2px 0 6px",
            fontFamily: "var(--md-ui-font-display)",
            fontSize: "22px"
          }}
        >
          左侧工具栏定稿：白纸湿墨迹 & 黑砚凝月露
        </h2>
        <p style={{ margin: 0, color: "var(--md-ui-fg-secondary)", fontSize: "13px" }}>
          结合有机「垂露」轮廓与 SVG 宣纸渗墨羽化层：浅色案几上为半透深徽墨迹（月白文字），
          宿墨端砚上反转为月白青玉露珠柱（深墨文字），彻底告别暗色同色融合并兼顾省电降级态。
        </p>
      </header>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(330px, 1fr))",
          gap: "16px"
        }}
      >
        <LiquidRailFinalCard
          badge="宣纸浅色 · 定稿"
          title="白纸湿墨迹 · 写意垂露"
          subtitle="76% 温润深徽墨 + 宣纸微渗墨晕边 + 宣纸月白高对比文字"
          theme="light"
          effects="liquid"
        />
        <LiquidRailFinalCard
          badge="宿墨端砚 · 定稿"
          title="黑砚凝月露 · 青玉露柱"
          subtitle="温润月白青玉半透柱 + 月白青烟渗边 + 深徽墨高对比文字"
          theme="dark"
          effects="liquid"
        />
        <LiquidRailFinalCard
          badge="极简省电降级"
          title="低端 GPU 自动静默兜底"
          subtitle="关闭渗墨滤镜与逐帧流体物理，退回利落高对比圆角柱身"
          theme="light"
          effects="reduced"
        />
      </div>
    </div>
  )
};
