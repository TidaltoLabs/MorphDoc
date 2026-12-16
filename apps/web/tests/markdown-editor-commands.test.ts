// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import {
  createMarkdownCodeBlock,
  createMarkdownImage,
  createMarkdownLink,
  createMarkdownTable,
  getActiveToolbarState,
  replaceDocumentRange,
  scrollEditorToLine,
  setMarkdownHeading,
  toggleMarkdownLinePrefix,
  wrapMarkdownSelection
} from "../src/markdown-editor-commands";

describe("Markdown 编辑器命令", () => {
  it("包装、取消包装文本并保持内容选区", () => {
    expect(wrapMarkdownSelection("正文", "**")).toEqual({
      insert: "**正文**",
      selectionFrom: 2,
      selectionTo: 4
    });
    expect(wrapMarkdownSelection("**正文**", "**")).toEqual({
      insert: "正文",
      selectionFrom: 0,
      selectionTo: 2
    });
    expect(
      wrapMarkdownSelection("", "`", "`", "code")
    ).toEqual({
      insert: "`code`",
      selectionFrom: 1,
      selectionTo: 5
    });
  });

  it("切换引用和无序列表前缀", () => {
    expect(toggleMarkdownLinePrefix("甲\n乙", "quote")).toBe(
      "> 甲\n> 乙"
    );
    expect(
      toggleMarkdownLinePrefix("> 甲\n> 乙", "quote")
    ).toBe("甲\n乙");
    expect(
      toggleMarkdownLinePrefix("1. 甲\n2. 乙", "unordered-list")
    ).toBe("- 甲\n- 乙");
  });

  it("为选中的多行生成连续有序列表并保留空行", () => {
    expect(
      toggleMarkdownLinePrefix(
        "第一项\n\n第二项\n第三项",
        "ordered-list"
      )
    ).toBe("1. 第一项\n\n2. 第二项\n3. 第三项");
  });

  it("为选中的多行生成无序列表和任务列表", () => {
    expect(
      toggleMarkdownLinePrefix(
        "第一项\n第二项\n第三项",
        "unordered-list"
      )
    ).toBe("- 第一项\n- 第二项\n- 第三项");
    expect(
      toggleMarkdownLinePrefix(
        "第一项\n第二项\n第三项",
        "task-list"
      )
    ).toBe("- [ ] 第一项\n- [ ] 第二项\n- [ ] 第三项");
  });

  it("设置标题时替换现有标题级别并支持 level=0 恢复正文", () => {
    expect(setMarkdownHeading("## 标题\n正文", 3)).toBe(
      "### 标题\n### 正文"
    );
    expect(setMarkdownHeading("### 标题", 1)).toBe("# 标题");
    expect(setMarkdownHeading("### 标题\n## 副标题", 0)).toBe(
      "标题\n副标题"
    );
  });

  it("构造独立围栏代码块并支持再次点击拆包", () => {
    expect(createMarkdownCodeBlock("")).toEqual({
      insert: "```\n代码\n```",
      selectionFrom: 4,
      selectionTo: 6
    });
    expect(createMarkdownCodeBlock("const a = 1;")).toEqual({
      insert: "```\nconst a = 1;\n```",
      selectionFrom: 4,
      selectionTo: 16
    });
    expect(createMarkdownCodeBlock("```ts\nconst a = 1;\n```")).toEqual({
      insert: "const a = 1;",
      selectionFrom: 0,
      selectionTo: 12
    });
  });

  it("生成指定列数和总行数的 Markdown 表格", () => {
    expect(createMarkdownTable(3, 4)).toEqual({
      insert:
        "| 列 1 | 列 2 | 列 3 |\n" +
        "| --- | --- | --- |\n" +
        "| 内容 | 内容 | 内容 |\n" +
        "| 内容 | 内容 | 内容 |\n" +
        "| 内容 | 内容 | 内容 |",
      selectionFrom: 2,
      selectionTo: 5
    });
    expect(() => createMarkdownTable(0, 2)).toThrow(RangeError);
    expect(() => createMarkdownTable(3, 11)).toThrow(RangeError);
  });

  it("构造链接与图片语法并定位 URL 选区", () => {
    expect(createMarkdownLink("墨呈官网")).toEqual({
      insert: "[墨呈官网](https://example.com)",
      selectionFrom: 7,
      selectionTo: 26
    });
    expect(createMarkdownLink("https://morphdoc.local")).toEqual({
      insert: "[链接描述](https://morphdoc.local)",
      selectionFrom: 1,
      selectionTo: 5
    });
    expect(createMarkdownImage("架构图")).toEqual({
      insert: "![架构图](./assets/image.png)",
      selectionFrom: 7,
      selectionTo: 25
    });
  });

  it("在 CodeMirror 视图中支持按行跳转、区间替换及激活状态提取", () => {
    const view = new EditorView({
      state: EditorState.create({
        doc: "# 标题\n> 引用段落\n正文",
        selection: { anchor: 6 }
      })
    });

    expect(getActiveToolbarState(view)).toEqual({
      headingCommandId: "heading-0",
      activeCommands: {
        quote: true,
        "task-list": false,
        "unordered-list": false,
        "ordered-list": false
      }
    });

    scrollEditorToLine(view, 3);
    expect(view.state.doc.lineAt(view.state.selection.main.head).number).toBe(3);

    replaceDocumentRange(view, 0, 4, "## 新标题");
    expect(view.state.doc.toString()).toBe("## 新标题\n> 引用段落\n正文");
    view.destroy();
  });
});
