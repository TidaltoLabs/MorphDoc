import { useCallback, useRef, useState } from "react";
import type { MarkdownImageResource } from "../application-backend";
import {
  MAXIMUM_DOCUMENT_IMAGE_COUNT,
  MAXIMUM_PASTED_IMAGE_BYTES,
  createPastedImagePath,
  readImageFileAsBase64
} from "../media-export";

export interface UsePastedImageResourcesOptions {
  documentKind: "sample" | "new" | "file";
  onSetStatus: (status: string) => void;
  onShowErrorToast: (title: string, detail: string) => void;
}

const MAXIMUM_TOTAL_RESOURCE_BYTES = 15 * 1024 * 1024;

/**
 * 剪贴板粘贴图片资源管理 Hook（受控大小、数量上限，且未保存的新建文档跳过 Desktop 落盘）。
 */
export function usePastedImageResources(
  options: UsePastedImageResourcesOptions
) {
  const [pastedResources, setPastedResources] = useState<
    MarkdownImageResource[]
  >([]);
  const pastedResourcesRef = useRef<MarkdownImageResource[]>([]);
  const pastedBytesTotalRef = useRef(0);

  pastedResourcesRef.current = pastedResources;
  pastedBytesTotalRef.current = pastedResources.reduce(
    (sum, item) => sum + Math.floor((item.data.length * 3) / 4),
    0
  );

  const optionsRef = useRef(options);
  optionsRef.current = options;

  const clearPastedResources = useCallback(() => {
    setPastedResources([]);
  }, []);

  const handlePasteImage = useCallback(
    async (file: File): Promise<string | undefined> => {
      const { documentKind, onSetStatus, onShowErrorToast } =
        optionsRef.current;

      try {
        if (
          pastedResourcesRef.current.length >= MAXIMUM_DOCUMENT_IMAGE_COUNT
        ) {
          throw new Error(
            `单文档最多粘贴 ${MAXIMUM_DOCUMENT_IMAGE_COUNT} 张内嵌图片`
          );
        }
        if (file.size > MAXIMUM_PASTED_IMAGE_BYTES) {
          throw new Error("单张粘贴图片不能超过 8 MB");
        }
        if (
          pastedBytesTotalRef.current + file.size >
          MAXIMUM_TOTAL_RESOURCE_BYTES
        ) {
          throw new Error("当前文档粘贴图片总大小已接近 15 MB 上限");
        }

        const decoded = await readImageFileAsBase64(file);
        const existingPaths = new Set(
          pastedResourcesRef.current.map((item) => item.path)
        );
        const fallbackRelative = createPastedImagePath(
          decoded.extension,
          existingPaths
        );

        // 仅已打开或已有本地归属的文档走 Desktop assets/ 落盘；空白新建文档保持内存资源
        if (
          documentKind !== "new" &&
          window.morphDocDesktop?.savePastedImage
        ) {
          const saved = await window.morphDocDesktop.savePastedImage({
            fileName: file.name || fallbackRelative,
            mimeType: decoded.mimeType,
            dataBase64: decoded.base64
          });
          if (saved?.relativePath) {
            setPastedResources((prev) => [
              ...prev,
              {
                path: saved.relativePath,
                data: decoded.base64
              }
            ]);
            onSetStatus(`图片已保存至 ${saved.relativePath}`);
            return saved.relativePath;
          }
        }

        setPastedResources((prev) => [
          ...prev,
          {
            path: fallbackRelative,
            data: decoded.base64
          }
        ]);
        onSetStatus(`已内嵌粘贴图片 ${fallbackRelative}`);
        return fallbackRelative;
      } catch (reason: unknown) {
        onShowErrorToast(
          "粘贴图片失败",
          reason instanceof Error ? reason.message : "图片处理异常"
        );
        return undefined;
      }
    },
    []
  );

  return {
    pastedResources,
    setPastedResources,
    clearPastedResources,
    handlePasteImage
  };
}
