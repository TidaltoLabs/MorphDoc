import type { ReactNode } from "react";
import {
  IconEChartsChart,
  IconFrontMatter,
  IconMathFormula,
  IconMermaidDiagram
} from "../../primitives/Icons";
import type { VisualStudioKind } from "../MarkdownToolbar";

export interface VisualStudioMeta {
  kind: VisualStudioKind;
  /** 工作室弹窗英文眉标 */
  kicker: string;
  /** 工作室弹窗主标题 */
  title: string;
  /** 工具栏紧凑按钮文案 */
  toolbarShortLabel: string;
  /** 工具栏按钮无障碍标签 */
  toolbarAriaLabel: string;
  /** 工具栏按钮悬停说明 */
  toolbarTitle: string;
  /** 围栏导航 / 芯片默认动作名 */
  editActionLabel: string;
  /** 创建特定像素尺寸的线性图标 */
  renderIcon: (size: number) => ReactNode;
}

/**
 * 四大可视化块工作室唯一元数据字典：
 * 统一服务 `MarkdownToolbar`、`FenceBlockNavigator`、`FenceBlockActionChip` 与 `VisualBlockStudioDialog`。
 */
export const VISUAL_STUDIO_META: Record<VisualStudioKind, VisualStudioMeta> = {
  "front-matter": {
    kind: "front-matter",
    kicker: "YAML METADATA STUDIO",
    title: "Front Matter 封面与文档元数据",
    toolbarShortLabel: "封面",
    toolbarAriaLabel: "编辑 Front Matter 封面与元数据",
    toolbarTitle: "Front Matter 文档封面与元数据工作室",
    editActionLabel: "编辑封面",
    renderIcon: (size) => <IconFrontMatter size={size} />
  },
  math: {
    kind: "math",
    kicker: "KATEX FORMULA STUDIO",
    title: "KaTeX 数学公式工作室",
    toolbarShortLabel: "公式",
    toolbarAriaLabel: "插入或编辑数学公式",
    toolbarTitle: "KaTeX 数学公式工作室",
    editActionLabel: "编辑公式",
    renderIcon: (size) => <IconMathFormula size={size} />
  },
  mermaid: {
    kind: "mermaid",
    kicker: "MERMAID DIAGRAM STUDIO",
    title: "Mermaid 流程图与结构图工作室",
    toolbarShortLabel: "Mermaid",
    toolbarAriaLabel: "打开 Mermaid 图表编辑器",
    toolbarTitle: "Mermaid 流程图 / 时序图 / 架构图工作室",
    editActionLabel: "编辑 Mermaid",
    renderIcon: (size) => <IconMermaidDiagram size={size} />
  },
  echarts: {
    kind: "echarts",
    kicker: "ECHARTS YAML STUDIO",
    title: "ECharts 数据可视化图表工作室",
    toolbarShortLabel: "图表",
    toolbarAriaLabel: "打开 ECharts 图表编辑器",
    toolbarTitle: "ECharts 数据图表工作室",
    editActionLabel: "编辑 ECharts",
    renderIcon: (size) => <IconEChartsChart size={size} />
  }
};

/** 工具栏按视觉顺序排列的工作室入口顺序 */
export const TOOLBAR_STUDIO_ORDER: readonly VisualStudioKind[] = [
  "front-matter",
  "math",
  "mermaid",
  "echarts"
];
