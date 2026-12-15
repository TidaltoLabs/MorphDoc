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
import { markdown } from "@codemirror/lang-markdown";
import {
  EditorView,
  keymap,
  type KeyBinding
} from "@codemirror/view";
import {
  executeMarkdownEditorCommand,
  markdownEditorCommands
} from "./markdown-editor-commands";

export interface MarkdownEditorHandle {
  focus: () => void;
  getScrollElement: () => HTMLElement | null;
  getView: () => EditorView | null;
}

interface MarkdownEditorProps {
  value: string;
  documentVersion: number;
  onChange: (value: string) => void;
  onEditorReady?: (view: EditorView | null) => void;
  onScroll?: () => void;
  /** 编辑器文档、选区或撤销栈事务变化时的通知回调 */
  onViewUpdate?: () => void;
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
    padding: "24px"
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
    onViewUpdate
  },
  forwardedRef
) {
  const codeMirrorRef = useRef<ReactCodeMirrorRef>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onViewUpdateRef = useRef(onViewUpdate);
  onViewUpdateRef.current = onViewUpdate;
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
      EditorView.lineWrapping,
      keymap.of(shortcutBindings),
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
      getView: () => viewRef.current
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
