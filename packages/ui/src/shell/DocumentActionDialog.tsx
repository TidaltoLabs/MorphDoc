import { Button, Dialog } from "../primitives";

export type DocumentActionDialogProps =
  | {
      type: "new-location";
      open: boolean;
      onCurrentWindow: () => void;
      onNewWindow: () => void;
      onCancel: () => void;
    }
  | {
      type: "unsaved";
      open: boolean;
      busy?: boolean | undefined;
      onSave: () => void;
      onDiscard: () => void;
      onCancel: () => void;
    };

/**
 * 文档操作确认弹窗（新建位置选择 / 未保存变更拦截）。
 */
export function DocumentActionDialog(props: DocumentActionDialogProps) {
  if (props.type === "new-location") {
    return (
      <Dialog
        open={props.open}
        kicker="新建文档"
        title="在哪里新建文档？"
        description="可以在当前窗口新建空文档，也可以保留当前内容并在新窗口中开启空白创作。"
        onClose={props.onCancel}
        footer={
          <>
            <Button variant="ghost" onClick={props.onCancel}>
              取消
            </Button>
            <Button variant="secondary" onClick={props.onCurrentWindow}>
              当前窗口新建
            </Button>
            <Button variant="primary" onClick={props.onNewWindow}>
              新窗口新建
            </Button>
          </>
        }
      />
    );
  }

  return (
    <Dialog
      open={props.open}
      kicker="未保存更改"
      title="当前文档尚未保存"
      description="继续操作将替换当前编辑区内容。建议先保存改动，确认无误后再切换。"
      onClose={props.onCancel}
      footer={
        <>
          <Button
            variant="ghost"
            disabled={props.busy}
            onClick={props.onCancel}
          >
            取消
          </Button>
          <Button
            variant="danger"
            disabled={props.busy}
            onClick={props.onDiscard}
          >
            不保存并继续
          </Button>
          <Button
            variant="primary"
            loading={props.busy}
            onClick={props.onSave}
          >
            保存并继续
          </Button>
        </>
      }
    />
  );
}
