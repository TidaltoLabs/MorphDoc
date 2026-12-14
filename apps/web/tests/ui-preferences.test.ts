import { describe, expect, it, vi } from "vitest";
import {
  EDITOR_WIDTH_RATIO_STORAGE_KEY,
  UI_EFFECTS_STORAGE_KEY,
  UI_THEME_STORAGE_KEY,
  loadEditorWidthRatio,
  loadUiEffects,
  loadUiTheme,
  saveEditorWidthRatio,
  saveUiEffects,
  saveUiTheme
} from "../src/ui-preferences";

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    }
  };
}

describe("界面外观与特效偏好持久化", () => {
  it("读取并保存有效明暗主题，损坏值安全回退至 light", () => {
    const storage = createMemoryStorage();
    expect(loadUiTheme(storage)).toBe("light");

    saveUiTheme("dark", storage);
    expect(loadUiTheme(storage)).toBe("dark");

    const broken = createMemoryStorage({ [UI_THEME_STORAGE_KEY]: "invalid-mode" });
    expect(loadUiTheme(broken)).toBe("light");
  });

  it("读取并保存特效模式，未知值回退至硬件/系统默认探测结果", () => {
    const detectReduced = vi.fn(() => "reduced" as const);
    const storage = createMemoryStorage({ [UI_EFFECTS_STORAGE_KEY]: "corrupt" });
    expect(loadUiEffects(storage, detectReduced)).toBe("reduced");
    expect(detectReduced).toHaveBeenCalledTimes(1);

    saveUiEffects("liquid", storage);
    expect(loadUiEffects(storage, detectReduced)).toBe("liquid");
  });

  it("存储读写抛出异常时静默降级不崩溃", () => {
    const throwingStorage = {
      getItem: () => {
        throw new Error("QuotaExceededError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      }
    };

    expect(loadUiTheme(throwingStorage)).toBe("light");
    expect(loadUiEffects(throwingStorage, () => "reduced")).toBe("reduced");
    expect(loadEditorWidthRatio(throwingStorage)).toBe(0.42);
    expect(() => saveUiTheme("dark", throwingStorage)).not.toThrow();
    expect(() => saveUiEffects("liquid", throwingStorage)).not.toThrow();
    expect(() => saveEditorWidthRatio(0.5, throwingStorage)).not.toThrow();
  });

  it("读取并保存分栏编辑区宽度比例，越界值安全回退默认 0.42", () => {
    const storage = createMemoryStorage();
    expect(loadEditorWidthRatio(storage)).toBe(0.42);

    saveEditorWidthRatio(0.55, storage);
    expect(loadEditorWidthRatio(storage)).toBe(0.55);

    saveEditorWidthRatio(0.9, storage);
    expect(loadEditorWidthRatio(storage)).toBe(0.6);

    const broken = createMemoryStorage({
      [EDITOR_WIDTH_RATIO_STORAGE_KEY]: "0.85"
    });
    expect(loadEditorWidthRatio(broken)).toBe(0.42);
  });
});
