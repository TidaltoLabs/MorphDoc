import { useCallback, useRef, useState, type RefObject } from "react";
import type {
  EditorFenceBlockItem,
  MathFormulaMode,
  MermaidLayoutEngine,
  VisualStudioApplyResult,
  VisualStudioKind
} from "@tidaltolabs/morphdoc-ui";
import type { MarkdownEditorHandle } from "../MarkdownEditor";
import {
  extractEditableBlocks,
  type ParsedEditableBlock
} from "../markdown-fences";
import {
  findEditableBlockAtOffset,
  resolveStudioWritebackEdit
} from "../studio-writeback";

export interface VisualStudioState {
  open: boolean;
  sessionKey: string;
  kind: VisualStudioKind;
  initialCode: string;
  targetBlock: ParsedEditableBlock | null;
  mathMode: MathFormulaMode;
  mermaidLayout: MermaidLayoutEngine;
  echartsTheme: string;
}

export interface UseVisualBlockStudioOptions {
  markdown: string;
  editableBlocks: readonly ParsedEditableBlock[];
  editorRef: RefObject<MarkdownEditorHandle | null>;
  setEditorOpen: (open: boolean) => void;
  defaultMermaidLayout: MermaidLayoutEngine;
  defaultEChartsTheme: string;
  onSyncMermaidLayout: (layout: MermaidLayoutEngine) => void;
  onReplaceFallbackMarkdown: (nextMarkdown: string) => void;
  onSetStatus: (status: string) => void;
}

/**
 * 校验并重新确认目标编辑块在当前实时源码中的偏移区间（防止打开工作室期间源码变动导致越界写回）。
 */
function revalidateTargetBlock(
  liveDocText: string,
  targetBlock: ParsedEditableBlock | null
): ParsedEditableBlock | null {
  if (!targetBlock) {
    return null;
  }
  const latestBlocks = extractEditableBlocks(liveDocText);
  const byId = latestBlocks.find(
    (item) => item.id === targetBlock.id && item.kind === targetBlock.kind
  );
  if (byId) {
    return byId;
  }
  const byRange = latestBlocks.find(
    (item) =>
      item.kind === targetBlock.kind &&
      item.from === targetBlock.from &&
      item.to === targetBlock.to
  );
  if (byRange) {
    return byRange;
  }
  return targetBlock.to <= liveDocText.length ? targetBlock : null;
}

/**
 * 四大可视化源码块工作室（Front Matter / Mermaid / ECharts / KaTeX）状态与精准源码写回 Hook。
 */
export function useVisualBlockStudio(options: UseVisualBlockStudioOptions) {
  const [studioState, setStudioState] = useState<VisualStudioState | null>(null);
  const [studioDiagnostics, setStudioDiagnostics] = useState<string[]>([]);
  const studioRenderedSvgRef = useRef<string | null>(null);
  const sessionSeqRef = useRef(0);

  const optionsRef = useRef(options);
  optionsRef.current = options;

  const openVisualStudio = useCallback(
    (kind: VisualStudioKind, explicitBlock?: ParsedEditableBlock) => {
      const {
        editableBlocks,
        editorRef,
        defaultMermaidLayout,
        defaultEChartsTheme
      } = optionsRef.current;

      const view = editorRef.current?.getView();
      const cursorOffset = view?.state.selection.main.head ?? 0;
      const targetBlock =
        explicitBlock ??
        findEditableBlockAtOffset(editableBlocks, cursorOffset, kind) ??
        null;

      sessionSeqRef.current += 1;
      const sessionKey = targetBlock
        ? `${targetBlock.id}:${targetBlock.from}:${targetBlock.to}:${sessionSeqRef.current}`
        : `new:${kind}:${sessionSeqRef.current}`;

      studioRenderedSvgRef.current = null;
      setStudioDiagnostics([]);
      setStudioState({
        open: true,
        sessionKey,
        kind,
        initialCode: targetBlock?.body ?? "",
        targetBlock,
        mathMode: "block",
        mermaidLayout: defaultMermaidLayout,
        echartsTheme: defaultEChartsTheme
      });
    },
    []
  );

  const handleSelectFenceBlock = useCallback(
    (item: EditorFenceBlockItem) => {
      const { editableBlocks, editorRef, setEditorOpen } = optionsRef.current;
      setEditorOpen(true);
      const matchedBlock = editableBlocks.find((block) => block.id === item.id);
      window.requestAnimationFrame(() => {
        editorRef.current?.scrollToLine(item.lineNumber, { focus: true });
      });
      if (matchedBlock) {
        openVisualStudio(matchedBlock.kind, matchedBlock);
      } else {
        openVisualStudio(item.kind);
      }
    },
    [openVisualStudio]
  );

  const closeVisualStudio = useCallback(() => {
    studioRenderedSvgRef.current = null;
    setStudioState(null);
    setStudioDiagnostics([]);
  }, []);

  const handleApplyVisualStudio = useCallback(
    (result: VisualStudioApplyResult) => {
      const {
        markdown,
        editorRef,
        defaultMermaidLayout,
        onSyncMermaidLayout,
        onReplaceFallbackMarkdown,
        onSetStatus
      } = optionsRef.current;

      const view = editorRef.current?.getView() ?? null;
      const liveText = view ? view.state.doc.toString() : markdown;
      const selection = view?.state.selection.main ?? {
        from: liveText.length,
        to: liveText.length
      };
      const verifiedTarget = revalidateTargetBlock(
        liveText,
        studioState?.targetBlock ?? null
      );
      const edit = resolveStudioWritebackEdit(
        liveText,
        result,
        verifiedTarget,
        selection
      );

      if (
        result.kind === "mermaid" &&
        result.mermaidLayout !== defaultMermaidLayout
      ) {
        onSyncMermaidLayout(result.mermaidLayout);
      }

      closeVisualStudio();
      onSetStatus(
        edit.isExisting ? "已更新可视化块并同步预览" : "已插入可视化块并同步预览"
      );

      if (view) {
        editorRef.current?.replaceRange(edit.from, edit.to, edit.insert);
      } else {
        // view 尚未就绪时走不清空粘贴资源的纯正文替换回落
        onReplaceFallbackMarkdown(
          liveText.slice(0, edit.from) + edit.insert + liveText.slice(edit.to)
        );
      }
    },
    [closeVisualStudio, studioState]
  );

  return {
    studioState,
    studioDiagnostics,
    setStudioDiagnostics,
    studioRenderedSvgRef,
    openVisualStudio,
    handleSelectFenceBlock,
    handleApplyVisualStudio,
    closeVisualStudio
  };
}
