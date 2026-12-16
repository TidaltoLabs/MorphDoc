import type { StudioTemplateItem } from "./echarts-yaml";

export type MermaidDiagramType =
  | "flowchart"
  | "sequence"
  | "class"
  | "state"
  | "gantt"
  | "er"
  | "unknown";

export type MermaidFlowchartDirection = "LR" | "TD" | "RL" | "BT";

export interface MermaidSnippetItem {
  id: string;
  label: string;
  snippet: string;
}

export interface MermaidDiagramPalette {
  type: MermaidDiagramType;
  label: string;
  items: MermaidSnippetItem[];
}

export const DEFAULT_MERMAID_TEMPLATES: StudioTemplateItem[] = [
  {
    id: "flowchart",
    label: "流程图",
    code: [
      "flowchart LR",
      '    A["编写 Markdown 源码"] --> B["安全过滤与渲染"]',
      '    B --> C{"导出目标"}',
      '    C -- "网页/PDF" --> D["Chromium 精密分页"]',
      '    C -- "Word" --> E["Pandoc DOCX"]'
    ].join("\n")
  },
  {
    id: "sequence",
    label: "时序图",
    code: [
      "sequenceDiagram",
      "    participant U as 编辑者",
      "    participant E as MorphDoc 工作台",
      "    participant P as 预览引擎",
      "    U->>E: 打开可视化工作室",
      "    E->>P: 校验结构并刷新预览",
      "    U->>E: 确认写入规范源码"
    ].join("\n")
  },
  {
    id: "class",
    label: "类图",
    code: [
      "classDiagram",
      "    class DocumentOutlineItem {",
      "      +string id",
      "      +string text",
      "      +number level",
      "      +number pageNumber",
      "    }",
      "    class WorkspaceShell",
      "    WorkspaceShell --> DocumentOutlineItem"
    ].join("\n")
  },
  {
    id: "state",
    label: "状态图",
    code: [
      "stateDiagram-v2",
      "    [*] --> 编辑草稿",
      "    编辑草稿 --> 实时校准 : 修改参数",
      "    实时校准 --> 预览就绪 : 语法通过",
      "    预览就绪 --> [*] : 写入正文"
    ].join("\n")
  },
  {
    id: "gantt",
    label: "甘特图",
    code: [
      "gantt",
      "    title 项目里程碑推进计划",
      "    dateFormat  YYYY-MM-DD",
      "    section 设计阶段",
      "    Storybook 原型评审 :done, 2026-12-10, 3d",
      "    section 联调验证",
      "    宿主集成与测试 :active, 2026-12-13, 4d"
    ].join("\n")
  },
  {
    id: "er",
    label: "ER 图",
    code: [
      "erDiagram",
      "    DOCUMENT ||--o{ HEADING : contains",
      "    DOCUMENT ||--o| FRONT_MATTER : defines",
      "    HEADING {",
      "      string id",
      "      int level",
      "      int sourceLine",
      "    }"
    ].join("\n")
  }
];

export const MERMAID_DIAGRAM_PALETTES: Record<
  MermaidDiagramType,
  MermaidDiagramPalette
> = {
  flowchart: {
    type: "flowchart",
    label: "流程图元素",
    items: [
      { id: "rect", label: "矩形节点", snippet: '\n    N1["处理步骤"]' },
      { id: "round", label: "圆角节点", snippet: '\n    N2("开始/结束")' },
      { id: "diamond", label: "菱形判断", snippet: '\n    D1{"条件是否成立?"}' },
      { id: "db", label: "数据库", snippet: '\n    DB[("数据存储")]' },
      {
        id: "edge-label",
        label: "带标注连线",
        snippet: '\n    A -- "通过" --> B'
      },
      { id: "dashed", label: "虚线连接", snippet: '\n    A -. "异步回调" .-> B' },
      {
        id: "subgraph",
        label: "子图分区",
        snippet:
          '\n    subgraph SG["子模块分组"]\n      S1["节点 1"] --> S2["节点 2"]\n    end'
      }
    ]
  },
  sequence: {
    type: "sequence",
    label: "时序图元素",
    items: [
      { id: "participant", label: "参与者", snippet: "\n    participant S as 服务端" },
      { id: "actor", label: "用户角色", snippet: "\n    actor U as 审校人员" },
      { id: "sync", label: "实线请求 ->>", snippet: "\n    U->>S: 发起渲染请求" },
      { id: "reply", label: "虚线返回 -->>", snippet: "\n    S-->>U: 返回渲染结果" },
      {
        id: "alt",
        label: "Alt 分支",
        snippet:
          "\n    alt 校验通过\n      S-->>U: 写入正文\n    else 存在错误\n      S-->>U: 展示诊断提示\n    end"
      },
      {
        id: "loop",
        label: "Loop 循环",
        snippet: "\n    loop 每页检查\n      S->>S: 计算分页边界\n    end"
      },
      { id: "note", label: "右侧备注", snippet: "\n    Note right of S: 支持中文注释" },
      { id: "autonum", label: "自动编号", snippet: "\n    autonumber" }
    ]
  },
  class: {
    type: "class",
    label: "类图关系",
    items: [
      {
        id: "class-def",
        label: "新增类",
        snippet:
          "\n    class NewComponent {\n      +string id\n      +render() void\n    }"
      },
      { id: "inherit", label: "继承 <|---", snippet: "\n    ChildClass --|> BaseClass" },
      { id: "compose", label: "组合 *--", snippet: "\n    ParentClass *-- PartClass" },
      { id: "aggr", label: "聚合 o--", snippet: "\n    Container o-- Item" },
      { id: "dep", label: "依赖 ..>", snippet: "\n    Controller ..> Service" },
      {
        id: "interface",
        label: "接口定义",
        snippet: "\n    class IRenderer {\n      <<interface>>\n      +compile(source)\n    }"
      }
    ]
  },
  state: {
    type: "state",
    label: "状态图元素",
    items: [
      { id: "state", label: "状态定义", snippet: '\n    state "待审核" as Pending' },
      { id: "trans", label: "状态流转", snippet: "\n    Pending --> Approved : 审核通过" },
      { id: "start-end", label: "起止点 [*]", snippet: "\n    [*] --> 编辑中" },
      {
        id: "composite",
        label: "复合状态",
        snippet: "\n    state 导出管线 {\n      准备 --> 输出\n    }"
      },
      {
        id: "note",
        label: "状态备注",
        snippet: "\n    note right of Pending : 等待确认发布"
      }
    ]
  },
  gantt: {
    type: "gantt",
    label: "甘特图任务",
    items: [
      { id: "section", label: "新阶段 Section", snippet: "\n    section 下一阶段" },
      {
        id: "done",
        label: "已完成 :done",
        snippet: "\n    需求评审 :done, 2026-12-15, 2d"
      },
      {
        id: "active",
        label: "进行中 :active",
        snippet: "\n    核心开发 :active, 2026-12-17, 4d"
      },
      {
        id: "crit",
        label: "关键路径 :crit",
        snippet: "\n    全链路验收 :crit, 2026-12-21, 3d"
      },
      {
        id: "milestone",
        label: "里程碑",
        snippet: "\n    正式发版 :milestone, 2026-12-24, 0d"
      }
    ]
  },
  er: {
    type: "er",
    label: "ER 关系",
    items: [
      {
        id: "entity",
        label: "实体表",
        snippet:
          "\n    CHAPTER {\n      string id PK\n      string title\n      int order\n    }"
      },
      { id: "1to1", label: "一对一 ||--||", snippet: "\n    USER ||--|| PROFILE : owns" },
      { id: "1tom", label: "一对多 ||--o{", snippet: "\n    DOCUMENT ||--o{ CHAPTER : has" },
      { id: "mtom", label: "多对多 }o--o{", snippet: "\n    DOCUMENT }o--o{ TAG : tagged" }
    ]
  },
  unknown: {
    type: "unknown",
    label: "自定义 Mermaid 图表",
    items: [{ id: "comment", label: "插入注释", snippet: "\n    %% 图表说明注释" }]
  }
};

/**
 * 跳过可选开头的 YAML Front Matter (`--- ... ---`)，返回首个有效声明行之后的内容视角。
 */
function findFirstMermaidDirective(code: string): string | undefined {
  const lines = code.replace(/\r\n?/gu, "\n").split("\n");
  let index = 0;

  while (index < lines.length && !(lines[index] ?? "").trim()) {
    index += 1;
  }

  if ((lines[index] ?? "").trim() === "---") {
    let probe = index + 1;
    while (probe < lines.length) {
      if ((lines[probe] ?? "").trim() === "---") {
        index = probe + 1;
        break;
      }
      probe += 1;
    }
  }

  for (; index < lines.length; index += 1) {
    const trimmed = (lines[index] ?? "").trim();
    if (!trimmed || trimmed.startsWith("%%")) {
      continue;
    }
    return trimmed;
  }
  return undefined;
}

/**
 * 识别 Mermaid 首条有效声明的图表类型（自动跳过 YAML Front Matter，未列举类型返回 `"unknown"`）。
 */
export function detectMermaidDiagramType(code: string): MermaidDiagramType {
  const directive = findFirstMermaidDirective(code);
  if (!directive) {
    return "flowchart";
  }
  const lower = directive.toLowerCase();
  if (lower.startsWith("sequencediagram")) return "sequence";
  if (lower.startsWith("classdiagram")) return "class";
  if (lower.startsWith("statediagram")) return "state";
  if (lower.startsWith("gantt")) return "gantt";
  if (lower.startsWith("erdiagram")) return "er";
  if (lower.startsWith("flowchart") || lower.startsWith("graph")) {
    return "flowchart";
  }
  return "unknown";
}

export function detectMermaidFlowchartDirection(
  code: string
): MermaidFlowchartDirection {
  const m = /^\s*(?:flowchart|graph)\s+(LR|TD|TB|RL|BT)\b/imu.exec(code);
  const raw = m?.[1]?.toUpperCase();
  if (raw === "TB") return "TD";
  if (raw === "LR" || raw === "TD" || raw === "RL" || raw === "BT") {
    return raw;
  }
  return "LR";
}

const FLOWCHART_HEADER_RE =
  /^(\s*(?:flowchart|graph))(?:\s+(?:LR|TD|TB|RL|BT))?\b/imu;

/**
 * 切换流程图方向：先检测是否已有 `flowchart`/`graph` 声明行，防止重复点击同一方向时前置重复插入。
 */
export function setMermaidFlowchartDirection(
  code: string,
  direction: MermaidFlowchartDirection
): string {
  if (FLOWCHART_HEADER_RE.test(code)) {
    return code.replace(FLOWCHART_HEADER_RE, `$1 ${direction}`);
  }
  return `flowchart ${direction}\n${code}`;
}
