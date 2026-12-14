import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Badge,
  Button,
  Dialog,
  IconButton,
  IconChevronDown,
  IconDownload,
  IconFolderOpen,
  IconMoon,
  IconSliders,
  Kbd,
  PopoverMenu,
  SegmentedControl,
  Select,
  Toast
} from "../src";

const meta: Meta = {
  title: "03 基础组件/原子控件矩阵"
};

export default meta;

export const AllPrimitives: StoryObj = {
  name: "按钮、菜单、分段、徽标与浮层",
  render: () => {
    const [segment, setSegment] = useState<"quick" | "precise" | "continuous">(
      "quick"
    );
    const [fullSeg, setFullSeg] = useState<"portrait" | "landscape">(
      "portrait"
    );
    const [selectedTheme, setSelectedTheme] = useState("slate");
    const [dialogOpen, setDialogOpen] = useState(false);

    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "24px",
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
            gap: "14px"
          }}
        >
          <h3 style={{ margin: 0, fontSize: "15px" }}>按钮与图标按钮</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
            <Button variant="primary" icon={<IconDownload size={14} />}>
              导出 PDF
            </Button>
            <Button variant="secondary" icon={<IconSliders size={14} />}>
              导出设置
            </Button>
            <Button variant="ghost" icon={<IconFolderOpen size={14} />}>
              打开 Markdown
            </Button>
            <Button variant="danger">丢弃改动</Button>
            <Button variant="primary" loading>
              正在导出
            </Button>
            <Button variant="secondary" disabled>
              禁用状态
            </Button>
            <IconButton label="深浅切换" icon={<IconMoon size={15} />} variant="secondary" />
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
            <Button variant="primary" size="sm">
              小尺寸主按钮
            </Button>
            <Button variant="secondary" size="sm">
              小尺寸次级
            </Button>
            <Button variant="ghost" size="sm" active>
              激活幽灵态
            </Button>
          </div>
        </section>

        {/* 明暗主按钮/危险按钮高对比度并排核验 */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
            gap: "14px"
          }}
        >
          <section
            className="md-ui-root"
            data-md-theme="light"
            style={{
              padding: "16px 18px",
              borderRadius: "var(--md-ui-radius-xl)",
              border: "1px solid var(--md-ui-border-subtle)",
              background: "var(--md-ui-bg-surface)",
              display: "flex",
              flexDirection: "column",
              gap: "12px"
            }}
          >
            <strong style={{ fontSize: "13px" }}>宣纸浅色 · 高对比度核验</strong>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              <Button variant="primary" size="sm" icon={<IconDownload size={14} />}>
                导出 ▾
              </Button>
              <Button variant="danger" size="sm">
                不保存并继续
              </Button>
              <Button variant="secondary" size="sm">
                导出设置
              </Button>
            </div>
          </section>

          <section
            className="md-ui-root"
            data-md-theme="dark"
            style={{
              padding: "16px 18px",
              borderRadius: "var(--md-ui-radius-xl)",
              border: "1px solid rgba(255,255,255,0.1)",
              background: "var(--md-ui-bg-surface)",
              display: "flex",
              flexDirection: "column",
              gap: "12px"
            }}
          >
            <strong style={{ fontSize: "13px" }}>端砚深色 · 沉稳高对比核验</strong>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              <Button variant="primary" size="sm" icon={<IconDownload size={14} />}>
                导出 ▾
              </Button>
              <Button variant="danger" size="sm">
                不保存并继续
              </Button>
              <Button variant="secondary" size="sm">
                导出设置
              </Button>
            </div>
          </section>
        </div>

        <section
          style={{
            padding: "18px 20px",
            border: "1px solid var(--md-ui-border-subtle)",
            borderRadius: "var(--md-ui-radius-xl)",
            background: "var(--md-ui-bg-surface)",
            display: "flex",
            flexWrap: "wrap",
            gap: "20px",
            alignItems: "center"
          }}
        >
          <div>
            <span className="md-ui-kicker">分段控制</span>
            <SegmentedControl
              ariaLabel="预览模式演示"
              value={segment}
              onChange={setSegment}
              options={[
                { value: "quick", label: "快速" },
                { value: "precise", label: "精确" },
                { value: "continuous", label: "连续" }
              ]}
            />
          </div>

          <div style={{ minWidth: "180px" }}>
            <span className="md-ui-kicker">50/50 等宽分段</span>
            <SegmentedControl<"portrait" | "landscape">
              ariaLabel="纸张方向等宽演示"
              size="md"
              fullWidth
              value={fullSeg}
              onChange={setFullSeg}
              options={[
                { value: "portrait", label: "纵向" },
                { value: "landscape", label: "横向" }
              ]}
            />
          </div>

          <div style={{ minWidth: "180px" }}>
            <span className="md-ui-kicker">自研高透下拉（支持分组与徽标）</span>
            <Select
              ariaLabel="演示下拉选择"
              density="md"
              fullWidth
              value={selectedTheme}
              onChange={setSelectedTheme}
              groups={[
                {
                  label: "现代简洁",
                  options: [
                    { value: "slate", label: "Slate 素简" },
                    { value: "github", label: "GitHub 经典" }
                  ]
                },
                {
                  label: "政企正式",
                  options: [
                    { value: "feasibility", label: "可研报告 · 正式" },
                    { value: "custom-ink", label: "松烟书院", badge: "本地" }
                  ]
                }
              ]}
            />
          </div>

          <div>
            <span className="md-ui-kicker">弹出菜单与子菜单</span>
            <PopoverMenu
              id="demo-popover-menu"
              align="left"
              entries={[
                {
                  type: "item",
                  id: "open",
                  label: "打开文档",
                  shortcut: "⌘O",
                  onSelect: () => {}
                },
                {
                  type: "item",
                  id: "save",
                  label: "保存文档",
                  shortcut: "⌘S",
                  onSelect: () => {}
                },
                { type: "separator", id: "sep" },
                {
                  type: "submenu",
                  id: "samples",
                  label: "主题示例",
                  groups: [
                    {
                      id: "g1",
                      label: "内置示例",
                      items: [
                        { id: "t1", label: "东方墨韵长文", onSelect: () => {} },
                        { id: "t2", label: "图表混排年报", onSelect: () => {} }
                      ]
                    }
                  ]
                }
              ]}
              trigger={({ buttonProps, toggle }) => (
                <Button
                  variant="secondary"
                  size="sm"
                  trailingIcon={<IconChevronDown size={12} />}
                  onClick={toggle}
                  {...buttonProps}
                >
                  展开菜单
                </Button>
              )}
            />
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
            gap: "14px"
          }}
        >
          <h3 style={{ margin: 0, fontSize: "15px" }}>徽标、快捷键与通知浮层</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
            <Badge tone="seal" dot>
              未保存
            </Badge>
            <Badge tone="accent">本地主题</Badge>
            <Badge tone="success">已就绪</Badge>
            <Badge tone="warning">待刷新</Badge>
            <Badge tone="neutral">预览版</Badge>
            <Kbd>⌘S</Kbd>
            <Kbd>Ctrl+Shift+S</Kbd>
            <Button size="sm" variant="secondary" onClick={() => setDialogOpen(true)}>
              预览确认弹窗
            </Button>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
            <Toast
              status="progress"
              title="正在导出 PDF"
              detail="Chromium 正在排版第 4 / 12 页…"
            />
            <Toast
              status="success"
              title="PDF 已保存"
              detail="~/Documents/东方墨韵设计规范.pdf"
              onDismiss={() => {}}
            />
            <Toast
              status="error"
              title="DOCX 导出受阻"
              detail="Pandoc 未找到本地图片资源，请检查路径。"
              onDismiss={() => {}}
            />
          </div>
        </section>

        <Dialog
          open={dialogOpen}
          kicker="确认弹窗预览"
          title="当前文档尚未保存"
          description="切换文件将覆盖未保存修改，是否先将改动写入磁盘？"
          onClose={() => setDialogOpen(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setDialogOpen(false)}>
                取消
              </Button>
              <Button variant="danger" onClick={() => setDialogOpen(false)}>
                丢弃更改
              </Button>
              <Button variant="primary" onClick={() => setDialogOpen(false)}>
                保存并继续
              </Button>
            </>
          }
        />
      </div>
    );
  }
};
