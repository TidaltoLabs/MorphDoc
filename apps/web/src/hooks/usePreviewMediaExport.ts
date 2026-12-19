import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AssetExportFormat,
  AssetExportOptions,
  MermaidLayoutEngine,
  PreviewMediaKind,
  PreviewMediaTarget
} from "@tidaltolabs/morphdoc-ui";
import {
  renderEChartsAsset,
  renderMermaidAsset,
  resolveServerMermaidPreset
} from "../application-backend";
import type { ParsedEditableBlock } from "@tidaltolabs/markdown-document/source";
import {
  copyPngBlobToClipboard,
  copyTextToClipboard,
  rasterizeImageUrlToBlob,
  rasterizeSvgToBlob,
  sanitizeAssetFileName,
  saveBlobToFile
} from "../media-export";

export interface MediaContextMenuState {
  open: boolean;
  x: number;
  y: number;
  target: PreviewMediaTarget;
  svgMarkup?: string | undefined;
  imageSrc?: string | undefined;
  sourceCode?: string | undefined;
}

export interface AssetExportDialogState {
  open: boolean;
  mediaKind: PreviewMediaKind;
  mediaTitle: string;
  initialFileName: string;
  sourceCode?: string | undefined;
  svgMarkup?: string | undefined;
  imageSrc?: string | undefined;
  mermaidLayout?: MermaidLayoutEngine | undefined;
  echartsTheme?: string | undefined;
}

export interface PreviewMediaContextMessage {
  kind: PreviewMediaKind;
  clientX: number;
  clientY: number;
  fenceIndex?: number | undefined;
  title?: string | undefined;
  alt?: string | undefined;
  src?: string | undefined;
  svgMarkup?: string | undefined;
}

export interface MediaExportToastPayload {
  status: "progress" | "success" | "error";
  title: string;
  detail?: string;
}

export interface UsePreviewMediaExportOptions {
  editableBlocks: readonly ParsedEditableBlock[];
  previewFrameRef: { current: HTMLIFrameElement | null };
  defaultMermaidLayout: MermaidLayoutEngine;
  defaultMermaidTheme: string;
  defaultEChartsTheme: string;
  themeBackgroundColor?: string | undefined;
  onSetStatus: (status: string) => void;
  onShowToast: (toast: MediaExportToastPayload | null) => void;
}

/**
 * 预览图表/图片右键菜单、剪贴板高清 PNG / SVG 复制，以及服务端 `0.6.0` 与桌面端离线高清导出 Hook。
 */
export function usePreviewMediaExport(options: UsePreviewMediaExportOptions) {
  const [mediaContextMenu, setMediaContextMenu] =
    useState<MediaContextMenuState | null>(null);
  const [assetExportDialog, setAssetExportDialog] =
    useState<AssetExportDialogState | null>(null);
  const [mediaBusyAction, setMediaBusyAction] = useState<
    "copy-png" | "copy-svg" | "save-as" | undefined
  >(undefined);
  const [exportingAsset, setExportingAsset] = useState(false);

  const optionsRef = useRef(options);
  optionsRef.current = options;
  const exportAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      exportAbortRef.current?.abort();
    };
  }, []);

  const dismissMediaOverlays = useCallback(() => {
    setMediaContextMenu(null);
  }, []);

  const openMediaContextMenu = useCallback(
    (msg: PreviewMediaContextMessage) => {
      const { previewFrameRef, editableBlocks } = optionsRef.current;
      const frameRect = previewFrameRef.current?.getBoundingClientRect();
      const absX = (frameRect?.left ?? 0) + msg.clientX;
      const absY = (frameRect?.top ?? 0) + msg.clientY;
      const scaleX =
        previewFrameRef.current && previewFrameRef.current.offsetWidth > 0
          ? previewFrameRef.current.getBoundingClientRect().width /
            previewFrameRef.current.offsetWidth
          : 1;
      const scaleY =
        previewFrameRef.current && previewFrameRef.current.offsetHeight > 0
          ? previewFrameRef.current.getBoundingClientRect().height /
            previewFrameRef.current.offsetHeight
          : 1;

      const x = (frameRect?.left ?? 0) + msg.clientX * scaleX;
      const y = (frameRect?.top ?? 0) + msg.clientY * scaleY;
      const finalX = Number.isFinite(x) ? x : absX;
      const finalY = Number.isFinite(y) ? y : absY;

      let matchedFence: ParsedEditableBlock | undefined;
      if (
        (msg.kind === "mermaid" || msg.kind === "echarts") &&
        typeof msg.fenceIndex === "number"
      ) {
        const sameKindFences = editableBlocks.filter(
          (block) => block.kind === msg.kind
        );
        matchedFence = sameKindFences[msg.fenceIndex];
      }
      const sourceCode = matchedFence?.body;
      const displayTitle =
        msg.title || matchedFence?.summary || msg.alt || undefined;

      setMediaContextMenu({
        open: true,
        x: finalX,
        y: finalY,
        target: {
          kind: msg.kind,
          ...(displayTitle ? { title: displayTitle } : {}),
          ...(matchedFence?.id ? { blockId: matchedFence.id } : {}),
          ...(msg.src ? { src: msg.src } : {}),
          ...(msg.alt ? { alt: msg.alt } : {}),
          ...(typeof msg.fenceIndex === "number"
            ? { fenceIndex: msg.fenceIndex }
            : {})
        },
        svgMarkup: msg.svgMarkup,
        imageSrc: msg.src,
        sourceCode
      });
    },
    []
  );

  const handleCopyPngForMedia = useCallback(
    async (payload: {
      kind: PreviewMediaKind;
      title?: string | undefined;
      svgMarkup?: string | undefined;
      imageSrc?: string | undefined;
    }) => {
      const { themeBackgroundColor, onSetStatus, onShowToast } =
        optionsRef.current;
      setMediaBusyAction("copy-png");
      try {
        let pngBlob: Blob;
        if (payload.svgMarkup) {
          pngBlob = await rasterizeSvgToBlob(payload.svgMarkup, {
            format: "png",
            scale: 2,
            padding: 20,
            background: "white",
            quality: 95,
            themeBackgroundColor
          });
        } else if (payload.imageSrc) {
          pngBlob = await rasterizeImageUrlToBlob(payload.imageSrc, {
            format: "png",
            quality: 95,
            background: "white"
          });
        } else {
          throw new Error("未找到可复制的图片内容");
        }

        const fallbackName = sanitizeAssetFileName(
          payload.title || `${payload.kind}-image`,
          "png"
        );
        const outcome = await copyPngBlobToClipboard(pngBlob, fallbackName);
        if (outcome.method === "download-fallback") {
          onSetStatus("当前浏览器受限，已自动下载 PNG 图片");
          onShowToast({
            status: "success",
            title: "已自动保存为 PNG",
            detail: "非 HTTPS 内网环境下浏览器禁止直接写剪贴板，已触发文件保存"
          });
        } else {
          onSetStatus("PNG 图片已复制至剪贴板");
          onShowToast({
            status: "success",
            title: "PNG 已复制到剪贴板",
            detail: "可直接在文档、飞书或微信中粘贴使用"
          });
        }
        setMediaContextMenu(null);
      } catch (reason: unknown) {
        const message =
          reason instanceof Error ? reason.message : "复制 PNG 图片失败";
        onShowToast({
          status: "error",
          title: "复制图片失败",
          detail: message
        });
      } finally {
        setMediaBusyAction(undefined);
      }
    },
    []
  );

  const handleCopySvgForMedia = useCallback(async (svgMarkup?: string) => {
    const { onSetStatus, onShowToast } = optionsRef.current;
    if (!svgMarkup) {
      return;
    }
    setMediaBusyAction("copy-svg");
    try {
      const copied = await copyTextToClipboard(svgMarkup);
      if (!copied) {
        throw new Error("浏览器剪贴板拒绝访问 SVG 文本");
      }
      onSetStatus("SVG 矢量源码已复制");
      onShowToast({
        status: "success",
        title: "SVG 源码已复制",
        detail: "可直接粘贴至 Figma、Illustrator 或文本编辑器"
      });
      setMediaContextMenu(null);
    } catch (reason: unknown) {
      onShowToast({
        status: "error",
        title: "复制 SVG 失败",
        detail: reason instanceof Error ? reason.message : "剪贴板写入失败"
      });
    } finally {
      setMediaBusyAction(undefined);
    }
  }, []);

  const handleOpenAssetExportForContext = useCallback(
    (params: {
      mediaKind: PreviewMediaKind;
      mediaTitle: string;
      fileName?: string | undefined;
      sourceCode?: string | undefined;
      svgMarkup?: string | undefined;
      imageSrc?: string | undefined;
      mermaidLayout?: MermaidLayoutEngine | undefined;
      echartsTheme?: string | undefined;
    }) => {
      setMediaContextMenu(null);
      setAssetExportDialog({
        open: true,
        mediaKind: params.mediaKind,
        mediaTitle: params.mediaTitle,
        initialFileName:
          params.fileName || params.mediaTitle || "chart-export",
        sourceCode: params.sourceCode,
        svgMarkup: params.svgMarkup,
        imageSrc: params.imageSrc,
        mermaidLayout: params.mermaidLayout,
        echartsTheme: params.echartsTheme
      });
    },
    []
  );

  const handleConfirmAssetExport = useCallback(
    async (dialogOptions: AssetExportOptions) => {
      const dialog = assetExportDialog;
      if (!dialog) {
        return;
      }
      const {
        defaultMermaidLayout,
        defaultMermaidTheme,
        defaultEChartsTheme,
        themeBackgroundColor,
        onSetStatus,
        onShowToast
      } = optionsRef.current;

      exportAbortRef.current?.abort();
      const controller = new AbortController();
      exportAbortRef.current = controller;

      // 位图资源禁止误发 SVG 格式，若不具备矢量源则强制收敛为 PNG
      const supportsSvg = Boolean(dialog.svgMarkup || dialog.sourceCode);
      const effectiveFormat: AssetExportFormat =
        !supportsSvg && dialogOptions.format === "svg"
          ? "png"
          : dialogOptions.format;

      setExportingAsset(true);
      onShowToast({
        status: "progress",
        title: "正在导出高清图片",
        detail: `格式 ${effectiveFormat.toUpperCase()} · ${dialogOptions.scale}x`
      });
      try {
        const finalFileName = sanitizeAssetFileName(
          dialogOptions.fileName || dialog.initialFileName,
          effectiveFormat
        );
        let blob: Blob;

        if (
          !window.morphDocDesktop &&
          dialog.sourceCode &&
          (dialog.mediaKind === "mermaid" || dialog.mediaKind === "echarts")
        ) {
          const background =
            dialogOptions.background === "transparent"
              ? "transparent"
              : themeBackgroundColor && dialogOptions.background === "theme"
                ? themeBackgroundColor
                : "#ffffff";
          try {
            const rendered =
              dialog.mediaKind === "mermaid"
                ? await renderMermaidAsset(
                    {
                      code: dialog.sourceCode,
                      format: effectiveFormat,
                      preset: dialogOptions.preset,
                      scale: dialogOptions.scale,
                      padding: dialogOptions.padding,
                      background,
                      theme: resolveServerMermaidPreset(defaultMermaidTheme),
                      fileName: finalFileName,
                      layout: dialog.mermaidLayout ?? defaultMermaidLayout
                    },
                    controller.signal
                  )
                : await renderEChartsAsset(
                    {
                      yaml: dialog.sourceCode,
                      format: effectiveFormat,
                      preset: dialogOptions.preset,
                      scale: dialogOptions.scale,
                      padding: dialogOptions.padding,
                      background,
                      theme: dialog.echartsTheme ?? defaultEChartsTheme,
                      fileName: finalFileName
                    },
                    controller.signal
                  );
            blob = rendered.blob;
          } catch (serverError: unknown) {
            if (controller.signal.aborted) {
              return;
            }
            if (dialog.svgMarkup && effectiveFormat !== "svg") {
              blob = await rasterizeSvgToBlob(dialog.svgMarkup, {
                format: effectiveFormat,
                scale: dialogOptions.scale,
                padding: dialogOptions.padding,
                background: dialogOptions.background,
                quality: dialogOptions.quality,
                themeBackgroundColor,
                preset: dialogOptions.preset
              });
            } else if (dialog.svgMarkup && effectiveFormat === "svg") {
              blob = new Blob([dialog.svgMarkup], {
                type: "image/svg+xml;charset=utf-8"
              });
            } else {
              throw serverError;
            }
          }
        } else if (effectiveFormat === "svg") {
          if (!dialog.svgMarkup) {
            throw new Error("当前元素不包含可导出的 SVG 矢量源码");
          }
          blob = new Blob([dialog.svgMarkup], {
            type: "image/svg+xml;charset=utf-8"
          });
        } else if (dialog.svgMarkup) {
          blob = await rasterizeSvgToBlob(dialog.svgMarkup, {
            format: effectiveFormat,
            scale: dialogOptions.scale,
            padding: dialogOptions.padding,
            background: dialogOptions.background,
            quality: dialogOptions.quality,
            themeBackgroundColor,
            preset: dialogOptions.preset
          });
        } else if (dialog.imageSrc) {
          blob = await rasterizeImageUrlToBlob(dialog.imageSrc, {
            format: effectiveFormat,
            quality: dialogOptions.quality,
            background: dialogOptions.background
          });
        } else {
          throw new Error("缺少可导出的图像数据");
        }

        if (controller.signal.aborted) {
          return;
        }
        const saved = await saveBlobToFile(blob, finalFileName, effectiveFormat);
        if (!saved) {
          return;
        }
        setAssetExportDialog(null);
        onSetStatus(`已导出 ${finalFileName}`);
        onShowToast({
          status: "success",
          title: "图片已导出",
          detail: finalFileName
        });
      } catch (reason: unknown) {
        if (controller.signal.aborted) {
          return;
        }
        onShowToast({
          status: "error",
          title: "导出图片失败",
          detail: reason instanceof Error ? reason.message : "图片生成失败"
        });
      } finally {
        if (exportAbortRef.current === controller) {
          exportAbortRef.current = null;
        }
        setExportingAsset(false);
      }
    },
    [assetExportDialog]
  );

  return {
    mediaContextMenu,
    setMediaContextMenu,
    assetExportDialog,
    setAssetExportDialog,
    mediaBusyAction,
    exportingAsset,
    dismissMediaOverlays,
    openMediaContextMenu,
    handleCopyPngForMedia,
    handleCopySvgForMedia,
    handleOpenAssetExportForContext,
    handleConfirmAssetExport
  };
}
