import {
  afterEach,
  describe,
  expect,
  it,
  vi
} from "vitest";
import {
  getThemeCss,
  listThemes,
  normalizeAssetValidationResponse,
  renderEChartsAsset,
  renderMarkdownDocument,
  renderMermaidAsset,
  resolveServerMermaidPreset,
  themeSupportsCover,
  validateEChartsYaml,
  validateMermaidCode
} from "../src/application-backend";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("应用后端适配器", () => {
  it("在桌面环境通过窄 IPC 调用共享服务", async () => {
    const rendered = {
      rendererVersion: 1 as const,
      articleHtml: '<article id="write">测试</article>',
      bodyHtml: "测试",
      metadata: {
        title: "测试",
        author: "",
        subject: "",
        keywords: [],
        language: "zh-CN"
      },
      features: [],
      warnings: []
    };
    const renderMarkdown = vi.fn(async () => rendered);
    const listDesktopThemes = vi.fn(async () => ({
      themes: [
        {
          id: "test",
          name: "测试",
          version: "1",
          description: "",
          bundled: true,
          source: "bundled" as const
        }
      ]
    }));
    const getDesktopThemeCss = vi.fn(async () => "#write {}");
    vi.stubGlobal("window", {
      morphDocDesktop: {
        renderMarkdown,
        listThemes: listDesktopThemes,
        getThemeCss: getDesktopThemeCss
      }
    });

    await expect(
      renderMarkdownDocument({
        markdown: "# 测试",
        language: "zh-CN"
      })
    ).resolves.toBe(rendered);
    await expect(listThemes()).resolves.toEqual({
      themes: [expect.objectContaining({ id: "test" })]
    });
    await expect(getThemeCss("test")).resolves.toBe("#write {}");
    expect(renderMarkdown).toHaveBeenCalledWith({
      markdown: "# 测试",
      language: "zh-CN"
    });
    expect(getDesktopThemeCss).toHaveBeenCalledWith("test");
  });

  it("在浏览器环境保持现有 HTTP 协议", async () => {
    vi.stubGlobal("window", {});
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          rendererVersion: 1,
          articleHtml: '<article id="write">测试</article>',
          bodyHtml: "测试",
          metadata: {
            title: "测试",
            author: "",
            subject: "",
            keywords: [],
            language: "zh-CN"
          },
          features: [],
          warnings: []
        })
      )
      .mockResolvedValueOnce(
        Response.json({ themes: [] })
      )
      .mockResolvedValueOnce(
        new Response("#write {}", { status: 200 })
      );
    vi.stubGlobal("fetch", fetcher);

    await renderMarkdownDocument({
      markdown: "# 测试",
      language: "zh-CN"
    });
    await listThemes();
    await getThemeCss("typora-like");

    expect(fetcher).toHaveBeenNthCalledWith(
      1,
      "/api/render",
      expect.objectContaining({ method: "POST" })
    );
    expect(fetcher).toHaveBeenNthCalledWith(
      2,
      "/api/themes",
      {}
    );
    expect(fetcher).toHaveBeenNthCalledWith(
      3,
      "/api/themes/typora-like/css",
      {}
    );
  });

  it("会将 morphdoc-server 0.6.0 缺省 warnings/errors 的校验返回体归一化为标准结构", async () => {
    vi.stubGlobal("window", {});
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          valid: true,
          diagramType: "flowchart",
          theme: "aurora-glass",
          layout: "elk"
        })
      )
      .mockResolvedValueOnce(
        Response.json({
          valid: false,
          seriesTypes: [],
          code: "INVALID_PROTOCOL",
          error: "option 缺失"
        })
      );
    vi.stubGlobal("fetch", fetcher);

    await expect(
      validateMermaidCode({ code: "flowchart LR\nA-->B", layout: "elk" })
    ).resolves.toEqual({
      valid: true,
      errors: [],
      warnings: [],
      diagramType: "flowchart",
      layout: "elk"
    });
    await expect(
      validateEChartsYaml({ yaml: "series:\n  - type: bar" })
    ).resolves.toEqual({
      valid: false,
      errors: ["option 缺失"],
      warnings: []
    });
  });

  it("支持封面能力判定与 0.6.0 图表校验和导图接口（Web/Desktop 双路）", async () => {
    expect(themeSupportsCover(undefined)).toBe(false);
    expect(themeSupportsCover({ compatibleProfiles: [], defaultCover: true })).toBe(true);
    expect(themeSupportsCover({ compatibleProfiles: ["project-report"] })).toBe(true);
    expect(themeSupportsCover({ compatibleProfiles: ["standard"] })).toBe(false);

    vi.stubGlobal("window", {});
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ valid: true, errors: [], warnings: [], diagramType: "flowchart" })
      )
      .mockResolvedValueOnce(
        Response.json({ valid: false, errors: ["YAML 错误"], warnings: [] })
      )
      .mockResolvedValueOnce(
        new Response("PNG_BYTES", {
          status: 200,
          headers: {
            "content-type": "image/png",
            "x-asset-format": "png",
            "x-image-width": "1200",
            "x-image-height": "800",
            "x-image-scale": "2",
            "content-disposition": "attachment; filename*=UTF-8''flow.png"
          }
        })
      )
      .mockResolvedValueOnce(
        new Response("SVG_BYTES", {
          status: 200,
          headers: {
            "content-type": "image/svg+xml",
            "x-asset-format": "svg"
          }
        })
      )
      .mockResolvedValueOnce(
        Response.json({ message: "导图队列满" }, { status: 503 })
      );
    vi.stubGlobal("fetch", fetcher);

    await expect(validateMermaidCode({ code: "flowchart LR\n A-->B", layout: "elk" })).resolves.toMatchObject({
      valid: true,
      diagramType: "flowchart"
    });
    await expect(validateEChartsYaml({ yaml: "bad" })).resolves.toMatchObject({
      valid: false,
      errors: ["YAML 错误"]
    });
    await expect(renderMermaidAsset({ code: "flowchart LR\n A-->B", format: "png" })).resolves.toMatchObject({
      format: "png",
      width: 1200,
      height: 800,
      scale: 2,
      fileName: "flow.png"
    });
    await expect(renderEChartsAsset({ yaml: "version: 1\noption: {}", format: "svg" })).resolves.toMatchObject({
      format: "svg",
      fileName: "echarts.svg"
    });
    await expect(renderMermaidAsset({ code: "bad" })).rejects.toThrow("导图队列满");

    // Desktop 离线端静态校验路径
    vi.stubGlobal("window", { morphDocDesktop: {} });
    await expect(validateMermaidCode({ code: "   " })).resolves.toMatchObject({ valid: false });
    await expect(validateMermaidCode({ code: "flowchart LR\n A-->B" })).resolves.toMatchObject({ valid: true });
    await expect(
      validateEChartsYaml({
        yaml: "version: 1\noption:\n  xAxis:\n    type: category\n  yAxis:\n    type: value\n  series:\n    - type: bar\n      data: [1, 2]"
      })
    ).resolves.toMatchObject({ valid: true, seriesTypes: ["bar"] });
    await expect(validateEChartsYaml({ yaml: "{invalid" })).resolves.toMatchObject({ valid: false });
  });

  it("resolveServerMermaidPreset 将 Mermaid 主题规范化为 morphdoc-server 合法枚举并透传至请求体", async () => {
    vi.stubGlobal("window", {});
    expect(resolveServerMermaidPreset()).toBe("aurora-glass");
    expect(resolveServerMermaidPreset("default")).toBe("aurora-glass");
    expect(resolveServerMermaidPreset("dark")).toBe("midnight-glass");
    expect(resolveServerMermaidPreset("neutral")).toBe("editorial");
    expect(resolveServerMermaidPreset("print")).toBe("print");
    expect(resolveServerMermaidPreset("unknown-theme")).toBe("aurora-glass");

    const fetcher = vi.fn(async () =>
      new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: {
          "content-type": "image/png",
          "x-asset-format": "png"
        }
      })
    );
    vi.stubGlobal("fetch", fetcher);

    await renderMermaidAsset({
      code: "flowchart LR\n  A --> B",
      theme: "default"
    });
    const sentBody = JSON.parse(
      String((fetcher.mock.calls[0] as unknown as [string, RequestInit])[1].body)
    ) as { theme?: string };
    expect(sentBody.theme).toBe("aurora-glass");
  });

  it("normalizeAssetValidationResponse 归一化非对象输入与错误去重合并，且兼容全部预设别名", async () => {
    expect(normalizeAssetValidationResponse(null)).toEqual({
      valid: false,
      errors: [],
      warnings: []
    });
    expect(
      normalizeAssetValidationResponse({
        valid: false,
        error: "语法错误",
        errors: ["语法错误", "  缺失节点  ", 123],
        warnings: ["提示 1", "   "],
        diagramType: "  flowchart  ",
        layout: "  elk  ",
        seriesTypes: ["bar", "line", ""]
      })
    ).toEqual({
      valid: false,
      errors: ["语法错误", "缺失节点"],
      warnings: ["提示 1"],
      diagramType: "flowchart",
      layout: "elk",
      seriesTypes: ["bar", "line"]
    });

    expect(resolveServerMermaidPreset("light")).toBe("aurora-glass");
    expect(resolveServerMermaidPreset("forest")).toBe("editorial");
    expect(resolveServerMermaidPreset("midnight-glass")).toBe("midnight-glass");

    // 覆盖 Web 端静态校验请求与失败分支及主题封面判断边界
    vi.stubGlobal("window", {});
    expect(themeSupportsCover(undefined)).toBe(false);
    expect(themeSupportsCover({ compatibleProfiles: ["general"], defaultCover: true })).toBe(true);
    expect(themeSupportsCover({ compatibleProfiles: ["project-report"] })).toBe(true);

    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ valid: true, diagramType: "flowchart" }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "ECharts 异常" }), { status: 400 })
      );
    vi.stubGlobal("fetch", fetcher);

    await expect(validateMermaidCode({ code: "flowchart LR\nA-->B" })).resolves.toMatchObject({
      valid: true,
      diagramType: "flowchart"
    });
    await expect(validateEChartsYaml({ yaml: "bad" })).rejects.toThrow("ECharts 异常");
  });
});
