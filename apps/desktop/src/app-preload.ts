import { contextBridge, ipcRenderer, webUtils } from "electron";
import type { PagedDocumentPayload } from "@tidaltolabs/markdown-document/config";
import type { DocxExportRequestInput } from "@tidaltolabs/markdown-docx/config";
import type { MarkdownRenderRequest } from "@tidaltolabs/morphdoc-application";
import type { ElectronDirectPrintOptions } from "./electron-pdf-generator.js";
import type {
  SaveImageAssetInput,
  SavePastedImageInput
} from "./desktop-image-assets.js";
import {
  DESKTOP_CONSUME_PENDING_MARKDOWN,
  DESKTOP_COPY_IMAGE_PNG,
  DESKTOP_CREATE_NEW_WINDOW,
  DESKTOP_DISCARD_PENDING_MARKDOWN,
  DESKTOP_GET_THEME_CSS,
  DESKTOP_GET_DOCX_CAPABILITY,
  DESKTOP_EXPORT_DOCX,
  DESKTOP_GENERATE_PDF,
  DESKTOP_LIST_PRINTERS,
  DESKTOP_LIST_THEMES,
  DESKTOP_MARKDOWN_OPENED,
  DESKTOP_OPEN_DROPPED_MARKDOWN,
  DESKTOP_OPEN_MARKDOWN,
  DESKTOP_OPEN_DOCUMENT_LINK,
  DESKTOP_OPEN_THEME_DIRECTORY,
  DESKTOP_PRINT_DOCUMENT,
  DESKTOP_REFRESH_THEMES,
  DESKTOP_RENDER_MARKDOWN,
  DESKTOP_RESOLVE_WINDOW_CLOSE,
  DESKTOP_SAVE_IMAGE_ASSET,
  DESKTOP_SAVE_MARKDOWN,
  DESKTOP_SAVE_MARKDOWN_AS,
  DESKTOP_SAVE_PASTED_IMAGE,
  DESKTOP_SET_DOCUMENT_DIRTY,
  DESKTOP_START_NEW_MARKDOWN,
  DESKTOP_WINDOW_CLOSE,
  DESKTOP_WINDOW_CLOSE_REQUESTED,
  DESKTOP_WINDOW_IS_MAXIMIZED,
  DESKTOP_WINDOW_MAXIMIZED_CHANGED,
  DESKTOP_WINDOW_MINIMIZE,
  DESKTOP_WINDOW_TOGGLE_MAXIMIZE,
  DESKTOP_SAVE_PDF
} from "./channels.js";
import { resolveDesktopPlatform } from "./window-chrome.js";

contextBridge.exposeInMainWorld("morphDocDesktop", {
  platform: resolveDesktopPlatform(process.platform),
  openMarkdown: () => ipcRenderer.invoke(DESKTOP_OPEN_MARKDOWN),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  openDroppedMarkdown: (filePath: string) =>
    ipcRenderer.invoke(DESKTOP_OPEN_DROPPED_MARKDOWN, filePath),
  consumePendingMarkdown: () =>
    ipcRenderer.invoke(DESKTOP_CONSUME_PENDING_MARKDOWN),
  discardPendingMarkdown: () =>
    ipcRenderer.invoke(DESKTOP_DISCARD_PENDING_MARKDOWN),
  onMarkdownOpened: (
    listener: (reason: "open" | "reload" | "replace") => void
  ) => {
    const handleOpened = (
      _event: Electron.IpcRendererEvent,
      reason: "open" | "reload" | "replace"
    ) => listener(reason);
    ipcRenderer.on(DESKTOP_MARKDOWN_OPENED, handleOpened);
    return () =>
      ipcRenderer.removeListener(DESKTOP_MARKDOWN_OPENED, handleOpened);
  },
  startNewMarkdown: () =>
    ipcRenderer.invoke(DESKTOP_START_NEW_MARKDOWN),
  createNewWindow: () =>
    ipcRenderer.invoke(DESKTOP_CREATE_NEW_WINDOW),
  resolveWindowClose: (close: boolean) =>
    ipcRenderer.invoke(DESKTOP_RESOLVE_WINDOW_CLOSE, close),
  windowMinimize: () => ipcRenderer.invoke(DESKTOP_WINDOW_MINIMIZE),
  windowToggleMaximize: () =>
    ipcRenderer.invoke(DESKTOP_WINDOW_TOGGLE_MAXIMIZE),
  windowClose: () => ipcRenderer.invoke(DESKTOP_WINDOW_CLOSE),
  isWindowMaximized: () => ipcRenderer.invoke(DESKTOP_WINDOW_IS_MAXIMIZED),
  onWindowMaximizedChange: (listener: (maximized: boolean) => void) => {
    const handleMaximizedChange = (
      _event: Electron.IpcRendererEvent,
      maximized: boolean
    ) => listener(maximized);
    ipcRenderer.on(DESKTOP_WINDOW_MAXIMIZED_CHANGED, handleMaximizedChange);
    return () =>
      ipcRenderer.removeListener(
        DESKTOP_WINDOW_MAXIMIZED_CHANGED,
        handleMaximizedChange
      );
  },
  onWindowCloseRequested: (listener: () => void) => {
    const handleCloseRequested = () => listener();
    ipcRenderer.on(
      DESKTOP_WINDOW_CLOSE_REQUESTED,
      handleCloseRequested
    );
    return () =>
      ipcRenderer.removeListener(
        DESKTOP_WINDOW_CLOSE_REQUESTED,
        handleCloseRequested
      );
  },
  setDocumentDirty: (dirty: boolean) =>
    ipcRenderer.invoke(DESKTOP_SET_DOCUMENT_DIRTY, dirty),
  openDocumentLink: (href: string) =>
    ipcRenderer.invoke(DESKTOP_OPEN_DOCUMENT_LINK, href),
  saveMarkdown: (fileName: string, markdown: string) =>
    ipcRenderer.invoke(DESKTOP_SAVE_MARKDOWN, fileName, markdown),
  saveMarkdownAs: (fileName: string, markdown: string) =>
    ipcRenderer.invoke(DESKTOP_SAVE_MARKDOWN_AS, fileName, markdown),
  openThemeDirectory: () =>
    ipcRenderer.invoke(DESKTOP_OPEN_THEME_DIRECTORY),
  refreshThemes: () => ipcRenderer.invoke(DESKTOP_REFRESH_THEMES),
  renderMarkdown: (input: MarkdownRenderRequest) =>
    ipcRenderer.invoke(DESKTOP_RENDER_MARKDOWN, input),
  listThemes: () => ipcRenderer.invoke(DESKTOP_LIST_THEMES),
  getThemeCss: (themeId: string) =>
    ipcRenderer.invoke(DESKTOP_GET_THEME_CSS, themeId),
  generatePdf: (payload: PagedDocumentPayload) =>
    ipcRenderer.invoke(DESKTOP_GENERATE_PDF, payload),
  listPrinters: () => ipcRenderer.invoke(DESKTOP_LIST_PRINTERS),
  printDocument: (
    payload: PagedDocumentPayload,
    options?: ElectronDirectPrintOptions
  ) => ipcRenderer.invoke(DESKTOP_PRINT_DOCUMENT, payload, options),
  savePdf: (fileName: string, pdf: Uint8Array) =>
    ipcRenderer.invoke(DESKTOP_SAVE_PDF, fileName, pdf),
  getDocxCapability: () =>
    ipcRenderer.invoke(DESKTOP_GET_DOCX_CAPABILITY),
  exportDocx: (request: DocxExportRequestInput) =>
    ipcRenderer.invoke(DESKTOP_EXPORT_DOCX, request),
  savePastedImage: (input: SavePastedImageInput) =>
    ipcRenderer.invoke(DESKTOP_SAVE_PASTED_IMAGE, input),
  copyImagePng: (pngBytes: Uint8Array) =>
    ipcRenderer.invoke(DESKTOP_COPY_IMAGE_PNG, pngBytes),
  saveImageAsset: (input: SaveImageAssetInput) =>
    ipcRenderer.invoke(DESKTOP_SAVE_IMAGE_ASSET, input)
});
