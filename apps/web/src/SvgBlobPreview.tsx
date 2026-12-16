import { useEffect, useState } from "react";

export interface SvgBlobPreviewProps {
  /** 待隔离渲染的 SVG 源码文本 */
  svg: string;
  /** 图像无障碍替代描述 */
  alt: string;
  /** 可选自定义类名 */
  className?: string | undefined;
}

/**
 * 通过 `Blob + URL.createObjectURL + <img>` 隔离渲染 SVG 源码：
 * 彻底阻断 SVG 内联 `<style>`、`<foreignObject>` 或脚本注入污染宿主文档 DOM/CSS，
 * 同时避免多份图表 SVG `<defs>` ID 冲突。
 */
export function SvgBlobPreview({ svg, alt, className }: SvgBlobPreviewProps) {
  const [src, setSrc] = useState<string>("");

  useEffect(() => {
    if (!svg.trim()) {
      setSrc("");
      return;
    }

    if (typeof URL.createObjectURL === "function") {
      const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      const objectUrl = URL.createObjectURL(blob);
      setSrc(objectUrl);
      return () => {
        URL.revokeObjectURL(objectUrl);
      };
    }

    const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    setSrc(encoded);
    return undefined;
  }, [svg]);

  if (!src) {
    return null;
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      draggable={false}
    />
  );
}
