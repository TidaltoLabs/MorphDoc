import type {
  EChartsInspectorState,
  EChartsLegendPosition,
  EChartsYamlPatch
} from "@tidaltolabs/markdown-echarts/studio";

export interface EChartsQuickBarProps {
  /** 从当前 YAML 源码解析出的结构状态 */
  state: EChartsInspectorState;
  /** 将结构化修改应用到当前 YAML 源码 */
  onPatch: (patch: EChartsYamlPatch) => void;
  /** 为支持系列追加一条示例数据系列或切片 */
  onAppendSeries: () => void;
}

/**
 * ECharts 工作室左侧快捷配置栏（标题、图注、图例位置、数据标签、追加系列及直角坐标系双轴配置）。
 */
export function EChartsQuickBar({
  state,
  onPatch,
  onAppendSeries
}: EChartsQuickBarProps) {
  return (
    <div
      className="md-ui-studio-quickbar md-ui-studio-quickbar--echarts"
      role="group"
      aria-label="ECharts 快捷配置工具"
    >
      <div className="md-ui-studio-quickbar__row">
        <label className="md-ui-studio-quickfield">
          <span>图表标题</span>
          <input
            className="md-ui-studio-mini-input"
            aria-label="图表主标题"
            value={state.titleText}
            placeholder="输入标题"
            onChange={(e) => onPatch({ titleText: e.target.value })}
          />
        </label>
        <label className="md-ui-studio-quickfield">
          <span>图注 Caption</span>
          <input
            className="md-ui-studio-mini-input"
            aria-label="文档图注"
            value={state.caption}
            placeholder="如：图 1 · 说明"
            onChange={(e) => onPatch({ caption: e.target.value })}
          />
        </label>
      </div>

      <div className="md-ui-studio-quickbar__row">
        <div className="md-ui-studio-quickcluster">
          <button
            type="button"
            className={`md-ui-studio-toggle-btn${state.legendShow ? " is-active" : ""}`}
            aria-pressed={state.legendShow}
            onClick={() => onPatch({ legendShow: !state.legendShow })}
          >
            {state.legendShow ? "图例：开" : "图例：关"}
          </button>
          {(
            [
              ["top", "上"],
              ["bottom", "下"],
              ["left", "左"],
              ["right", "右"]
            ] as Array<[EChartsLegendPosition, string]>
          ).map(([pos, label]) => (
            <button
              key={pos}
              type="button"
              className={`md-ui-studio-seg-btn${state.legendShow && state.legendPosition === pos ? " is-active" : ""}`}
              aria-label={`图例位置：${label}`}
              onClick={() =>
                onPatch({
                  legendShow: true,
                  legendPosition: pos
                })
              }
            >
              {label}
            </button>
          ))}
        </div>

        <div className="md-ui-studio-quickcluster">
          <button
            type="button"
            className={`md-ui-studio-toggle-btn${state.dataLabelShow ? " is-active" : ""}`}
            aria-pressed={state.dataLabelShow}
            onClick={() => onPatch({ dataLabelShow: !state.dataLabelShow })}
          >
            数值标签
          </button>
          <button
            type="button"
            className="md-ui-chip"
            disabled={!state.canAppendSeries}
            title={
              state.canAppendSeries
                ? "在当前系列末尾追加示例数据"
                : "桑基图、雷达图等关系型图表请在左侧源码区直接编辑节点与连线"
            }
            onClick={onAppendSeries}
          >
            + 添加系列
          </button>
        </div>
      </div>

      {state.cartesian ? (
        <div className="md-ui-studio-quickbar__row">
          <label className="md-ui-studio-quickfield">
            <span>X 轴单位</span>
            <input
              className="md-ui-studio-mini-input"
              aria-label="X 轴名称单位"
              value={state.xAxisName}
              placeholder="如：月份 / 季度"
              onChange={(e) => onPatch({ xAxisName: e.target.value })}
            />
          </label>
          <label className="md-ui-studio-quickfield">
            <span>Y 轴单位</span>
            <input
              className="md-ui-studio-mini-input"
              aria-label="主 Y 轴名称单位"
              value={state.yAxisName}
              placeholder="如：亿元 / 件"
              onChange={(e) => onPatch({ yAxisName: e.target.value })}
            />
          </label>
          <button
            type="button"
            className={`md-ui-studio-toggle-btn${state.dualYAxis ? " is-active" : ""}`}
            aria-pressed={state.dualYAxis}
            onClick={() => onPatch({ dualYAxis: !state.dualYAxis })}
          >
            双 Y 轴
          </button>
          {state.dualYAxis ? (
            <label className="md-ui-studio-quickfield">
              <span>右 Y 轴</span>
              <input
                className="md-ui-studio-mini-input"
                aria-label="右 Y 轴名称单位"
                value={state.yAxisRightName}
                placeholder="如：增长率（%）"
                onChange={(e) => onPatch({ yAxisRightName: e.target.value })}
              />
            </label>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
