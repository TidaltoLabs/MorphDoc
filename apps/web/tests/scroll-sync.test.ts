import { describe, expect, it } from "vitest";
import {
  computeAnchoredPreviewScrollTop,
  extractMarkdownHeadings,
  findActiveOutlineHeadingId,
  findMarkdownLineForPreviewDoubleClick,
  getScrollProgress,
  getSyncedScrollTop
} from "@tidaltolabs/markdown-document/source";

describe("编辑与预览滚动同步", () => {
  it("按可滚动范围计算阅读进度", () => {
    expect(
      getScrollProgress({
        scrollTop: 600,
        scrollHeight: 1600,
        clientHeight: 400
      })
    ).toBe(0.5);
  });

  it("把源区域进度映射到目标区域", () => {
    expect(
      getSyncedScrollTop(
        {
          scrollTop: 600,
          scrollHeight: 1600,
          clientHeight: 400
        },
        {
          scrollTop: 0,
          scrollHeight: 5000,
          clientHeight: 1000
        }
      )
    ).toBe(2000);
  });

  it("处理无滚动范围和越界位置", () => {
    expect(
      getScrollProgress({
        scrollTop: 100,
        scrollHeight: 500,
        clientHeight: 500
      })
    ).toBe(0);
    expect(
      getScrollProgress({
        scrollTop: 1800,
        scrollHeight: 1600,
        clientHeight: 400
      })
    ).toBe(1);
  });

  it("提取 ATX 标题锚点时跳过 Front Matter 与围栏代码块内的伪标题", () => {
    const markdown = [
      "---",
      "title: 测试报告",
      "# Front Matter 中的注释标题应忽略",
      "---",
      "",
      "# 第一章 **总体架构**",
      "",
      "```bash",
      "# 代码注释不应出现在大纲中",
      "echo ok",
      "```",
      "",
      "~~~markdown",
      "## 围栏示例标题也不应提取",
      "~~~",
      "",
      "### 1.1 `模块` 与 [链接](https://example.com) 说明"
    ].join("\n");

    const headings = extractMarkdownHeadings(markdown);
    expect(headings).toHaveLength(2);
    expect(headings[0]).toMatchObject({
      level: 1,
      text: "第一章 总体架构",
      line: 6
    });
    expect(headings[1]).toMatchObject({
      level: 3,
      text: "1.1 模块 与 链接 说明",
      line: 17
    });
  });

  it("单向标题锚点分段线性插值准确对齐并在无锚点或乱序时安全保护", () => {
    const editorMetrics = { scrollTop: 0, scrollHeight: 1200, clientHeight: 200 };
    const previewMetrics = { scrollTop: 0, scrollHeight: 3400, clientHeight: 400 };
    // anchors: (editor 200 -> preview 900), (editor 600 -> preview 1500)
    const anchors = [
      { editorTop: 200, previewTop: 900 },
      { editorTop: 180, previewTop: 100 }, // 逆序节点应被自动过滤
      { editorTop: 600, previewTop: 1500 }
    ];

    expect(
      computeAnchoredPreviewScrollTop(100, editorMetrics, previewMetrics, anchors)
    ).toBe(450);
    expect(
      computeAnchoredPreviewScrollTop(400, editorMetrics, previewMetrics, anchors)
    ).toBe(1200);
    expect(
      computeAnchoredPreviewScrollTop(800, editorMetrics, previewMetrics, anchors)
    ).toBe(2250);
    // 无锚点时回退至比例同步
    expect(
      computeAnchoredPreviewScrollTop(500, editorMetrics, previewMetrics, [])
    ).toBe(1500);
  });

  it("末尾视口内存在标题锚点时仍保留终点锚点，滚到底部可精确到达预览底端", () => {
    const editorMetrics = { scrollTop: 0, scrollHeight: 1200, clientHeight: 200 };
    const previewMetrics = { scrollTop: 0, scrollHeight: 3400, clientHeight: 400 };
    // editorMax = 1000，previewMax = 3000；末尾标题落在最后一个编辑视口内（editorTop >= editorMax）
    const anchors = [
      { editorTop: 200, previewTop: 700 },
      { editorTop: 1050, previewTop: 2200 },
      { editorTop: 1180, previewTop: 2600 }
    ];

    expect(
      computeAnchoredPreviewScrollTop(1000, editorMetrics, previewMetrics, anchors)
    ).toBe(3000);
    // 中间有效锚点 200 -> 700 与终点 1000 -> 3000 之间保持线性平滑插值（中点 editorTop=600 对应 1850）
    expect(
      computeAnchoredPreviewScrollTop(600, editorMetrics, previewMetrics, anchors)
    ).toBe(1850);
  });

  it("根据预览滚动位置判定当前活跃大纲标题，并支持双击预览反查源码行", () => {
    const outline = [
      { id: "h1", top: 100 },
      { id: "h2", top: 520 },
      { id: "h3", top: 1080 }
    ];
    expect(findActiveOutlineHeadingId(0, outline)).toBe("h1");
    expect(findActiveOutlineHeadingId(460, outline)).toBe("h2");
    expect(findActiveOutlineHeadingId(1200, outline)).toBe("h3");

    const doc = [
      "---",
      "title: 文档",
      "---",
      "# 总览",
      "这里是 **核心设计说明** 段落。",
      "## 第二节"
    ].join("\n");
    expect(
      findMarkdownLineForPreviewDoubleClick(doc, {
        headingIndex: 1,
        textSnippet: "第二节"
      })
    ).toBe(6);
    expect(
      findMarkdownLineForPreviewDoubleClick(doc, {
        textSnippet: "这里是 核心设计说明 段落。"
      })
    ).toBe(5);
  });

  it("在 CRLF 文档中精确返回原始字符偏移且保留词内下划线 foo_bar_baz", () => {
    const markdown = "# 一级 foo_bar_baz 标题\r\n\r\n正文\r\n## 二级 **重点** 与 `code`";
    const headings = extractMarkdownHeadings(markdown);
    expect(headings).toHaveLength(2);
    expect(headings[0]?.text).toBe("一级 foo_bar_baz 标题");
    expect(markdown.slice(headings[0]!.from, headings[0]!.to)).toBe(
      "# 一级 foo_bar_baz 标题"
    );
    expect(headings[1]?.text).toBe("二级 重点 与 code");
    expect(markdown.slice(headings[1]!.from, headings[1]!.to)).toBe(
      "## 二级 **重点** 与 `code`"
    );
  });
});
