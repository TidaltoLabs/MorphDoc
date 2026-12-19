import { describe, expect, it } from "vitest";
import {
  computeMarkdownStats,
  extractEditableBlocks,
  toEditorFenceBlockItems
} from "@tidaltolabs/markdown-document/source";

describe("可编辑围栏块扫描与源码统计", () => {
  it("提取 Front Matter、Mermaid、ECharts 与块级公式并忽略普通代码块内伪语法", () => {
    const markdown = [
      "---",
      "title: 智慧水务可研报告",
      "document:",
      "  profile: project-report",
      "---",
      "",
      "# 正文",
      "",
      "```typescript",
      "const latex = `$$ E = mc^2 $$`;",
      "```",
      "",
      "```mermaid",
      "sequenceDiagram",
      "  Alice->>Bob: 你好",
      "```",
      "",
      "```echarts",
      "version: 1",
      "option:",
      "  title:",
      "    text: 月度用水趋势",
      "  series:",
      "    - type: bar",
      "```",
      "",
      "$$",
      "\\int_0^1 x^2 \\, dx = \\frac{1}{3}",
      "$$",
      "",
      "$$a^2 + b^2 = c^2$$"
    ].join("\n");

    const blocks = extractEditableBlocks(markdown);
    expect(blocks.map((block) => block.kind)).toEqual([
      "front-matter",
      "mermaid",
      "echarts",
      "math",
      "math"
    ]);
    expect(blocks[0]).toMatchObject({
      line: 1,
      summary: "智慧水务可研报告 · project-report"
    });
    expect(blocks[1]).toMatchObject({
      label: "Mermaid · 时序图",
      line: 13
    });
    expect(blocks[2]).toMatchObject({
      summary: "月度用水趋势 (bar)",
      line: 18
    });
    expect(blocks[3]?.body).toContain("\\frac{1}{3}");
    expect(blocks[4]?.body).toBe("a^2 + b^2 = c^2");

    const navItems = toEditorFenceBlockItems(blocks);
    expect(navItems).toHaveLength(5);
    expect(navItems[1]).toMatchObject({
      kind: "mermaid",
      lineNumber: 13
    });
  });

  it("纯文本文档不含可编辑围栏块时返回空数组", () => {
    expect(extractEditableBlocks("# 仅普通标题\n\n一段正文内容。")).toEqual([]);
  });

  it("准确统计中英混排字数、词数与行数", () => {
    const stats = computeMarkdownStats("# 标题 Hello\n\n第二行 world 123");
    expect(stats.lines).toBe(3);
    // "标"、"题"、"Hello"、"第"、"二"、"行"、"world"、"123" 共 8 个词元
    expect(stats.words).toBe(8);
    expect(stats.nonWhitespaceCharacters).toBeGreaterThan(0);
  });

  it("支持首行 UTF-8 BOM Front Matter、CommonMark 反引号围栏及拒绝单行多公式误合并", () => {
    const markdown = [
      "\uFEFF---",
      "title: BOM 文档",
      "---",
      "",
      "```bad`info",
      "not a fence body",
      "",
      "$$a$$ + $$b$$",
      "",
      "$$E = mc^2$$"
    ].join("\r\n");

    const blocks = extractEditableBlocks(markdown);
    expect(blocks.map((block) => block.kind)).toEqual(["front-matter", "math"]);
    expect(blocks[0]?.summary).toBe("BOM 文档");
    expect(blocks[1]?.body).toBe("E = mc^2");
  });
});
