import {
  detectDefaultEffectsMode,
  type UiEffectsMode,
  type UiTheme
} from "@tidaltolabs/morphdoc-ui";

export const UI_THEME_STORAGE_KEY = "morphdoc.ui-theme";
export const UI_EFFECTS_STORAGE_KEY = "morphdoc.ui-effects";
export const EDITOR_WIDTH_RATIO_STORAGE_KEY = "morphdoc.editor-width-ratio";

const DEFAULT_EDITOR_WIDTH_RATIO = 0.42;
const MIN_EDITOR_WIDTH_RATIO = 0.2;
const MAX_EDITOR_WIDTH_RATIO = 0.6;

type PreferenceStorage = Pick<Storage, "getItem" | "setItem">;

function getDefaultStorage(): PreferenceStorage | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/**
 * 读取产品外壳深浅色主题偏好；异常或损坏值统一回退至宣纸浅色。
 *
 * @param storage 可选存储实例（测试注入用）
 * @returns 外壳主题标识
 */
export function loadUiTheme(
  storage: PreferenceStorage | undefined = getDefaultStorage()
): UiTheme {
  if (!storage) {
    return "light";
  }
  try {
    const raw = storage.getItem(UI_THEME_STORAGE_KEY);
    return raw === "dark" || raw === "light" ? raw : "light";
  } catch {
    return "light";
  }
}

/**
 * 保存产品外壳深浅色主题偏好。
 *
 * @param theme 外壳主题标识
 * @param storage 可选存储实例
 */
export function saveUiTheme(
  theme: UiTheme,
  storage: PreferenceStorage | undefined = getDefaultStorage()
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(UI_THEME_STORAGE_KEY, theme);
  } catch {
    // 隐私模式或存储受限时保持内存态生效。
  }
}

/**
 * 读取全局液态玻璃特效偏好；未持久化时按硬件核数与系统减弱动画偏好自动判定。
 *
 * @param storage 可选存储实例
 * @param detectFallback 可选自动探测回退函数
 * @returns 视觉特效模式
 */
export function loadUiEffects(
  storage: PreferenceStorage | undefined = getDefaultStorage(),
  detectFallback: () => UiEffectsMode = detectDefaultEffectsMode
): UiEffectsMode {
  if (!storage) {
    return detectFallback();
  }
  try {
    const raw = storage.getItem(UI_EFFECTS_STORAGE_KEY);
    if (raw === "liquid" || raw === "reduced") {
      return raw;
    }
    return detectFallback();
  } catch {
    return detectFallback();
  }
}

/**
 * 保存全局液态玻璃特效偏好。
 *
 * @param effects 视觉特效模式
 * @param storage 可选存储实例
 */
export function saveUiEffects(
  effects: UiEffectsMode,
  storage: PreferenceStorage | undefined = getDefaultStorage()
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(UI_EFFECTS_STORAGE_KEY, effects);
  } catch {
    // 存储不可用时忽略，避免中断用户切换操作。
  }
}

/**
 * 读取双栏编辑区宽度比例；非法或超出 [0.2, 0.6] 范围时回退默认 0.42，确保预览区至少保留 40%。
 */
export function loadEditorWidthRatio(
  storage: PreferenceStorage | undefined = getDefaultStorage()
): number {
  if (!storage) {
    return DEFAULT_EDITOR_WIDTH_RATIO;
  }
  try {
    const raw = storage.getItem(EDITOR_WIDTH_RATIO_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_EDITOR_WIDTH_RATIO;
    }
    const parsed = Number(raw);
    if (
      !Number.isFinite(parsed) ||
      parsed < MIN_EDITOR_WIDTH_RATIO ||
      parsed > MAX_EDITOR_WIDTH_RATIO
    ) {
      return DEFAULT_EDITOR_WIDTH_RATIO;
    }
    return parsed;
  } catch {
    return DEFAULT_EDITOR_WIDTH_RATIO;
  }
}

/**
 * 保存双栏编辑区宽度比例（自动夹紧在 [0.2, 0.6]）。
 */
export function saveEditorWidthRatio(
  ratio: number,
  storage: PreferenceStorage | undefined = getDefaultStorage()
): void {
  if (!storage || !Number.isFinite(ratio)) {
    return;
  }
  const clamped = Math.max(
    MIN_EDITOR_WIDTH_RATIO,
    Math.min(MAX_EDITOR_WIDTH_RATIO, Number(ratio.toFixed(4)))
  );
  try {
    storage.setItem(EDITOR_WIDTH_RATIO_STORAGE_KEY, String(clamped));
  } catch {
    // 存储受限时忽略异常。
  }
}
