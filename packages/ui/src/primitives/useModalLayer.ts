import { useEffect, useId, useRef } from "react";

/** 全局有序模态层栈（末尾即为当前最顶层） */
const modalLayerStack: string[] = [];

export interface UseModalLayerOptions {
  /** 当前层是否处于开启态 */
  open: boolean;
  /** 可选：自定义层标识（未传时自动使用 React useId） */
  layerId?: string | undefined;
  /** 按下 Escape 时的回调（仅栈顶层且非 IME 组合输入时触发） */
  onEscape?: (() => void) | undefined;
  /** 按下 Ctrl/⌘ + Enter 时的回调（仅栈顶层且非 IME 组合输入时触发） */
  onModEnter?: (() => void) | undefined;
  /** 是否允许响应全局键盘快捷键（默认 true） */
  enabled?: boolean | undefined;
}

/**
 * 判断当前 layerId 是否处于全局模态栈最顶层。
 */
export function isTopModalLayer(layerId: string): boolean {
  return (
    modalLayerStack.length > 0 &&
    modalLayerStack[modalLayerStack.length - 1] === layerId
  );
}

/**
 * 统一受控模态栈管理 Hook：
 * - 多重弹窗或悬浮面板叠加时（如工作室 + 导出弹窗 + 悬浮大纲），仅最顶层消费 Escape / Mod+Enter；
 * - 自动忽略中文 IME 组合键（event.isComposing），且通过 ref 持有最新回调避免高频重绑监听。
 */
export function useModalLayer({
  open,
  layerId,
  onEscape,
  onModEnter,
  enabled = true
}: UseModalLayerOptions): { layerId: string } {
  const autoId = useId();
  const resolvedId = layerId ?? autoId;

  const onEscapeRef = useRef(onEscape);
  const onModEnterRef = useRef(onModEnter);
  const enabledRef = useRef(enabled);
  onEscapeRef.current = onEscape;
  onModEnterRef.current = onModEnter;
  enabledRef.current = enabled;

  useEffect(() => {
    if (!open || typeof window === "undefined") {
      return;
    }

    const existingIndex = modalLayerStack.indexOf(resolvedId);
    if (existingIndex >= 0) {
      modalLayerStack.splice(existingIndex, 1);
    }
    modalLayerStack.push(resolvedId);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || !enabledRef.current || !isTopModalLayer(resolvedId)) {
        return;
      }

      if (event.key === "Escape" && onEscapeRef.current) {
        event.preventDefault();
        event.stopPropagation();
        onEscapeRef.current();
        return;
      }

      if (
        (event.metaKey || event.ctrlKey) &&
        event.key === "Enter" &&
        onModEnterRef.current
      ) {
        event.preventDefault();
        event.stopPropagation();
        onModEnterRef.current();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      const index = modalLayerStack.indexOf(resolvedId);
      if (index >= 0) {
        modalLayerStack.splice(index, 1);
      }
    };
  }, [open, resolvedId]);

  return { layerId: resolvedId };
}
