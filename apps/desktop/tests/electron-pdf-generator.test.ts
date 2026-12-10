import {
  defaultExportConfig,
  type PagedDocumentPayload
} from "@tidaltolabs/markdown-document/config";
import { expect, it, vi } from "vitest";
import {
  PDF_RUNTIME_COMPLETE,
  PDF_RUNTIME_FAIL,
  PDF_RUNTIME_READY,
  PDF_RUNTIME_RENDER
} from "../src/channels.js";
import { ElectronPdfGenerator } from "../src/electron-pdf-generator.js";

const state = vi.hoisted(() => ({ calls: [] as string[], windows: 0, failRender: false }));

vi.mock("electron", async () => {
  const { EventEmitter } = await import("node:events");
  const ipcMain = new EventEmitter();

  class TestWindow {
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
      send: (channel: string, requestId: number, payload: PagedDocumentPayload) => {
        expect(channel).toBe(PDF_RUNTIME_RENDER);
        expect(this.visible).toBe(true);
        state.calls.push(`渲染 ${payload.exportConfig.echartsOutput}`);
        const event = { sender: this.webContents };
        if (state.failRender) {
          ipcMain.emit(PDF_RUNTIME_FAIL, event, requestId, "分页失败");
        } else {
          ipcMain.emit(PDF_RUNTIME_COMPLETE, event, requestId, {
            pageCount: 1, echartsErrors: [], mermaidErrors: []
          });
        }
      }
    };

    constructor() { state.windows += 1; }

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

    isDestroyed() { return this.destroyed; }
    destroy() { this.destroyed = true; }
  }

  return { BrowserWindow: TestWindow, ipcMain };
});

it("同一离屏窗口在每次渲染前激活，并在打印或渲染失败后隐藏", async () => {
  const generator = new ElectronPdfGenerator({ renderUrl: "file:///preview-frame.html", preloadPath: "pdf-preload.cjs" });
  const payload = (echartsOutput: "svg" | "png") => ({
    exportConfig: { ...defaultExportConfig, echartsOutput }
  }) as PagedDocumentPayload;

  try {
    await generator.generate(payload("svg"));
    await generator.generate(payload("png"));
    state.failRender = true;
    await expect(generator.generate(payload("svg"))).rejects.toThrow("分页失败");

    expect(state.windows).toBe(1);
    expect(state.calls).toEqual([
      "激活", "渲染 svg", "打印", "隐藏",
      "激活", "渲染 png", "打印", "隐藏",
      "激活", "渲染 svg", "隐藏"
    ]);
  } finally {
    await generator.close();
  }
});
