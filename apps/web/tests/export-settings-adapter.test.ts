import {
  defaultExportConfig,
  exportConfigSchema
} from "@tidaltolabs/markdown-document/config";
import { describe, expect, it } from "vitest";
import {
  applyUiSettingsToExportConfig,
  exportConfigToUiSettings
} from "../src/export-settings-adapter";

describe("导出设置与同构 UI 状态适配器", () => {
  it("双向无损映射默认配置并严格通过服务端导出 Schema 校验", () => {
    const uiSettings = exportConfigToUiSettings(defaultExportConfig);
    const roundTrip = applyUiSettingsToExportConfig(
      defaultExportConfig,
      uiSettings
    );

    expect(roundTrip).toEqual(defaultExportConfig);
    expect(exportConfigSchema.safeParse(roundTrip).success).toBe(true);
  });

  it("纸张缩窄或四向边距超限时自动按比例钳制防止正文区坍塌", () => {
    const uiSettings = exportConfigToUiSettings(defaultExportConfig);
    const updated = applyUiSettingsToExportConfig(defaultExportConfig, {
      ...uiSettings,
      paperFormat: "A5",
      orientation: "portrait",
      marginMode: "custom",
      margins: {
        top: "120mm",
        bottom: "120mm",
        left: "90mm",
        right: "90mm"
      }
    });

    // A5 纵向尺寸为 148 x 210 mm，左右合计不超过 147mm，上下合计不超过 209mm
    expect(Number.parseFloat(updated.paper.margins.left) + Number.parseFloat(updated.paper.margins.right)).toBeLessThanOrEqual(147);
    expect(Number.parseFloat(updated.paper.margins.top) + Number.parseFloat(updated.paper.margins.bottom)).toBeLessThanOrEqual(209);
    expect(exportConfigSchema.safeParse(updated).success).toBe(true);
  });

  it("拦截非法页眉页脚字体字符并将起始页码与自定义模板安全规范化", () => {
    const uiSettings = exportConfigToUiSettings(defaultExportConfig);
    const updated = applyUiSettingsToExportConfig(defaultExportConfig, {
      ...uiSettings,
      pageDecorationsMode: "custom",
      header: {
        ...uiSettings.header,
        fontFamily: "url(https://evil.example/font)"
      },
      footer: {
        ...uiSettings.footer,
        fontFamily: "   ",
        format: "custom",
        template: "第 ${page} 页",
        startFrom: 0
      },
      echarts: {
        defaultTheme: "editorial",
        exportFormat: "png"
      }
    });

    expect(updated.header.fontFamily).toBe(defaultExportConfig.header.fontFamily);
    expect(updated.footer.fontFamily).toBe(defaultExportConfig.footer.fontFamily);
    expect(updated.footer.startFrom).toBe(1);
    expect(updated.footer.format).toBe("custom");
    expect(updated.footer.template).toBe("第 ${page} 页");
    expect(updated.echartsTheme).toBe("editorial");
    expect(updated.echartsOutput).toBe("png");
    expect(exportConfigSchema.safeParse(updated).success).toBe(true);
  });
});
