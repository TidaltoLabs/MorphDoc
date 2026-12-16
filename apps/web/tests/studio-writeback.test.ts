import { describe, expect, it } from "vitest";
import { createEmptyFrontMatterForm } from "@tidaltolabs/morphdoc-ui";
import { extractEditableBlocks } from "../src/markdown-fences";
import {
  findEditableBlockAtOffset,
  formatStudioApplySnippet,
  resolveStudioWritebackEdit
} from "../src/studio-writeback";

describe("可视化工作室源码定位与单一事实源写回", () => {
  it("按类型格式化 Front Matter、Mermaid、ECharts 与行内/块级公式片段", () => {
    const emptyForm = createEmptyFrontMatterForm("standard");
    expect(
      formatStudioApplySnippet({
        kind: "front-matter",
        code: "title: 示例文档",
        frontMatter: emptyForm,
        mermaidLayout: "elk",
        echartsTheme: "light",
        mathMode: "block"
      })
    ).toBe("---\ntitle: 示例文档\n---");

    expect(
      formatStudioApplySnippet({
        kind: "mermaid",
        code: "flowchart LR\n  A --> B\n",
        frontMatter: emptyForm,
        mermaidLayout: "elk",
        echartsTheme: "light",
        mathMode: "block"
      })
    ).toBe("```mermaid\nflowchart LR\n  A --> B\n```");

    expect(
      formatStudioApplySnippet({
        kind: "math",
        code: "E = mc^2",
        frontMatter: emptyForm,
        mermaidLayout: "elk",
        echartsTheme: "light",
        mathMode: "inline"
      })
    ).toBe("$E = mc^2$");
  });

  it("支持命中并替换已有 Front Matter 或图表围栏，也可在文档顶部/光标处新插", () => {
    const markdown = [
      "---",
      "title: 旧标题",
      "---",
      "",
      "# 正文",
      "",
      "```mermaid",
      "flowchart LR",
      "  A --> B",
      "```"
    ].join("\n");
    const blocks = extractEditableBlocks(markdown);
    const fmBlock = findEditableBlockAtOffset(blocks, 40, "front-matter");
    expect(fmBlock?.kind).toBe("front-matter");

    const emptyForm = createEmptyFrontMatterForm("standard");
    const clearEdit = resolveStudioWritebackEdit(
      markdown,
      {
        kind: "front-matter",
        code: "   ",
        frontMatter: emptyForm,
        mermaidLayout: "elk",
        echartsTheme: "light",
        mathMode: "block"
      },
      fmBlock ?? null,
      { from: 0, to: 0 }
    );
    expect(clearEdit.insert).toBe("");
    const clearedDoc =
      markdown.slice(0, clearEdit.from) + markdown.slice(clearEdit.to);
    expect(clearedDoc.startsWith("# 正文")).toBe(true);

    const mermaidBlock = findEditableBlockAtOffset(
      blocks,
      markdown.indexOf("A --> B"),
      "mermaid"
    );
    expect(mermaidBlock?.kind).toBe("mermaid");
    const updateEdit = resolveStudioWritebackEdit(
      markdown,
      {
        kind: "mermaid",
        code: "sequenceDiagram\n  Alice->>Bob: Hi",
        frontMatter: emptyForm,
        mermaidLayout: "dagre",
        echartsTheme: "light",
        mathMode: "block"
      },
      mermaidBlock ?? null,
      { from: 0, to: 0 }
    );
    const updatedDoc =
      markdown.slice(0, updateEdit.from) +
      updateEdit.insert +
      markdown.slice(updateEdit.to);
    expect(updatedDoc).toContain("sequenceDiagram");
    expect(updatedDoc).not.toContain("A --> B");

    const plainDoc = "# 正文段落";
    const insertECharts = resolveStudioWritebackEdit(
      plainDoc,
      {
        kind: "echarts",
        code: "version: 1\noption: {}",
        frontMatter: emptyForm,
        mermaidLayout: "elk",
        echartsTheme: "light",
        mathMode: "block"
      },
      null,
      { from: plainDoc.length, to: plainDoc.length }
    );
    expect(
      plainDoc.slice(0, insertECharts.from) +
        insertECharts.insert +
        plainDoc.slice(insertECharts.to)
    ).toBe("# 正文段落\n\n```echarts\nversion: 1\noption: {}\n```");

    // CRLF 文档前后端换行识别不再重复插入额外空行
    const crlfDoc = "正文上方\r\n\r\n正文下方";
    const crlfInsert = resolveStudioWritebackEdit(
      crlfDoc,
      {
        kind: "math",
        code: "x^2 + y^2 = 1",
        frontMatter: emptyForm,
        mermaidLayout: "elk",
        echartsTheme: "light",
        mathMode: "block"
      },
      null,
      { from: crlfDoc.indexOf("\r\n\r\n") + 4, to: crlfDoc.indexOf("\r\n\r\n") + 4 }
    );
    expect(crlfInsert.insert).toBe("$$\nx^2 + y^2 = 1\n$$\n\n");
  });
});
