/** 桌面端支持的操作系统平台标识。 */
export type DesktopPlatform = "darwin" | "win32" | "linux";

/** 支持最小化/最大化切换校验的最小窗口接口。 */
export interface MaximizableWindowTarget {
  isDestroyed(): boolean;
  isMaximized(): boolean;
  maximize(): void;
  unmaximize(): void;
}

/**
 * 将 Node 运行时平台标识规范化为桌面宿主平台常量。
 *
 * @param platform 当前进程平台
 * @returns 桌面宿主平台枚举
 */
export function resolveDesktopPlatform(
  platform: NodeJS.Platform
): DesktopPlatform {
  if (platform === "darwin" || platform === "win32") {
    return platform;
  }
  return "linux";
}

/**
 * 根据操作系统返回 Electron BrowserWindow 融合标题栏选项。
 * - macOS：启用 hiddenInset，复用系统原生红绿灯并预留顶部拖拽区；
 * - Windows：启用 hidden 保留原生 DWM 边框，由前端绘制右置窗口控件；
 * - Linux：保持原生系统窗口边框。
 *
 * @param platform 当前进程平台
 * @returns BrowserWindow 标题栏配置碎片
 */
export function getIntegratedTitlebarWindowOptions(
  platform: NodeJS.Platform
) {
  if (platform === "darwin") {
    return {
      titleBarStyle: "hiddenInset" as const,
      trafficLightPosition: { x: 14, y: 14 }
    };
  }
  if (platform === "win32") {
    return {
      titleBarStyle: "hidden" as const
    };
  }
  return {};
}

/**
 * 安全切换窗口最大化/还原状态。
 *
 * @param target 目标窗口对象
 * @returns 切换后的最大化状态（已销毁时返回 false）
 */
export function toggleWindowMaximize(target: MaximizableWindowTarget): boolean {
  if (target.isDestroyed()) {
    return false;
  }
  if (target.isMaximized()) {
    target.unmaximize();
  } else {
    target.maximize();
  }
  return target.isMaximized();
}
