import { describe, expect, it, vi } from "vitest";
import {
  UI_EFFECTS_STORAGE_KEY,
  UI_THEME_STORAGE_KEY,
  loadUiEffects,
  loadUiTheme,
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
    expect(() => saveUiTheme("dark", throwingStorage)).not.toThrow();
    expect(() => saveUiEffects("liquid", throwingStorage)).not.toThrow();
  });
});
