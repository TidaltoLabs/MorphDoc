import { describe, expect, it } from "vitest";
import {
  DEFAULT_ECHARTS_TEMPLATES,
  appendEChartsSampleSeries,
  inspectEChartsYaml,
  parseFrontMatterYaml,
  patchEChartsYaml,
  serializeFrontMatterYaml,
  type FrontMatterProfileKind
} from "../src/index";
import {
  buildSampleFrontMatter,
  createEmptyFrontMatterForm
} from "@tidaltolabs/markdown-document/front-matter";

describe("ECharts YAML 工作室解析与改写覆盖回归", () => {
  it("inspectEChartsYaml 准确读取内置 6 套模板并识别直角坐标系与图例位置", () => {
    expect(DEFAULT_ECHARTS_TEMPLATES.length).toBeGreaterThanOrEqual(6);
    for (const tpl of DEFAULT_ECHARTS_TEMPLATES) {
      const inspected = inspectEChartsYaml(tpl.code);
      expect(inspected.height).toBeTruthy();
      expect(inspected.theme).toBeTruthy();
    }

    const barCode = DEFAULT_ECHARTS_TEMPLATES[0]!.code;
    const pieCode = DEFAULT_ECHARTS_TEMPLATES.find((t) => t.id.includes("donut") || t.id.includes("pie") || t.label.includes("环"))?.code ?? "";
    expect(inspectEChartsYaml(barCode).cartesian).toBe(true);
    if (pieCode) {
      expect(inspectEChartsYaml(pieCode).cartesian).toBe(false);
    }
  });

  it("patchEChartsYaml 支持无 option 外壳兜底、四向图例定位、双 Y 轴切换与数值标签控制", () => {
    // 无 option 外壳时自动包装
    const bareYaml = [
      "xAxis:",
      "  type: category",
      "  data: [一月, 二月, 三月]",
      "yAxis:",
      "  type: value",
      "series:",
      "  - name: 销量",
      "    type: bar",
      "    data: [10, 20, 30]"
    ].join("\n");

    const wrapped = patchEChartsYaml(bareYaml, {
      titleText: "月度统计: 2026",
      titleSubtext: "副标题",
      caption: "图 1",
      height: "58mm",
      theme: "light",
      xAxisName: "月份",
      yAxisName: "件数",
      dataLabelShow: true
    });
    expect(wrapped).toContain("option:");
    expect(wrapped).toContain("caption: 图 1");
    expect(wrapped).toContain("height: 58mm");
    expect(wrapped).toContain("theme: light");

    const state1 = inspectEChartsYaml(wrapped);
    expect(state1.titleText).toBe("月度统计: 2026");
    expect(state1.titleSubtext).toBe("副标题");
    expect(state1.xAxisName).toBe("月份");
    expect(state1.yAxisName).toBe("件数");
    expect(state1.dataLabelShow).toBe(true);

    // 切换四向图例位置：left / right / bottom / top / 关闭
    const leftLegend = patchEChartsYaml(wrapped, {
      legendShow: true,
      legendPosition: "left"
    });
    expect(inspectEChartsYaml(leftLegend).legendPosition).toBe("left");

    const rightLegend = patchEChartsYaml(leftLegend, {
      legendPosition: "right"
    });
    expect(inspectEChartsYaml(rightLegend).legendPosition).toBe("right");

    const bottomLegend = patchEChartsYaml(rightLegend, {
      legendPosition: "bottom"
    });
    expect(inspectEChartsYaml(bottomLegend).legendPosition).toBe("bottom");

    const topLegendHidden = patchEChartsYaml(bottomLegend, {
      legendShow: false,
      legendPosition: "top"
    });
    const hiddenState = inspectEChartsYaml(topLegendHidden);
    expect(hiddenState.legendShow).toBe(false);
    expect(hiddenState.legendPosition).toBe("top");

    // 切换双 Y 轴开启、更新左右轴名并切换回单 Y 轴，同时关闭数值标签与清空副标题
    const dual = patchEChartsYaml(wrapped, {
      dualYAxis: true,
      yAxisName: "金额（万元）",
      yAxisRightName: "增速（%）",
      dataLabelShow: false,
      titleSubtext: ""
    });
    const dualState = inspectEChartsYaml(dual);
    expect(dualState.dualYAxis).toBe(true);
    expect(dualState.yAxisName).toBe("金额（万元）");
    expect(dualState.yAxisRightName).toBe("增速（%）");
    expect(dualState.dataLabelShow).toBe(false);

    const dualUpdated = patchEChartsYaml(dual, {
      yAxisName: "新左轴",
      yAxisRightName: ""
    });
    expect(inspectEChartsYaml(dualUpdated).yAxisName).toBe("新左轴");

    const backSingle = patchEChartsYaml(dualUpdated, {
      dualYAxis: false,
      yAxisName: "单轴指标"
    });
    const backState = inspectEChartsYaml(backSingle);
    expect(backState.dualYAxis).toBe(false);
    expect(backState.yAxisName).toBe("单轴指标");
  });

  it("appendEChartsSampleSeries 支持直角坐标系、饼图数据列表以及缺失/特殊图表的安全退化", () => {
    const cartesian = [
      "option:",
      "  xAxis:",
      "    type: category",
      "    data:",
      "      - Q1",
      "      - Q2",
      "  yAxis:",
      "    type: value",
      "  series:",
      "    - name: 指标",
      "      type: bar",
      "      data: [12, 24]"
    ].join("\n");

    const withSecond = appendEChartsSampleSeries(cartesian);
    expect(inspectEChartsYaml(withSecond).seriesCount).toBe(2);
    expect(withSecond).toContain("对比系列 2");

    // 无 series 时原样保底返回
    expect(appendEChartsSampleSeries("option:\n  title:\n    text: 空")).toContain(
      "text: 空"
    );

    // 饼图 block data 列表中追加切片
    const pie = [
      "option:",
      "  series:",
      "    - name: 占比",
      "      type: pie",
      "      data:",
      "        - name: A",
      "          value: 40",
      "        - name: B",
      "          value: 60"
    ].join("\n");
    const pieNext = appendEChartsSampleSeries(pie);
    expect(pieNext).toContain("- name: 其他新增项");
    expect(pieNext).toContain("value: 15");

    // sankey / 仪表盘等不兼容结构保持原样
    const sankey = [
      "option:",
      "  series:",
      "    - type: sankey",
      "      data:",
      "        - name: 节点A"
    ].join("\n");
    expect(appendEChartsSampleSeries(sankey)).toBe(sankey);
  });
});

describe("Front Matter YAML 工作室解析与序列化全 Profile 回归", () => {
  const allProfiles: FrontMatterProfileKind[] = [
    "standard",
    "official",
    "briefing",
    "project-report",
    "tender"
  ];

  it("所有 5 类 Profile 均支持示例生成、往返解析序列化与字段保真", () => {
    for (const profile of allProfiles) {
      const sample = buildSampleFrontMatter(profile);
      const yamlText = serializeFrontMatterYaml(sample);
      const reparsed = parseFrontMatterYaml(yamlText);
      expect(reparsed.profile).toBe(profile);
      expect(reparsed.title).toBe(sample.title);
      expect(reparsed.keywords).toContain("排版规范");
    }

    const empty = createEmptyFrontMatterForm("tender");
    expect(empty.profile).toBe("tender");
    expect(empty.title).toBe("");
  });

  it("parseFrontMatterYaml 完整处理块列表、多行透传块、注释、引号转义与共用键顺序", () => {
    const complexYaml = [
      "---",
      "# 顶部注释保留",
      "title: \"年度评审: 第一部分\"",
      "subtitle: '含''单引号''副标题'",
      "keywords:",
      "  - 架构设计",
      "  - 可视化",
      "customBlock: |",
      "  第一行正文",
      "  第二行正文",
      "customNested:",
      "  flag: true",
      "document:",
      "  issuer: 办公厅",
      "  number: 发〔2026〕1号",
      "  secrecy: 秘密",
      "  urgency: 特急",
      "  signatory: 赵主管",
      "  copyTo:",
      "    - 技术部",
      "    - 财务部",
      "  printingOffice: 文印室",
      "  profile: official",
      "  extraCustom: {",
      "    a: 1",
      "  }",
      "---"
    ].join("\n");

    const parsed = parseFrontMatterYaml(complexYaml);
    expect(parsed.profile).toBe("official");
    expect(parsed.title).toBe("年度评审: 第一部分");
    expect(parsed.subtitle).toBe("含'单引号'副标题");
    expect(parsed.keywords).toBe("架构设计，可视化");
    expect(parsed.officialIssuer).toBe("办公厅");
    expect(parsed.officialSignatory).toBe("赵主管");
    expect(parsed.officialCopyTo).toBe("技术部，财务部");
    expect(parsed.extraTopLevelLines.join("\n")).toContain("customBlock: |");
    expect(parsed.extraTopLevelLines.join("\n")).toContain("flag: true");
    expect(parsed.extraDocumentLines.join("\n")).toContain("extraCustom:");

    const serialized = serializeFrontMatterYaml(parsed);
    expect(serialized).toContain("document:");
    expect(serialized).toContain("profile: official");
    expect(serialized).toContain("customBlock: |");
    expect(serialized).toContain("copyTo:");

    // 行内 copyTo 与游离缩进行兜底
    const inlineCopy = parseFrontMatterYaml(
      [
        "  stray: 1",
        "document:",
        "  profile: briefing",
        "  signatory: 李简报",
        "  masthead: 日报",
        "  issue: 第1期",
        "  publisher: 编辑部",
        "  contact: a@b.com",
        "  date: 2026-01-02"
      ].join("\n")
    );
    expect(inlineCopy.profile).toBe("briefing");
    expect(inlineCopy.briefingSignatory).toBe("李简报");
    expect(inlineCopy.date).toBe("2026-01-02");
  });
});
