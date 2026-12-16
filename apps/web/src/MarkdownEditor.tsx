import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef
} from "react";
import CodeMirror, {
  type ReactCodeMirrorRef
} from "@uiw/react-codemirror";
import { EditorSelection, EditorState } from "@codemirror/state";
import { markdown } from "@codemirror/lang-markdown";
import {
  EditorView,
  keymap,
  type KeyBinding
} from "@codemirror/view";
import {
  executeMarkdownEditorCommand,
  markdownEditorCommands,
  replaceDocumentRange,
  scrollEditorToLine
} from "./markdown-editor-commands";

export interface MarkdownEditorHandle {
  focus: () => void;
  getScrollElement: () => HTMLElement | null;
  getView: () => EditorView | null;
  scrollToLine: (
    lineNumber: number,
    options?: { focus?: boolean; y?: "start" | "center" }
  ) => void;
  replaceRange: (from: number, to: number, insert: string) => void;
}

interface MarkdownEditorProps {
  value: string;
  documentVersion: number;
  onChange: (value: string) => void;
  onEditorReady?: (view: EditorView | null) => void;
  onScroll?: () => void;
  /** 编辑器文档、选区或撤销栈事务变化时的通知回调 */
  onViewUpdate?: () => void;
  /** 从剪贴板粘贴图片时由宿主落盘或转存为相对资源并返回插入路径 */
  onPasteImage?: ((file: File) => Promise<string | undefined> | string | undefined) | undefined;
}

const basicSetupOptions = {
  autocompletion: false,
  bracketMatching: true,
  closeBrackets: true,
  foldGutter: false,
  highlightActiveLine: true,
  highlightActiveLineGutter: true,
  lineNumbers: true,
  searchKeymap: true
} as const;

const chineseEditorPhrases = EditorState.phrases.of({
  Find: "查找",
  Replace: "替换",
  next: "下一个",
  previous: "上一个",
  all: "全部",
  "match case": "区分大小写",
  "by word": "全词匹配",
  regexp: "正则",
  replace: "替换",
  "replace all": "全部替换",
  close: "关闭",
  "current match": "当前匹配",
  "replaced matches": "已替换 $ 处",
  "replaced match on line $": "已替换第 $ 行匹配",
  "on line": "位于第"
});

const editorTheme = EditorView.theme({
  "&": {
    height: "100%",
    backgroundColor: "var(--md-ui-bg-editor, #fcfaf5)",
    color: "var(--md-ui-fg-primary, #1c2022)",
    fontSize: "0.86rem"
  },
  "&.cm-focused": {
    outline: "none",
    boxShadow: "inset 3px 0 var(--md-ui-accent-primary, #21343b)"
  },
  ".cm-scroller": {
    fontFamily:
      'var(--md-ui-font-mono, "Cascadia Code", "SFMono-Regular", Consolas, monospace)',
    lineHeight: "1.72",
    tabSize: "2",
    overflow: "auto"
  },
  ".cm-content": {
    minHeight: "100%",
    padding: "40px 24px 24px 24px"
  },
  ".cm-line": {
    padding: "0"
  },
  ".cm-gutters": {
    border: "0",
    backgroundColor: "var(--md-ui-bg-subtle, #ede9e0)",
    color: "var(--md-ui-fg-muted, #8a8b87)"
  },
  ".cm-activeLine, .cm-activeLineGutter": {
    backgroundColor: "var(--md-ui-accent-primary-soft, rgb(33 52 59 / 10%))"
  },
  ".cm-cursor, .cm-dropCursor": {
    borderLeftColor: "var(--md-ui-fg-primary, #1c2022)"
  },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": {
    backgroundColor: "var(--md-ui-bg-active, rgb(33 52 59 / 18%))"
  },
  ".cm-panels": {
    backgroundColor: "var(--md-ui-bg-surface, #fffdf9)",
    color: "var(--md-ui-fg-primary, #1c2022)",
    borderTop: "1px solid var(--md-ui-border-subtle, rgb(28 32 34 / 12%))",
    borderBottom: "1px solid var(--md-ui-border-subtle, rgb(28 32 34 / 12%))"
  },
  ".cm-search": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "6px",
    padding: "8px 12px",
    fontSize: "0.78rem"
  },
  ".cm-search label": {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    color: "var(--md-ui-fg-secondary, #585c5c)"
  },
  ".cm-textfield": {
    padding: "4px 8px",
    borderRadius: "6px",
    border: "1px solid var(--md-ui-border-strong, rgb(28 32 34 / 20%))",
    backgroundColor: "var(--md-ui-bg-editor, #fcfaf5)",
    color: "var(--md-ui-fg-primary, #1c2022)",
    fontSize: "0.78rem"
  },
  ".cm-button": {
    padding: "4px 8px",
    borderRadius: "6px",
    border: "1px solid var(--md-ui-border-subtle, rgb(28 32 34 / 14%))",
    backgroundImage: "none",
    backgroundColor: "var(--md-ui-bg-subtle, #ede9e0)",
    color: "var(--md-ui-fg-primary, #1c2022)",
    cursor: "pointer"
  },
  ".cm-button:hover": {
    backgroundColor: "var(--md-ui-bg-hover, rgb(33 52 59 / 12%))"
  },
  ".cm-searchMatch": {
    backgroundColor: "rgb(208 158 76 / 26%)",
    borderRadius: "2px"
  },
  ".cm-searchMatch.cm-searchMatch-selected": {
    backgroundColor: "rgb(208 158 76 / 48%)",
    outline: "1px solid var(--md-ui-accent-primary, #21343b)"
  }
});

export const MarkdownEditor = forwardRef<
  MarkdownEditorHandle,
  MarkdownEditorProps
>(function MarkdownEditor(
  {
    value,
    documentVersion,
    onChange,
    onEditorReady,
    onScroll,
    onViewUpdate,
    onPasteImage
  },
  forwardedRef
) {
  const codeMirrorRef = useRef<ReactCodeMirrorRef>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onViewUpdateRef = useRef(onViewUpdate);
  const onPasteImageRef = useRef(onPasteImage);
  onViewUpdateRef.current = onViewUpdate;
  onPasteImageRef.current = onPasteImage;
  const shortcutBindings = useMemo(
    () =>
      markdownEditorCommands.flatMap<KeyBinding>((command) =>
        command.shortcut
          ? [
              {
                key: command.shortcut,
                run: (view) =>
                  executeMarkdownEditorCommand(command.id, { view })
              }
            ]
          : []
      ),
    []
  );
  const extensions = useMemo(
    () => [
      markdown(),
      chineseEditorPhrases,
      EditorView.lineWrapping,
      keymap.of(shortcutBindings),
      EditorView.domEventHandlers({
        paste(event, view) {
          const handler = onPasteImageRef.current;
          if (!handler) {
            return false;
          }
          const items = Array.from(event.clipboardData?.items ?? []);
          const imageItem = items.find(
            (item) => item.kind === "file" && item.type.startsWith("image/")
          );
          const imageFile =
            imageItem?.getAsFile() ??
            Array.from(event.clipboardData?.files ?? []).find((file) =>
              file.type.startsWith("image/")
            );
          if (!imageFile) {
            return false;
          }

          event.preventDefault();
          const insertionFrom = view.state.selection.main.from;
          const insertionTo = view.state.selection.main.to;
          void Promise.resolve(handler(imageFile)).then((relativePath) => {
            if (!relativePath || viewRef.current !== view) {
              return;
            }
            const docLength = view.state.doc.length;
            const safeFrom = Math.max(0, Math.min(docLength, insertionFrom));
            const safeTo = Math.max(safeFrom, Math.min(docLength, insertionTo));
            const snippet = `![图片](${relativePath})`;
            try {
              view.dispatch({
                changes: {
                  from: safeFrom,
                  to: safeTo,
                  insert: snippet
                },
                selection: EditorSelection.cursor(safeFrom + snippet.length)
              });
              view.focus();
            } catch {
              // 兼容部分仿真 DOM 环境在无选中范围时的同步 selectionchange 限制
              view.dispatch({
                changes: {
                  from: safeFrom,
                  to: safeTo,
                  insert: snippet
                }
              });
            }
          });
          return true;
        }
      }),
      EditorView.updateListener.of((update) => {
        // 仅在文档内容或选区实际变更时通知外部，避免配置对象重渲染触发事务死循环
        if (update.docChanged || update.selectionSet) {
          onViewUpdateRef.current?.();
        }
      })
    ],
    [shortcutBindings]
  );

  useImperativeHandle(
    forwardedRef,
    () => ({
      focus: () => viewRef.current?.focus(),
      getScrollElement: () => viewRef.current?.scrollDOM ?? null,
      getView: () => viewRef.current,
      scrollToLine: (lineNumber, options) => {
        if (viewRef.current) {
          scrollEditorToLine(viewRef.current, lineNumber, options);
        }
      },
      replaceRange: (from, to, insert) => {
        if (viewRef.current) {
          replaceDocumentRange(viewRef.current, from, to, insert);
        }
      }
    }),
    []
  );

  useEffect(
    () => () => {
      onEditorReady?.(null);
      viewRef.current = null;
    },
    [documentVersion, onEditorReady]
  );

  return (
    <div
      className="markdown-editor"
      onScrollCapture={onScroll}
    >
      <CodeMirror
        key={documentVersion}
        ref={codeMirrorRef}
        value={value}
        height="100%"
        basicSetup={basicSetupOptions}
        extensions={extensions}
        theme={editorTheme}
        aria-label="Markdown 内容"
        onChange={onChange}
        onCreateEditor={(view) => {
          viewRef.current = view;
          onEditorReady?.(view);
        }}
      />
    </div>
  );
});
