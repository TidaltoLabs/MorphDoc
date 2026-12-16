import { describe, expect, it, vi } from "vitest";

const { mockExposeInMainWorld, mockSend, mockOn, mockRemoveListener } =
  vi.hoisted(() => ({
    mockExposeInMainWorld: vi.fn(),
    mockSend: vi.fn(),
    mockOn: vi.fn(),
    mockRemoveListener: vi.fn()
  }));

vi.mock("electron", () => ({
  contextBridge: {
    exposeInMainWorld: mockExposeInMainWorld
  },
  ipcRenderer: {
    send: mockSend,
    on: mockOn,
    removeListener: mockRemoveListener
  }
}));

import {
  PDF_RUNTIME_COMPLETE,
  PDF_RUNTIME_FAIL,
  PDF_RUNTIME_READY,
  PDF_RUNTIME_RENDER
} from "../src/channels.js";

describe("PDF 离屏渲染 preload 脚本", () => {
  it("向全局暴露 __morphDocDesktopPdf 并正确桥接就绪、渲染、完成与失败通道", async () => {
    await import("../src/pdf-preload.js");

    expect(mockExposeInMainWorld).toHaveBeenCalledTimes(1);
    const [globalName, api] = mockExposeInMainWorld.mock.calls[0] as [
      string,
      {
        ready: () => void;
        onRender: (
          listener: (requestId: number, payload: unknown) => void
        ) => () => void;
        complete: (requestId: number, result: unknown) => void;
        fail: (requestId: number, message: string) => void;
      }
    ];
    expect(globalName).toBe("__morphDocDesktopPdf");

    api.ready();
    expect(mockSend).toHaveBeenCalledWith(PDF_RUNTIME_READY);

    const listener = vi.fn();
    const unsubscribe = api.onRender(listener);
    expect(mockOn).toHaveBeenCalledWith(PDF_RUNTIME_RENDER, expect.any(Function));
    const registeredHandler = mockOn.mock.calls[0]![1] as (
      event: unknown,
      requestId: number,
      payload: unknown
    ) => void;
    registeredHandler({}, 42, { mock: true });
    expect(listener).toHaveBeenCalledWith(42, { mock: true });

    unsubscribe();
    expect(mockRemoveListener).toHaveBeenCalledWith(
      PDF_RUNTIME_RENDER,
      registeredHandler
    );

    api.complete(42, { pageCount: 3 });
    expect(mockSend).toHaveBeenCalledWith(PDF_RUNTIME_COMPLETE, 42, {
      pageCount: 3
    });

    api.fail(42, "渲染异常");
    expect(mockSend).toHaveBeenCalledWith(PDF_RUNTIME_FAIL, 42, "渲染异常");
  });
});
