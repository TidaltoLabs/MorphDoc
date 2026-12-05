---
title: 服务巡检与容量复盘
author: 示例运维组
subject: 技术文档与图表样式
keywords: [Slate, 服务巡检, 容量, ECharts]
---

# 服务巡检与容量复盘

Slate 的石板蓝灰色调适合工程记录、数据分析和知识库文章。这份示例用三级小标题、表格、代码和图表展示同一份 Markdown 在阅读与打印时的层次。

## 巡检摘要

本周完成三个服务的容量检查。建议更新低水位告警阈值，并在发布前复核归档规则。

| 服务 | 当前占用 | 计划上限 | 后续动作 |
| --- | ---: | ---: | --- |
| 文档渲染 | 42% | 65% | 观察高峰队列 |
| 资源索引 | 56% | 70% | 调整批处理频率 |
| PDF 导出 | 48% | 65% | 核对超时记录 |

> 容量数据按整点采集。异常点应结合发布窗口与任务队列共同判读。

### 配置示例

```yaml
capacity:
  warningPercent: 65
  reviewIntervalDays: 7
```

## 对照图表

前两幅图采用导出设置中的默认图表主题。第三幅图在围栏中固定为亮色。可以切换默认主题，对照两种配置的实际效果。

```echarts
caption: 文档默认主题
height: 36mm
option:
  xAxis: { type: category, data: [渲染, 索引, 导出] }
  yAxis: { type: value }
  series:
    - type: bar
      data: [42, 56, 48]
```

```echarts
theme: document
caption: 跟随文档主题
height: 36mm
option:
  xAxis: { type: category, data: [渲染, 索引, 导出] }
  yAxis: { type: value }
  series:
    - type: bar
      data: [42, 56, 48]
```

```echarts
theme: light
caption: 围栏指定亮色
height: 36mm
option:
  xAxis: { type: category, data: [渲染, 索引, 导出] }
  yAxis: { type: value }
  series:
    - type: bar
      data: [42, 56, 48]
```

## 复核事项

- [x] 记录三个服务的本周样本
- [ ] 在下次发布前确认告警阈值
- [ ] 将异常时段及处置结果归入巡检记录
