/**
 * 设计令牌结构化元数据。
 * 供 Storybook 令牌展板、文档生成及一致性单元测试直接消费。
 */

export interface ColorTokenMeta {
  name: string;
  cssVar: string;
  label: string;
  lightValue: string;
  darkValue: string;
  usage: string;
}

export interface ColorGroupMeta {
  id: string;
  title: string;
  description: string;
  tokens: ColorTokenMeta[];
}

export interface FontTokenMeta {
  name: string;
  cssVar: string;
  label: string;
  sample: string;
  stack: string;
  usage: string;
}

export interface ScaleTokenMeta {
  name: string;
  cssVar: string;
  value: string;
  usage: string;
}

/** 配色语义分组清单（徽墨黛青正式基线：浅色·宣纸微暖 / 深色·宿墨端砚）。 */
export const colorTokenGroups: ColorGroupMeta[] = [
  {
    id: "surface",
    title: "案几与纸面层次（Surface）",
    description: "通过宣纸浅色与宿墨端砚区分工作台底色、控制面板与悬浮层。",
    tokens: [
      {
        name: "bg-canvas",
        cssVar: "--md-ui-bg-canvas",
        label: "画台底色",
        lightValue: "#F4F1EA",
        darkValue: "#141618",
        usage: "窗口主底色与预览案几衬底"
      },
      {
        name: "bg-surface",
        cssVar: "--md-ui-bg-surface",
        label: "面板表面",
        lightValue: "#FAF8F3",
        darkValue: "#1B1E22",
        usage: "融合标题栏、工具栏、侧边面板与抽屉"
      },
      {
        name: "bg-elevated",
        cssVar: "--md-ui-bg-elevated",
        label: "浮层表面",
        lightValue: "#FFFFFF",
        darkValue: "#24282E",
        usage: "下拉菜单、模态弹窗、Toast 与悬浮胶囊"
      },
      {
        name: "bg-subtle",
        cssVar: "--md-ui-bg-subtle",
        label: "弱对比区",
        lightValue: "#EDE9E0",
        darkValue: "#1F2328",
        usage: "分段控制器轨道、徽标底色与卡片内嵌区"
      },
      {
        name: "bg-editor",
        cssVar: "--md-ui-bg-editor",
        label: "编辑区纸面",
        lightValue: "#FCFAF5",
        darkValue: "#171A1D",
        usage: "Markdown 源码编辑器阅读底色"
      }
    ]
  },
  {
    id: "ink",
    title: "墨色字阶（Foreground Ink）",
    description: "依据徽墨浓淡建立主墨、次墨、枯墨三级阅读对比度。",
    tokens: [
      {
        name: "fg-primary",
        cssVar: "--md-ui-fg-primary",
        label: "徽墨浓墨",
        lightValue: "#1C2022",
        darkValue: "#ECEAE3",
        usage: "文档标题、主要操作文案与正文输入"
      },
      {
        name: "fg-secondary",
        cssVar: "--md-ui-fg-secondary",
        label: "淡墨",
        lightValue: "#585C5C",
        darkValue: "#A1A39F",
        usage: "辅助说明、次级按钮、标签与快捷键"
      },
      {
        name: "fg-muted",
        cssVar: "--md-ui-fg-muted",
        label: "枯墨",
        lightValue: "#8A8B87",
        darkValue: "#6C6E6A",
        usage: "分组眉题、占位文本与禁用态"
      }
    ]
  },
  {
    id: "accent",
    title: "品牌与印章点缀（Accent & Seal）",
    description: "徽墨黛青承载交互焦点，朱砂印色仅用于关键点睛与提醒。",
    tokens: [
      {
        name: "accent-primary",
        cssVar: "--md-ui-accent-primary",
        label: "徽墨黛青",
        lightValue: "#21343B",
        darkValue: "#7BB3BE",
        usage: "交互文字高亮、激活标签、焦点环"
      },
      {
        name: "btn-primary",
        cssVar: "--md-ui-btn-primary-bg",
        label: "主按钮填充",
        lightValue: "#21343B",
        darkValue: "#3B6E78",
        usage: "导出主按钮与确认操作（配高对比净白文字）"
      },
      {
        name: "accent-primary-soft",
        cssVar: "--md-ui-accent-primary-soft",
        label: "黛青浅晕",
        lightValue: "rgba(33, 52, 59, 0.10)",
        darkValue: "rgba(123, 179, 190, 0.15)",
        usage: "选中态底晕、激活分段与开关背景"
      },
      {
        name: "accent-seal",
        cssVar: "--md-ui-accent-seal",
        label: "朱砂印",
        lightValue: "#C24532",
        darkValue: "#E2654F",
        usage: "LOGO 落款折角、未保存圆点、危险提示"
      }
    ]
  },
  {
    id: "status",
    title: "语义状态与边界（Status & Border）",
    description: "克制的东方矿物色调，用于成功、警示、错误和细线边界。",
    tokens: [
      {
        name: "status-success",
        cssVar: "--md-ui-status-success",
        label: "石绿 · 成功",
        lightValue: "#2F6F55",
        darkValue: "#52A884",
        usage: "导出完成、渲染就绪"
      },
      {
        name: "status-warning",
        cssVar: "--md-ui-status-warning",
        label: "雄黄 · 警示",
        lightValue: "#A66E1B",
        darkValue: "#D8A048",
        usage: "本地覆盖提示、兼容警告"
      },
      {
        name: "status-danger",
        cssVar: "--md-ui-status-danger",
        label: "朱膘 · 报错",
        lightValue: "#B83B2A",
        darkValue: "#E2654F",
        usage: "渲染失败、丢弃变更确认"
      },
      {
        name: "border-subtle",
        cssVar: "--md-ui-border-subtle",
        label: "细线描边",
        lightValue: "rgba(30, 29, 27, 0.09)",
        darkValue: "rgba(236, 234, 227, 0.09)",
        usage: "标题栏底线、面板分割、卡片边框"
      }
    ]
  }
];

/** 三套核心字体令牌。 */
export const fontTokenList: FontTokenMeta[] = [
  {
    name: "font-display",
    cssVar: "--md-ui-font-display",
    label: "书卷衬线（Display）",
    sample: "墨呈 · 一稿多式，即写即呈",
    stack:
      '"Songti SC", "Noto Serif SC", "Source Han Serif SC", "STSong", Georgia, serif',
    usage: "品牌名称、空态导语与章节大标题"
  },
  {
    name: "font-sans",
    cssVar: "--md-ui-font-sans",
    label: "系统无衬线（UI Sans）",
    sample: "导出设置 · 精确分页 · 纸张边距与页眉页脚",
    stack:
      '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Segoe UI Variable", "Microsoft YaHei UI", sans-serif',
    usage: "全部界面控件、菜单、表单标签与状态栏"
  },
  {
    name: "font-mono",
    cssVar: "--md-ui-font-mono",
    label: "源码等宽（Mono & Tabular）",
    sample: "⌘S · 100% · 第 03 / 12 页 · # Write Markdown",
    stack:
      '"JetBrains Mono", "SF Mono", "Cascadia Code", ui-monospace, monospace',
    usage: "Markdown 源码、快捷键徽标、页码与缩放百分比"
  }
];

/** 字阶令牌。 */
export const typeScaleTokens: ScaleTokenMeta[] = [
  { name: "text-2xs", cssVar: "--md-ui-text-2xs", value: "11px", usage: "快捷键、角标与眉题" },
  { name: "text-xs", cssVar: "--md-ui-text-xs", value: "12px", usage: "状态提示、工具栏辅助文字" },
  { name: "text-sm", cssVar: "--md-ui-text-sm", value: "13px", usage: "紧凑控件、菜单项、表格标签" },
  { name: "text-md", cssVar: "--md-ui-text-md", value: "14px", usage: "默认正文与表单输入" },
  { name: "text-lg", cssVar: "--md-ui-text-lg", value: "16px", usage: "抽屉与弹窗标题" },
  { name: "text-xl", cssVar: "--md-ui-text-xl", value: "20px", usage: "品牌展示主标题" }
];

/** 圆角令牌。 */
export const radiusTokenList: ScaleTokenMeta[] = [
  { name: "radius-xs", cssVar: "--md-ui-radius-xs", value: "4px", usage: "键盘快捷键徽标、小标记" },
  { name: "radius-sm", cssVar: "--md-ui-radius-sm", value: "6px", usage: "工具栏按钮、分页胶囊滑块" },
  { name: "radius-md", cssVar: "--md-ui-radius-md", value: "8px", usage: "标准按钮、输入框、菜单项" },
  { name: "radius-lg", cssVar: "--md-ui-radius-lg", value: "12px", usage: "弹出菜单、弹窗、Toast" },
  { name: "radius-xl", cssVar: "--md-ui-radius-xl", value: "16px", usage: "品牌展示卡与大型浮层" },
  { name: "radius-pill", cssVar: "--md-ui-radius-pill", value: "999px", usage: "悬浮页码缩放胶囊、状态徽标" }
];
