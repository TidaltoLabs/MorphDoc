import { createContext, useContext, type ReactNode } from "react";

/** 支持的宿主平台形态。 */
export type HostPlatform = "web" | "macos" | "windows";

/** 产品外壳深浅色外观模式。 */
export type UiTheme = "light" | "dark";

/** 全局视觉特效模式：liquid（水滴液态玻璃）| reduced（零合成层省电降级）。 */
export type UiEffectsMode = "liquid" | "reduced";

/**
 * 依据系统偏好与运行硬件探测默认视觉特效模式。
 * 当系统开启减弱动画或 CPU 逻辑核心极少（<= 2）时默认返回 reduced。
 */
export function detectDefaultEffectsMode(): UiEffectsMode {
  if (typeof window !== "undefined") {
    const prefersReduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      return "reduced";
    }
  }
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.hardwareConcurrency === "number" &&
    navigator.hardwareConcurrency > 0 &&
    navigator.hardwareConcurrency <= 2
  ) {
    return "reduced";
  }
  return "liquid";
}

/** 宿主平台能力声明，用于让同构 UI 完全脱离底层全局对象判断。 */
export interface HostCapabilities {
  /** 当前运行的宿主平台 */
  platform: HostPlatform;
  /** 是否为 Electron 桌面端 */
  isDesktop: boolean;
  /** 是否使用融合标题栏（macOS hiddenInset / Windows 自定义标题栏） */
  hasIntegratedTitlebar: boolean;
  /** 主快捷键修饰符显示（⌘ 或 Ctrl） */
  shortcutModifier: "⌘" | "Ctrl";
  /** 是否支持另存为 */
  canSaveAs: boolean;
  /** 是否支持打开本地自定义主题目录并刷新主题 */
  canManageLocalThemes: boolean;
  /** 是否支持新建独立窗口 */
  canCreateNewWindow: boolean;
}

const hostCapabilitiesMap: Record<HostPlatform, HostCapabilities> = {
  web: {
    platform: "web",
    isDesktop: false,
    hasIntegratedTitlebar: false,
    shortcutModifier: "Ctrl",
    canSaveAs: false,
    canManageLocalThemes: false,
    canCreateNewWindow: false
  },
  macos: {
    platform: "macos",
    isDesktop: true,
    hasIntegratedTitlebar: true,
    shortcutModifier: "⌘",
    canSaveAs: true,
    canManageLocalThemes: true,
    canCreateNewWindow: true
  },
  windows: {
    platform: "windows",
    isDesktop: true,
    hasIntegratedTitlebar: true,
    shortcutModifier: "Ctrl",
    canSaveAs: true,
    canManageLocalThemes: true,
    canCreateNewWindow: true
  }
};

/**
 * 根据宿主平台返回对应的能力矩阵。
 *
 * @param platform 宿主平台标识
 * @returns 宿主能力对象
 */
export function getHostCapabilities(platform: HostPlatform): HostCapabilities {
  return hostCapabilitiesMap[platform];
}

/**
 * 将规范化快捷键（如 "Mod+S"、"Mod+Shift+S"）格式化为各端原生可读文本。
 *
 * @param shortcut 规范化快捷键描述符
 * @param platform 目标宿主平台
 * @returns 面向用户的快捷键文本
 */
export function formatShortcut(
  shortcut: string,
  platform: HostPlatform
): string {
  if (platform === "macos") {
    return shortcut
      .replace(/Mod\+/gu, "⌘")
      .replace(/Shift\+/gu, "⇧")
      .replace(/Alt\+/gu, "⌥");
  }
  return shortcut.replace(/Mod\+/gu, "Ctrl+");
}

const HostPlatformContext = createContext<HostCapabilities>(
  hostCapabilitiesMap.web
);

export interface HostPlatformProviderProps {
  platform: HostPlatform;
  children: ReactNode;
}

/**
 * 注入宿主平台能力的上下文容器。
 */
export function HostPlatformProvider({
  platform,
  children
}: HostPlatformProviderProps) {
  return (
    <HostPlatformContext.Provider value={getHostCapabilities(platform)}>
      {children}
    </HostPlatformContext.Provider>
  );
}

/**
 * 读取当前上下文中的宿主平台能力。
 *
 * @returns 宿主能力对象
 */
export function useHostCapabilities(): HostCapabilities {
  return useContext(HostPlatformContext);
}
