import type { ReactNode } from "react";
import { LogoMark, type LogoVariant } from "../brand";
import { formatShortcut, useHostCapabilities, type UiTheme } from "../host";
import {
  Button,
  IconChevronDown,
  IconClose,
  IconDownload,
  IconEditPen,
  IconFolderOpen,
  IconMoon,
  IconMoreHorizontal,
  IconPrinter,
  IconSliders,
  IconSun,
  IconWindowMaximize,
  IconWindowMinimize,
  IconWindowRestore,
  PopoverMenu,
  type MenuEntry
} from "../primitives";

/** 保留语义别名供外部调用方参考（推荐通过 editorOpen 控制展开/收起）。 */
export type WorkspaceLayoutMode = "editor" | "split" | "preview";

/** 文件与主题相关动作集合。 */
export interface TitlebarDocumentActions {
  onOpenMarkdown: () => void;
  onNewMarkdown: () => void;
  onSaveMarkdown: () => void;
  onSaveMarkdownAs?: (() => void) | undefined;
  onOpenTutorial?: ((id: string) => void) | undefined;
  onOpenThemeSample?: ((id: string) => void) | undefined;
  onOpenThemeDirectory?: (() => void) | undefined;
  onRefreshThemes?: (() => void) | undefined;
}

/** 导出菜单条目描述。 */
export interface TitlebarExportCommand {
  id: string;
  label: string;
  description: string;
  disabled?: boolean | undefined;
  disabledReason?: string | undefined;
  busy?: boolean | undefined;
  onSelect: () => void | Promise<void>;
}

/** 教程与主题示例分组清单。 */
export interface TitlebarSampleGroup {
  id: string;
  label: string;
  items: Array<{ id: string; name: string }>;
}

export interface AppTitlebarProps {
  /** 当前文档展示名称 */
  documentName: string;
  /** 是否有未保存修改 */
  unsaved?: boolean | undefined;
  /** 状态提示文案 */
  statusText?: string | undefined;
  /** 是否为错误状态 */
  hasError?: boolean | undefined;
  /** 编辑区当前是否展开（默认 false，纯预览居中） */
  editorOpen: boolean;
  /** 切换编辑区展开状态 */
  onToggleEditor: () => void;
  /** 触发直接打印（通过 PDF 分页引擎拉起打印对话框） */
  onPrint?: (() => void) | undefined;
  /** 是否禁用直接打印（例如文档为空或正在导出时） */
  printDisabled?: boolean | undefined;
  /** 是否正在准备打印 */
  printing?: boolean | undefined;
  /** 导出菜单命令 */
  exportCommands: TitlebarExportCommand[];
  /** LOGO 形态（默认透明水墨标 mark） */
  logoVariant?: LogoVariant | undefined;
  /** 是否在 Storybook 中模拟原生窗口按钮 */
  simulateWindowControls?: boolean | undefined;
  /** Windows 窗口当前是否已最大化（用于切换还原/最大化图标） */
  windowMaximized?: boolean | undefined;
  /** Windows 窗口控制回调 */
  onWindowMinimize?: (() => void) | undefined;
  onWindowToggleMaximize?: (() => void) | undefined;
  onWindowClose?: (() => void) | undefined;
  /** 可选：若独立展示顶栏（无左侧悬浮窄轨），可开启内置快捷动作 */
  compactInlineControls?: boolean | undefined;
  uiTheme?: UiTheme | undefined;
  onToggleUiTheme?: (() => void) | undefined;
  documentActions?: TitlebarDocumentActions | undefined;
  tutorials?: Array<{ id: string; name: string }> | undefined;
  themeSampleGroups?: TitlebarSampleGroup[] | undefined;
  onOpenSettings?: (() => void) | undefined;
  /** 额外右侧插槽 */
  extraActions?: ReactNode | undefined;
}

/**
 * 构建供文件菜单或左侧悬浮窄轨共用的菜单条目清单。
 */
export function buildDocumentMenuEntries(
  actions: TitlebarDocumentActions,
  platform: ReturnType<typeof useHostCapabilities>["platform"],
  canSaveAs: boolean,
  canManageLocalThemes: boolean,
  tutorials: Array<{ id: string; name: string }> = [],
  themeSampleGroups: TitlebarSampleGroup[] = []
): MenuEntry[] {
  return [
    {
      type: "item",
      id: "open-markdown",
      label: "打开 Markdown…",
      icon: <IconFolderOpen size={14} />,
      shortcut: formatShortcut("Mod+O", platform),
      onSelect: actions.onOpenMarkdown
    },
    {
      type: "item",
      id: "new-markdown",
      label: "新建文件",
      shortcut: formatShortcut("Mod+N", platform),
      onSelect: actions.onNewMarkdown
    },
    {
      type: "item",
      id: "save-markdown",
      label: "保存文件",
      shortcut: formatShortcut("Mod+S", platform),
      onSelect: actions.onSaveMarkdown
    },
    ...(canSaveAs && actions.onSaveMarkdownAs
      ? [
          {
            type: "item" as const,
            id: "save-markdown-as",
            label: "另存为文件",
            shortcut: formatShortcut("Mod+Shift+S", platform),
            onSelect: actions.onSaveMarkdownAs
          }
        ]
      : []),
    ...(tutorials.length > 0 || themeSampleGroups.length > 0
      ? [{ type: "separator" as const, id: "sep-samples" }]
      : []),
    ...(tutorials.length > 0 && actions.onOpenTutorial
      ? [
          {
            type: "submenu" as const,
            id: "tutorials",
            label: "使用教程",
            groups: [
              {
                id: "tutorials-list",
                items: tutorials.map((item) => ({
                  id: item.id,
                  label: item.name,
                  onSelect: () => actions.onOpenTutorial?.(item.id)
                }))
              }
            ]
          }
        ]
      : []),
    ...(themeSampleGroups.length > 0 && actions.onOpenThemeSample
      ? [
          {
            type: "submenu" as const,
            id: "theme-samples",
            label: "主题示例",
            groups: themeSampleGroups.map((group) => ({
              id: group.id,
              label: group.label,
              items: group.items.map((item) => ({
                id: item.id,
                label: item.name,
                onSelect: () => actions.onOpenThemeSample?.(item.id)
              }))
            }))
          }
        ]
      : []),
    ...(canManageLocalThemes &&
    (actions.onOpenThemeDirectory || actions.onRefreshThemes)
      ? [
          { type: "separator" as const, id: "sep-desktop-themes" },
          ...(actions.onOpenThemeDirectory
            ? [
                {
                  type: "item" as const,
                  id: "open-theme-dir",
                  label: "打开自定义主题目录",
                  onSelect: actions.onOpenThemeDirectory
                }
              ]
            : []),
          ...(actions.onRefreshThemes
            ? [
                {
                  type: "item" as const,
                  id: "refresh-themes",
                  label: "刷新主题",
                  onSelect: actions.onRefreshThemes
                }
              ]
            : [])
        ]
      : [])
  ];
}

/**
 * 42px 极薄跨端融合标题栏（AI 时代沉浸预览优先）：
 * - 左侧：macOS 交通灯区 + 透明水墨标 + 文档名 + 朱砂未保存圆点 + 轻提示；
 * - 中部：纯粹留白拖拽区，零多层工具条遮挡；
 * - 右侧：编辑源码切换、直接打印（PDF 分页引擎）与高对比度导出主按钮。
 */
export function AppTitlebar({
  documentName,
  unsaved = false,
  statusText = "预览已同步",
  hasError = false,
  editorOpen,
  onToggleEditor,
  onPrint,
  printDisabled = false,
  printing = false,
  exportCommands,
  logoVariant = "mark",
  simulateWindowControls = true,
  windowMaximized = false,
  onWindowMinimize,
  onWindowToggleMaximize,
  onWindowClose,
  compactInlineControls = false,
  uiTheme = "light",
  onToggleUiTheme,
  documentActions,
  tutorials = [],
  themeSampleGroups = [],
  onOpenSettings,
  extraActions
}: AppTitlebarProps) {
  const host = useHostCapabilities();

  const exportMenuEntries: MenuEntry[] = exportCommands.map((cmd) => ({
    type: "item",
    id: cmd.id,
    label: cmd.busy ? `正在生成 ${cmd.label}…` : `导出 ${cmd.label}`,
    description: cmd.disabledReason ?? cmd.description,
    disabled: cmd.disabled,
    title: cmd.disabledReason,
    onSelect: cmd.onSelect
  }));

  const inlineMenuEntries =
    compactInlineControls && documentActions
      ? buildDocumentMenuEntries(
          documentActions,
          host.platform,
          host.canSaveAs,
          host.canManageLocalThemes,
          tutorials,
          themeSampleGroups
        )
      : [];

  return (
    <header
      className={`md-ui-titlebar md-ui-titlebar--${host.platform}`}
      data-drag-region={host.hasIntegratedTitlebar ? "true" : undefined}
    >
      {host.platform === "macos" ? (
        <div className="md-ui-titlebar__traffic-lights" aria-hidden="true">
          {simulateWindowControls ? (
            <div className="md-ui-macos-dots">
              <span className="md-ui-macos-dot is-close" />
              <span className="md-ui-macos-dot is-min" />
              <span className="md-ui-macos-dot is-zoom" />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* 左侧：品牌小标 + 文档名 + 朱砂未保存圆点 + 状态轻提示 */}
      <div className="md-ui-titlebar__left">
        <div className="md-ui-titlebar__brand" title="墨呈 · MorphDoc">
          <LogoMark variant={logoVariant} size={20} />
          <span className="md-ui-titlebar__brand-name">墨呈</span>
        </div>

        <span className="md-ui-titlebar__divider" aria-hidden="true" />

        <div className="md-ui-titlebar__doc">
          <span className="md-ui-titlebar__doc-name" title={documentName}>
            {documentName}
          </span>
          {unsaved ? (
            <span
              className="md-ui-unsaved-dot"
              role="status"
              aria-label="有未保存更改"
              title="有未保存更改"
            />
          ) : null}
          <span
            className={`md-ui-titlebar__status${hasError ? " is-error" : ""}`}
            aria-live="polite"
            title={statusText}
          >
            {statusText}
          </span>
        </div>
      </div>

      {/* 中间纯拖拽留白区 */}
      <div className="md-ui-titlebar__spacer" />

      {/* 右侧精简核心动作组 */}
      <div className="md-ui-titlebar__right">
        {compactInlineControls && onToggleUiTheme ? (
          <Button
            variant="ghost"
            size="sm"
            aria-label={uiTheme === "light" ? "切换深色" : "切换浅色"}
            icon={
              uiTheme === "light" ? <IconMoon size={14} /> : <IconSun size={14} />
            }
            onClick={onToggleUiTheme}
          />
        ) : null}

        {compactInlineControls && inlineMenuEntries.length > 0 ? (
          <PopoverMenu
            id="titlebar-inline-file-menu"
            ariaLabel="文件菜单"
            entries={inlineMenuEntries}
            trigger={({ buttonProps, toggle }) => (
              <Button
                variant="ghost"
                size="sm"
                icon={<IconMoreHorizontal size={14} />}
                onClick={toggle}
                {...buttonProps}
              >
                文件
              </Button>
            )}
          />
        ) : null}

        {compactInlineControls && onOpenSettings ? (
          <Button
            variant="ghost"
            size="sm"
            icon={<IconSliders size={14} />}
            onClick={onOpenSettings}
          >
            排版
          </Button>
        ) : null}

        <Button
          variant="ghost"
          size="sm"
          active={editorOpen}
          aria-pressed={editorOpen}
          icon={<IconEditPen size={14} />}
          title={`展开或收起 Markdown 编辑区（${formatShortcut("Mod+E", host.platform)}）`}
          onClick={onToggleEditor}
        >
          {editorOpen ? "收起编辑" : "编辑"}
        </Button>

        {onPrint ? (
          <Button
            variant="secondary"
            size="sm"
            disabled={printDisabled}
            loading={printing}
            icon={<IconPrinter size={14} />}
            title={`直接通过 PDF 分页引擎打印（${formatShortcut("Mod+P", host.platform)}）`}
            onClick={onPrint}
          >
            {printing ? "准备打印…" : "打印"}
          </Button>
        ) : null}

        <PopoverMenu
          id="export-actions-menu"
          ariaLabel="导出格式"
          entries={exportMenuEntries}
          trigger={({ buttonProps, toggle }) => (
            <Button
              variant="primary"
              size="sm"
              icon={<IconDownload size={14} />}
              trailingIcon={<IconChevronDown size={12} />}
              onClick={toggle}
              {...buttonProps}
            >
              导出
            </Button>
          )}
        />

        {extraActions}
      </div>

      {/* Windows 融合标题栏右侧系统窗口控件 */}
      {host.platform === "windows" &&
      (simulateWindowControls ||
        Boolean(
          onWindowMinimize || onWindowToggleMaximize || onWindowClose
        )) ? (
        <div className="md-ui-titlebar__win-controls" aria-label="窗口控制">
          <button
            type="button"
            className="md-ui-win-btn"
            aria-label="最小化"
            onClick={onWindowMinimize}
          >
            <IconWindowMinimize size={13} />
          </button>
          <button
            type="button"
            className="md-ui-win-btn"
            aria-label={windowMaximized ? "还原窗口" : "最大化窗口"}
            onClick={onWindowToggleMaximize}
          >
            {windowMaximized ? (
              <IconWindowRestore size={12} />
            ) : (
              <IconWindowMaximize size={12} />
            )}
          </button>
          <button
            type="button"
            className="md-ui-win-btn is-close"
            aria-label="关闭窗口"
            onClick={onWindowClose}
          >
            <IconClose size={13} />
          </button>
        </div>
      ) : null}
    </header>
  );
}
