import {
  defaultExportConfig,
  type PagedDocumentPayload
} from "@tidaltolabs/markdown-document/config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  PDF_RUNTIME_COMPLETE,
  PDF_RUNTIME_FAIL,
  PDF_RUNTIME_READY,
  PDF_RUNTIME_RENDER
} from "../src/channels.js";
import {
  ElectronPdfGenerator,
  normalizeElectronPrintError
} from "../src/electron-pdf-generator.js";

const state = vi.hoisted(() => ({
  calls: [] as string[],
  windows: 0,
  failRender: false,
  printOutcome: { success: true, failureReason: "" },
  lastPrintOptions: undefined as Record<string, unknown> | undefined
}));

vi.mock("electron", async () => {
  const { EventEmitter } = await import("node:events");
  const ipcMain = new EventEmitter();

  class TestWindow extends EventEmitter {
    private visible = false;
    private destroyed = false;

    readonly webContents = {
      setWindowOpenHandler() {},
      on() {},
      setZoomFactor() {},
      session: { webRequest: { onBeforeRequest() {} } },
      async executeJavaScript() {},
      async printToPDF() {
        state.calls.push("打印");
        return Buffer.from("%PDF-");
      },
      print: (
        options: Record<string, unknown>,
        callback?: (success: boolean, failureReason: string) => void
      ) => {
        state.lastPrintOptions = options;
        state.calls.push("系统打印");
        callback?.(
          state.printOutcome.success,
          state.printOutcome.failureReason
        );
      },
      send: (channel: string, requestId: number, payload: PagedDocumentPayload) => {
        expect(channel).toBe(PDF_RUNTIME_RENDER);
        expect(this.visible).toBe(true);
        state.calls.push(`渲染 ${payload.exportConfig.echartsOutput}`);
        const event = { sender: this.webContents };
        if (state.failRender) {
          ipcMain.emit(PDF_RUNTIME_FAIL, event, requestId, "分页失败");
        } else {
          ipcMain.emit(PDF_RUNTIME_COMPLETE, event, requestId, {
            pageCount: 2,
            echartsErrors: [],
            mermaidErrors: []
          });
        }
      }
    };

    constructor() {
      super();
      state.windows += 1;
    }

    async loadURL() {
      ipcMain.emit(PDF_RUNTIME_READY, { sender: this.webContents });
    }

    showInactive() {
      this.visible = true;
      state.calls.push("激活");
    }

    hide() {
      this.visible = false;
      state.calls.push("隐藏");
    }

    isDestroyed() {
      return this.destroyed;
    }

    destroy() {
      this.destroyed = true;
      this.emit("closed");
    }
  }

  return { BrowserWindow: TestWindow, ipcMain };
});

describe("ElectronPdfGenerator 离屏 PDF 生成与直连打印", () => {
  beforeEach(() => {
    state.calls = [];
    state.windows = 0;
    state.failRender = false;
    state.printOutcome = { success: true, failureReason: "" };
    state.lastPrintOptions = undefined;
  });

  it("同一离屏窗口在每次渲染前激活，并在打印或渲染失败后隐藏", async () => {
    const generator = new ElectronPdfGenerator({
      renderUrl: "file:///preview-frame.html",
      preloadPath: "pdf-preload.cjs"
    });
    const payload = (echartsOutput: "svg" | "png") =>
      ({
        exportConfig: { ...defaultExportConfig, echartsOutput }
      }) as PagedDocumentPayload;

    try {
      await generator.generate(payload("svg"));
      await generator.generate(payload("png"));
      state.failRender = true;
      await expect(generator.generate(payload("svg"))).rejects.toThrow("分页失败");

      expect(state.windows).toBe(1);
      expect(state.calls).toEqual([
        "激活",
        "渲染 svg",
        "打印",
        "隐藏",
        "激活",
        "渲染 png",
        "打印",
        "隐藏",
        "激活",
        "渲染 svg",
        "隐藏"
      ]);
    } finally {
      await generator.close();
    }
  });

  it("直连打印复用 target=pdf 会话，支持成功、用户取消与失败恢复隐藏", async () => {
    const generator = new ElectronPdfGenerator({
      renderUrl: "file:///preview-frame.html",
      preloadPath: "pdf-preload.cjs"
    });
    const landscapePayload = {
      exportConfig: {
        ...defaultExportConfig,
        paper: {
          ...defaultExportConfig.paper,
          format: "Letter" as const,
          orientation: "landscape" as const
        }
      }
    } as PagedDocumentPayload;

    try {
      const successResult = await generator.print(landscapePayload);
      expect(successResult).toEqual({
        printed: true,
        pageCount: 2,
        echartsErrors: [],
        mermaidErrors: []
      });
      expect(state.lastPrintOptions).toEqual({
        silent: false,
        printBackground: true,
        landscape: true,
        pageSize: "Letter",
        margins: { marginType: "none" }
      });

      // 用户在系统打印面板取消不抛错，返回 printed: false
      state.printOutcome = { success: false, failureReason: "cancelled" };
      const cancelledResult = await generator.print(landscapePayload);
      expect(cancelledResult.printed).toBe(false);

      // 真实打印机错误应向上抛出清晰异常并仍隐藏离屏窗口
      state.printOutcome = {
        success: false,
        failureReason: "printer unavailable"
      };
      await expect(generator.print(landscapePayload)).rejects.toThrow(
        "桌面打印失败：printer unavailable"
      );

      expect(state.calls).toEqual([
        "激活",
        "渲染 svg",
        "系统打印",
        "隐藏",
        "激活",
        "渲染 svg",
        "系统打印",
        "隐藏",
        "激活",
        "渲染 svg",
        "系统打印",
        "隐藏"
      ]);
    } finally {
      await generator.close();
    }

    await expect(generator.print(landscapePayload)).rejects.toThrow(
      "桌面 PDF 引擎已关闭"
    );
  });

  it("支持传入打印机设备、份数、页码范围、色彩与双面模式，并清洗无打印机错误文案", async () => {
    const generator = new ElectronPdfGenerator({
      renderUrl: "file:///preview-frame.html",
      preloadPath: "pdf-preload.cjs"
    });
    const payload = {
      exportConfig: { ...defaultExportConfig }
    } as PagedDocumentPayload;

    try {
      await generator.print(payload, {
        deviceName: "HP_LaserJet_M404dn",
        copies: 3,
        collate: true,
        pageRanges: [{ from: 0, to: 1 }],
        color: false,
        duplexMode: "longEdge"
      });
      expect(state.lastPrintOptions).toEqual({
        silent: true,
        deviceName: "HP_LaserJet_M404dn",
        copies: 3,
        collate: true,
        pageRanges: [{ from: 0, to: 1 }],
        color: false,
        duplexMode: "longEdge",
        printBackground: true,
        landscape: false,
        pageSize: "A4",
        margins: { marginType: "none" }
      });

      state.printOutcome = {
        success: false,
        failureReason: "No printers available on the network"
      };
      await expect(generator.print(payload)).rejects.toThrow(
        "当前系统未检测到可用打印机"
      );
    } finally {
      await generator.close();
    }

    expect(
      normalizeElectronPrintError(
        "Error invoking remote method 'morphdoc:desktop:print-document': Error: 桌面打印失败：No printers available on the network"
      )
    ).toContain("当前系统未检测到可用打印机");
    expect(
      normalizeElectronPrintError(
        "Error invoking remote method 'morphdoc:desktop:print-document': Error: Invalid printer"
      )
    ).toContain("未找到所选打印机");
  });
});
