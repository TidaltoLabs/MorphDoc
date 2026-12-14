import { useState, type ReactNode } from "react";
import {
  useHostCapabilities,
  type UiEffectsMode,
  type UiTheme
} from "../host";
import {
  IconButton,
  IconClose,
  IconDroplet,
  IconEditPen,
  IconFolderOpen,
  IconMoon,
  IconSliders,
  IconSun,
  IconTypeFormat,
  PopoverMenu
} from "../primitives";
import {
  AppTitlebar,
  buildDocumentMenuEntries,
  type AppTitlebarProps,
  type TitlebarDocumentActions,
  type TitlebarSampleGroup
} from "./AppTitlebar";
import { LiquidRail, type LiquidRailItem } from "./LiquidRail";
import { PreviewStage, type PreviewStageProps } from "./PreviewStage";

export interface WorkspaceShellProps {
  /** 极薄 42px 融合标题栏配置（自动同步 editorOpen） */
  titlebar: Omit<AppTitlebarProps, "editorOpen" | "onToggleEditor">;
  /** 右侧/中心预览舞台配置 */
  preview: PreviewStageProps;
  /** 左侧 Markdown 编辑区是否展开（默认 false，纯预览居中） */
  editorOpen?: boolean | undefined;
  /** 切换编辑区展开/收起回调 */
  onEditorOpenChange: (open: boolean) => void;
  /** 文件与主题操作（供左侧悬浮窄轨文件菜单使用） */
  documentActions: TitlebarDocumentActions;
  /** 内置教程清单 */
  tutorials?: Array<{ id: string; name: string }> | undefined;
  /** 主题示例分组清单 */
  themeSampleGroups?: TitlebarSampleGroup[] | undefined;
  /** 当前界面明暗主题 */
  uiTheme: UiTheme;
  /** 切换明暗主题 */
  onToggleUiTheme: () => void;
  /** 当前全局特效模式（liquid 液态玻璃 / reduced 省电降级） */
  uiEffects?: UiEffectsMode | undefined;
  /** 一键切换特效模式回调（传入后在窄轨展示水滴开关） */
  onToggleUiEffects?: (() => void) | undefined;
  /** 打开排版与导出设置侧栏 */
  onOpenSettings: () => void;
  /** 左侧 Markdown 格式工具栏插槽（默认折叠，按需展开） */
  editorToolbar?: ReactNode | undefined;
  /** 左侧 Markdown 编辑器插槽 */
  editorContent: ReactNode;
  /** 抽屉 / 弹窗 / Toast 浮层插槽 */
  overlays?: ReactNode | undefined;
}

/**
 * 墨呈「画卷居正 · 沉浸案几」同构工作台外壳：
 * - 默认纯预览居中；
 * - 左侧悬浮液态玻璃窄轨支持水滴流动指示器与悬停动态展开中文标签；
 * - 编辑区与内嵌格式工具栏均常驻平滑动画展开/收起。
 */
export function WorkspaceShell({
  titlebar,
  preview,
  editorOpen = false,
  onEditorOpenChange,
  documentActions,
  tutorials = [],
  themeSampleGroups = [],
  uiTheme,
  onToggleUiTheme,
  uiEffects = "liquid",
  onToggleUiEffects,
  onOpenSettings,
  editorToolbar,
  editorContent,
  overlays
}: WorkspaceShellProps) {
  const host = useHostCapabilities();
  const [formatBarOpen, setFormatBarOpen] = useState(false);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);

  const railMenuEntries = buildDocumentMenuEntries(
    documentActions,
    host.platform,
    host.canSaveAs,
    host.canManageLocalThemes,
    tutorials,
    themeSampleGroups
  );

  const railItems: LiquidRailItem[] = [
    {
      id: "files",
      label: "文件与示例",
      icon: <IconFolderOpen size={16} />,
      ariaLabel: "文件与示例",
      title: "文件与示例",
      renderCustom: ({ onFocusTrigger, labelStyle, labelTextRef }) => (
        <PopoverMenu
          id="document-actions-menu"
          align="left"
          ariaLabel="文件与主题菜单"
          entries={railMenuEntries}
          onOpenChange={setFileMenuOpen}
          trigger={({ buttonProps, open, toggle }) => (
            <button
              type="button"
              className={`md-ui-liquid-rail__btn${open ? " is-active" : ""}`}
              aria-label="文件与示例"
              title="文件与示例"
              onFocus={onFocusTrigger}
              onClick={toggle}
              {...buttonProps}
            >
              <span className="md-ui-liquid-rail__icon">
                <IconFolderOpen size={16} />
              </span>
              <span className="md-ui-liquid-rail__label" style={labelStyle}>
                <span
                  ref={labelTextRef}
                  className="md-ui-liquid-rail__label-text"
                >
                  文件与示例
                </span>
              </span>
            </button>
          )}
        />
      )
    },
    {
      id: "editor",
      label: editorOpen ? "收起源码" : "编辑源码",
      icon: <IconEditPen size={16} />,
      ariaLabel: editorOpen ? "收起 Markdown 源码" : "编辑 Markdown 源码",
      ariaPressed: editorOpen,
      active: editorOpen,
      title: editorOpen ? "收起源码" : "编辑源码",
      onClick: () => onEditorOpenChange(!editorOpen)
    },
    {
      id: "theme",
      label: uiTheme === "light" ? "端砚深色" : "宣纸浅色",
      icon:
        uiTheme === "light" ? <IconMoon size={16} /> : <IconSun size={16} />,
      ariaLabel: uiTheme === "light" ? "切换至端砚深色" : "切换至宣纸浅色",
      title: uiTheme === "light" ? "端砚深色" : "宣纸浅色",
      onClick: onToggleUiTheme
    },
    ...(onToggleUiEffects
      ? [
          {
            id: "effects",
            label: uiEffects === "liquid" ? "水滴特效" : "省电关闭",
            icon: <IconDroplet size={16} />,
            ariaLabel:
              uiEffects === "liquid" ? "关闭液态玻璃特效" : "开启液态玻璃特效",
            ariaPressed: uiEffects === "liquid",
            active: uiEffects === "liquid",
            title:
              uiEffects === "liquid" ? "液态玻璃：开启" : "省电模式：已降级",
            onClick: onToggleUiEffects
          } satisfies LiquidRailItem
        ]
      : []),
    {
      id: "settings",
      label: "排版设置",
      icon: <IconSliders size={16} />,
      ariaLabel: "排版与导出设置",
      title: "排版设置",
      onClick: onOpenSettings
    }
  ];

  return (
    <main
      className={[
        "md-ui-workspace",
        editorOpen ? "is-editor-open" : "is-preview-focused"
      ].join(" ")}
    >
      <AppTitlebar
        {...titlebar}
        editorOpen={editorOpen}
        onToggleEditor={() => onEditorOpenChange(!editorOpen)}
      />

      <div className="md-ui-workspace__body">
        {/* 左侧一体化液态水滴玻璃窄轨 */}
        <LiquidRail
          items={railItems}
          uiEffects={uiEffects}
          lockedIndex={fileMenuOpen ? 0 : null}
        />

        {/* 常驻挂载、平滑推拉展开/收起的 Markdown 源码编辑区 */}
        <aside
          className={`md-ui-editor-pane${editorOpen ? " is-open" : " is-closed"}`}
          aria-label="Markdown 编辑区"
          aria-hidden={!editorOpen}
          data-editor-open={editorOpen ? "true" : "false"}
        >
          <div className="md-ui-editor-pane__inner">
            <div className="md-ui-editor-pane__header">
              <div className="md-ui-editor-pane__title">
                <span className="md-ui-kicker">源文本</span>
                <strong>Markdown 原文</strong>
              </div>
              <div className="md-ui-editor-pane__actions">
                {editorToolbar ? (
                  <IconButton
                    label={formatBarOpen ? "隐藏格式工具栏" : "显示格式工具栏"}
                    active={formatBarOpen}
                    aria-pressed={formatBarOpen}
                    icon={<IconTypeFormat size={14} />}
                    tabIndex={editorOpen ? 0 : -1}
                    onClick={() => setFormatBarOpen((open) => !open)}
                  />
                ) : null}
                <IconButton
                  label="收起编辑区"
                  icon={<IconClose size={14} />}
                  tabIndex={editorOpen ? 0 : -1}
                  onClick={() => onEditorOpenChange(false)}
                />
              </div>
            </div>

            {editorToolbar ? (
              <div
                className={`md-ui-collapse-box${formatBarOpen ? " is-open" : ""}`}
                aria-hidden={!formatBarOpen}
              >
                <div className="md-ui-collapse-box__inner">{editorToolbar}</div>
              </div>
            ) : null}

            <div className="md-ui-editor-pane__surface">{editorContent}</div>
          </div>
        </aside>

        {/* 居正案几预览舞台 */}
        <PreviewStage
          {...preview}
          onOpenSettings={preview.onOpenSettings ?? onOpenSettings}
        />
      </div>

      {overlays}
    </main>
  );
}
