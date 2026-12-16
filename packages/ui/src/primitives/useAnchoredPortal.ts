import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  type RefObject
} from "react";

export interface UseAnchoredPortalOptions {
  /** 浮层是否处于开启态 */
  open: boolean;
  /** 用于就近定位 `.md-ui-root` 宿主容器的参考节点（可传浮层或触发器节点） */
  hostAnchorRef?: RefObject<HTMLElement | null> | undefined;
  /** 触发关闭的回调（当外部点击、滚动、失焦或视口尺寸变化时触发） */
  onClose?: (() => void) | undefined;
  /** 是否在外部点击时关闭（默认 true） */
  closeOnOutsidePointer?: boolean | undefined;
  /** 是否在任意滚动事件时关闭（默认 false） */
  closeOnScroll?: boolean | undefined;
  /** 是否在窗口 resize / blur 时关闭（默认 false） */
  closeOnWindowBlurOrResize?: boolean | undefined;
  /** 可选：需要排除“外部点击”判定的附加 DOM 节点列表 */
  ignoreOutsideRefs?: ReadonlyArray<RefObject<HTMLElement | null>> | undefined;
  /** 可选：坐标重算回调（传入 `computePosition` 时，打开后及 resize/scroll 会同步调用） */
  onReposition?: (() => void) | undefined;
}

/**
 * 通用浮层 Portal 与视口生命周期 Hook：
 * - 就近挂载到 `.md-ui-root` 保证深浅双套令牌与降级态严格隔离继承；
 * - 统一管理外部点击、滚动、resize/blur 自动关闭与位置校准。
 */
export function useAnchoredPortal({
  open,
  hostAnchorRef,
  onClose,
  closeOnOutsidePointer = true,
  closeOnScroll = false,
  closeOnWindowBlurOrResize = false,
  ignoreOutsideRefs = [],
  onReposition
}: UseAnchoredPortalOptions): {
  portalHost: HTMLElement | null;
  resolveHostFromElement: (element: HTMLElement | null) => HTMLElement | null;
} {
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null);

  const resolveHostFromElement = useCallback((element: HTMLElement | null) => {
    if (!element) {
      return null;
    }
    return element.closest<HTMLElement>(".md-ui-root") ?? null;
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setPortalHost(null);
      return;
    }
    const nextHost =
      resolveHostFromElement(hostAnchorRef?.current ?? null) ??
      (typeof document !== "undefined"
        ? document.querySelector<HTMLElement>(".md-ui-root")
        : null);
    setPortalHost(nextHost);
  }, [open, hostAnchorRef, resolveHostFromElement]);

  useLayoutEffect(() => {
    if (!open || !onReposition || typeof window === "undefined") {
      return;
    }
    onReposition();
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, { capture: true });
    return () => {
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, { capture: true });
    };
  }, [open, onReposition, portalHost]);

  useEffect(() => {
    if (!open || typeof window === "undefined") {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!closeOnOutsidePointer || !onClose) {
        return;
      }
      if (!(event.target instanceof Node)) {
        onClose();
        return;
      }
      const insideAny = ignoreOutsideRefs.some((ref) =>
        Boolean(ref.current?.contains(event.target as Node))
      );
      if (!insideAny) {
        onClose();
      }
    };

    const handleScroll = () => {
      if (closeOnScroll && onClose) {
        onClose();
      }
    };

    const handleWindowEvent = () => {
      if (closeOnWindowBlurOrResize && onClose) {
        onClose();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    if (closeOnScroll) {
      window.addEventListener("scroll", handleScroll, true);
    }
    if (closeOnWindowBlurOrResize) {
      window.addEventListener("resize", handleWindowEvent);
      window.addEventListener("blur", handleWindowEvent);
    }

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      if (closeOnScroll) {
        window.removeEventListener("scroll", handleScroll, true);
      }
      if (closeOnWindowBlurOrResize) {
        window.removeEventListener("resize", handleWindowEvent);
        window.removeEventListener("blur", handleWindowEvent);
      }
    };
  }, [
    open,
    onClose,
    closeOnOutsidePointer,
    closeOnScroll,
    closeOnWindowBlurOrResize,
    ignoreOutsideRefs
  ]);

  return { portalHost, resolveHostFromElement };
}
