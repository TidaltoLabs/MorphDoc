import { expect, test, type FrameLocator, type Page } from "@playwright/test";

declare global {
  interface Window {
    __renderEvents?: Array<{ type: string; at: number }>;
    __htmlXssExecuted?: boolean;
  }
}

const settleMilliseconds = 700;

async function recordRenderEvents(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__renderEvents = [];
    window.addEventListener("message", (event: MessageEvent) => {
      const type = (event.data as { type?: string } | null)?.type;
      if (type === "rendering" || type === "rendered" || type === "error") {
        window.__renderEvents?.push({ type, at: performance.now() });
      }
    });
  });
}

async function renderedCount(page: Page): Promise<number> {
  return page.evaluate(
    () => (window.__renderEvents ?? []).filter((event) => event.type === "rendered").length
  );
}

async function waitForPreviewSettled(page: Page, previouslyRendered: number): Promise<void> {
  await page.waitForFunction(
    ({ previous, quiet }) => {
      const events = window.__renderEvents ?? [];
      const rendered = events.filter((event) => event.type === "rendered").length;
      const last = events[events.length - 1];
      return (
        rendered > previous &&
        last?.type === "rendered" &&
        performance.now() - last.at > quiet
      );
    },
    { previous: previouslyRendered, quiet: settleMilliseconds },
    { timeout: 60_000 }
  );
}

function previewFrame(page: Page): FrameLocator {
  return page.frameLocator('iframe[title="文档内容预览"]');
}

const htmlE2eMarkdown = [
  '<div align="center">',
  "",
  "# **墨呈** 安全 HTML E2E",
  "",
  "</div>",
  "",
  "```html",
  "<script>window.__htmlXssExecuted = true;</script>",
  "```",
  "",
  "```html preview",
  "<style>",
  ".e2e-scoped-card { background-color: rgb(31, 84, 99); color: rgb(255, 255, 255); padding: 12px; border-radius: 8px; }",
  "</style>",
  '<div class="e2e-scoped-card"><strong>Scoped 卡片样式验证</strong></div>',
  "```",
  "",
  "<details><summary>展开校验项</summary><p>点击展开后的可交互正文</p></details>",
  "",
  '<img src="http://127.0.0.1/e2e-ssrf.png" onerror="window.__htmlXssExecuted = true">',
  '<a href="javascript:window.__htmlXssExecuted=true">危险链接</a>'
].join("\n");

test.describe("安全 HTML 混合渲染与 API 边界（v0.9.0 纯 npm）", () => {
  test("真实浏览器预览支持 Scoped CSS、代码围栏隔离、details 展开与零 XSS 执行", async ({
    page
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") {
        errors.push(`console.error: ${message.text()}`);
      }
    });

    await recordRenderEvents(page);
    await page.goto("/");
    await waitForPreviewSettled(page, 0);

    const before = await renderedCount(page);
    await page
      .locator('input[type="file"][accept*=".md"]')
      .setInputFiles({
        name: "html-e2e.md",
        mimeType: "text/markdown",
        buffer: Buffer.from(htmlE2eMarkdown, "utf8")
      });
    await waitForPreviewSettled(page, before);

    const frame = previewFrame(page);

    // 1. 显式 html preview 围栏的 Scoped CSS 必须真实生效
    const card = frame.locator(".e2e-scoped-card");
    await expect(card).toBeVisible();
    const cardStyle = await card.evaluate((el) => {
      const computed = getComputedStyle(el);
      return {
        backgroundColor: computed.backgroundColor,
        color: computed.color
      };
    });
    expect(cardStyle.backgroundColor).toBe("rgb(31, 84, 99)");
    expect(cardStyle.color).toBe("rgb(255, 255, 255)");

    // 2. 普通 ```html 代码围栏保持高亮代码块（分页模式会转为 div.md-fences.md-code-pagination-chunk），且绝无脚本执行或危险链接/事件属性残留
    await expect(
      frame.locator('.md-fences[lang="html"] code.language-html, pre[lang="html"] code, pre code.language-html')
    ).toContainText("__htmlXssExecuted");
    expect(await frame.locator("#preview-root script").count()).toBe(0);
    expect(await frame.locator("#preview-root [onerror]").count()).toBe(0);
    expect(await frame.locator('#preview-root a[href^="javascript:"]').count()).toBe(0);
    expect(await page.evaluate(() => Boolean(window.__htmlXssExecuted))).toBe(false);

    // 3. <details> 默认折叠并支持交互展开
    const details = frame.locator("details").first();
    await expect(details).toBeVisible();
    await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "");
    await expect(details).toContainText("点击展开后的可交互正文");

    expect(errors).toEqual([]);
  });

  test("Web BFF 接口支持 rawHtml=off、detailsMode=expand-all 与非法 htmlMode 400 校验", async ({
    request
  }) => {
    const rawOff = await request.post("/api/render", {
      data: {
        markdown: '<div class="raw-test"><strong>原文</strong></div>',
        rawHtml: "off"
      }
    });
    expect(rawOff.status()).toBe(200);
    const rawOffJson = (await rawOff.json()) as { bodyHtml: string };
    expect(rawOffJson.bodyHtml).toContain("&lt;div");

    const expanded = await request.post("/api/render", {
      data: {
        markdown: "<details><summary>默认展开</summary><p>内容</p></details>",
        detailsMode: "expand-all"
      }
    });
    expect(expanded.status()).toBe(200);
    const expandedJson = (await expanded.json()) as { bodyHtml: string };
    expect(expandedJson.bodyHtml).toMatch(/<details[^>]*\sopen(?:="")?>/u);

    const capResp = await request.get("/api/capabilities");
    expect(capResp.status()).toBe(200);
    const { defaultExportConfig } = (await capResp.json()) as {
      defaultExportConfig: Record<string, unknown>;
    };

    const invalidDocx = await request.post("/api/docx", {
      data: {
        markdown: "# 非法模式测试",
        fileName: "bad.md",
        language: "zh-CN",
        exportConfig: {
          ...defaultExportConfig,
          themeId: "formal-report"
        },
        htmlMode: "unsupported"
      }
    });
    expect(invalidDocx.status()).toBe(400);
    const invalidJson = (await invalidDocx.json()) as {
      error: string;
      message: string;
    };
    expect(invalidJson.error).toBe("INVALID_DOCX_REQUEST");
    expect(invalidJson.message).toContain("htmlMode");
  });
});
