const MARKDOWN_FILE_EXTENSION_RE = /\.(md|markdown)$/iu;

/** 判断文件名或路径是否为受支持的 Markdown 文件扩展名（`.md` / `.markdown`）。 */
export function isMarkdownFileName(name: string): boolean {
  return MARKDOWN_FILE_EXTENSION_RE.test(name.trim());
}

/** 判断拖拽事件是否包含来自系统或文件管理器的文件载荷。 */
export function hasDraggedFiles(
  dataTransfer: Pick<DataTransfer, "types" | "files"> | null | undefined
): boolean {
  if (!dataTransfer) {
    return false;
  }
  if (dataTransfer.types) {
    for (let index = 0; index < dataTransfer.types.length; index += 1) {
      if (dataTransfer.types[index] === "Files") {
        return true;
      }
    }
  }
  return Boolean(dataTransfer.files && dataTransfer.files.length > 0);
}

/** 从拖放的文件列表挑选第一个有效的 `.md` / `.markdown` 文件，并记录被拒绝的文件。 */
export function pickDroppedMarkdownFile(
  files: ArrayLike<File> | null | undefined
): {
  file?: File | undefined;
  rejectedCount: number;
  rejectedNames: string[];
} {
  if (!files || files.length === 0) {
    return { rejectedCount: 0, rejectedNames: [] };
  }
  let matched: File | undefined;
  const rejectedNames: string[] = [];

  for (let index = 0; index < files.length; index += 1) {
    const candidate = files[index];
    if (!candidate) {
      continue;
    }
    if (!matched && isMarkdownFileName(candidate.name)) {
      matched = candidate;
    } else {
      rejectedNames.push(candidate.name || "未命名文件");
    }
  }

  return matched
    ? {
        file: matched,
        rejectedCount: rejectedNames.length,
        rejectedNames
      }
    : {
        rejectedCount: rejectedNames.length,
        rejectedNames
      };
}

/** 生成对用户友好的不支持文件格式 Toast 详情文案。 */
export function formatUnsupportedDropDetail(
  rejectedNames: readonly string[]
): string {
  if (rejectedNames.length === 1) {
    return `「${rejectedNames[0]}」不是 Markdown 文件，仅支持拖入 .md 或 .markdown 文档`;
  }
  if (rejectedNames.length > 1) {
    return `「${rejectedNames[0]}」等 ${rejectedNames.length} 个文件不受支持，仅支持拖入 .md 或 .markdown 文档`;
  }
  return "仅支持拖入打开 .md 或 .markdown 文档";
}

/** 剥离 Electron `ipcRenderer.invoke` 附加的英文方法调用前缀，保留面向用户的中文错误正文。 */
export function cleanDesktopIpcError(
  reason: unknown,
  fallback: string
): string {
  const raw = reason instanceof Error ? reason.message : String(reason ?? "");
  const cleaned = raw
    .replace(
      /^Error invoking remote method ['"][^'"]+['"]:\s*(?:Error:\s*)?/iu,
      ""
    )
    .trim();
  return cleaned || fallback;
}
