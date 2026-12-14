import type { ReactNode } from "react";

export interface KbdProps {
  children: ReactNode;
  className?: string;
}

/**
 * 等宽字体快捷键徽标。
 */
export function Kbd({ children, className = "" }: KbdProps) {
  return <kbd className={`md-ui-kbd ${className}`.trim()}>{children}</kbd>;
}
