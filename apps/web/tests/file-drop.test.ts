import { describe, expect, it } from "vitest";
import {
  cleanDesktopIpcError,
  formatUnsupportedDropDetail,
  hasDraggedFiles,
  isMarkdownFileName,
  pickDroppedMarkdownFile
} from "../src/file-drop";

describe("文件拖拽与桌面端错误文本辅助函数", () => {
  it("仅识别 .md 与 .markdown 扩展名（不区分大小写）", () => {
    expect(isMarkdownFileName("README.md")).toBe(true);
    expect(isMarkdownFileName("notes.MARKDOWN")).toBe(true);
    expect(isMarkdownFileName("report.pdf")).toBe(false);
    expect(isMarkdownFileName("plain.txt")).toBe(false);
  });

  it("检测拖拽载荷中的文件类型并准确挑选合法 Markdown 文件及格式化不支持提示", () => {
    expect(hasDraggedFiles(null)).toBe(false);
    expect(
      hasDraggedFiles({
        types: ["text/plain"],
        files: [] as unknown as FileList
      })
    ).toBe(false);
    expect(
      hasDraggedFiles({
        types: ["Files"],
        files: [] as unknown as FileList
      })
    ).toBe(true);

    const png = new File(["png"], "pic.png", { type: "image/png" });
    const md = new File(["# hi"], "hello.md", { type: "text/markdown" });
    expect(pickDroppedMarkdownFile([png, md])).toEqual({
      file: md,
      rejectedCount: 1,
      rejectedNames: ["pic.png"]
    });
    expect(pickDroppedMarkdownFile([png])).toEqual({
      rejectedCount: 1,
      rejectedNames: ["pic.png"]
    });
    expect(pickDroppedMarkdownFile([])).toEqual({
      rejectedCount: 0,
      rejectedNames: []
    });

    expect(formatUnsupportedDropDetail(["pic.png"])).toBe(
      "「pic.png」不是 Markdown 文件，仅支持拖入 .md 或 .markdown 文档"
    );
    expect(formatUnsupportedDropDetail(["pic.png", "a.pdf"])).toBe(
      "「pic.png」等 2 个文件不受支持，仅支持拖入 .md 或 .markdown 文档"
    );
    expect(formatUnsupportedDropDetail([])).toBe(
      "仅支持拖入打开 .md 或 .markdown 文档"
    );
  });

  it("cleanDesktopIpcError 剥离 Electron IPC 英文包装前缀并回退默认提示", () => {
    expect(
      cleanDesktopIpcError(
        new Error(
          "Error invoking remote method 'morphdoc:desktop:print-document': Error: 当前系统未检测到可用打印机"
        ),
        "打印失败"
      )
    ).toBe("当前系统未检测到可用打印机");

    expect(cleanDesktopIpcError("", "默认失败")).toBe("默认失败");
  });
});
