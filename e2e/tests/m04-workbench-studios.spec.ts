import { expect, test, type FrameLocator, type Locator, type Page } from "@playwright/test";

declare global {
  interface Window {
    __m04RenderEvents?: Array<{ type: string; at: number }>;
  }
}

const settleMs = 650;

async function recordRenderEvents(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__m04RenderEvents = [];
    window.addEventListener("message", (event: MessageEvent) => {
      const type = (event.data as { type?: string } | null)?.type;
      if (type === "rendering" || type === "rendered" || type === "error") {
        window.__m04RenderEvents?.push({ type, at: performance.now() });
      }
    });
  });
}

async function renderedCount(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      (window.__m04RenderEvents ?? []).filter((e) => e.type === "rendered")
        .length
  );
}

async function waitForPreviewSettled(
  page: Page,
  previouslyRendered: number
): Promise<void> {
  await page.waitForFunction(
    ({ previous, quiet }) => {
      const events = window.__m04RenderEvents ?? [];
      const rendered = events.filter((e) => e.type === "rendered").length;
      const last = events[events.length - 1];
      return (
        rendered > previous &&
        last?.type === "rendered" &&
        performance.now() - last.at > quiet
      );
    },
    { previous: previouslyRendered, quiet: settleMs },
    { timeout: 60_000 }
  );
}

function previewFrame(page: Page): FrameLocator {
  return page.frameLocator('iframe[title="文档内容预览"]');
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  return errors;
}

async function loadMarkdownBuffer(
  page: Page,
  fileName: string,
  markdownContent: string
): Promise<void> {
  const before = await renderedCount(page);
  await page
    .locator('input[type="file"][accept*=".md"]')
    .setInputFiles({
      name: fileName,
      mimeType: "text/markdown",
      buffer: Buffer.from(markdownContent, "utf8")
    });
  await waitForPreviewSettled(page, before);
}

async function selectCustomOption(
  page: Page,
  scope: Page | Locator,
  ariaLabel: string,
  optionValue: string
): Promise<void> {
  const trigger = scope.getByRole("combobox", {
    name: ariaLabel,
    exact: true
  });
  await trigger.click();
  const listbox = page.getByRole("listbox", {
    name: ariaLabel,
    exact: true
  });
  const option = listbox.locator(
    `[role="option"][data-option-value="${optionValue}"]`
  );
  await option.scrollIntoViewIfNeeded();
  await option.click();
}

async function ensureEditorOpen(page: Page): Promise<void> {
  const openBtn = page.getByRole("button", { name: /编辑 Markdown 源码/u });
  if (await openBtn.isVisible()) {
    await openBtn.click();
  }
}

async function ensureFormatToolbarOpen(page: Page): Promise<void> {
  await ensureEditorOpen(page);
  const showToolbarBtn = page.getByRole("button", {
    name: "显示格式工具栏",
    exact: true
  });
  if (await showToolbarBtn.isVisible()) {
    await showToolbarBtn.click();
  }
}

/**
 * 通过悬停展开悬浮水滴面板（优先 hover，避免触发器在 pointermove 与 mousedown 之间卸载导致的点击竞态超时），
 * 若悬停未触发展开且触发器仍可见，则回退为点击触发。
 */
async function openDropletPanel(
  page: Page,
  triggerName: string,
  panelSelector: string
): Promise<void> {
  const panel = page.locator(`${panelSelector}:not(.is-collapsing)`);
  const dropletBtn = page.getByRole("button", {
    name: triggerName,
    exact: true
  });
  await expect(panel.or(dropletBtn)).toBeVisible();
  if (await panel.isVisible()) {
    return;
  }
  await dropletBtn.hover();
  try {
    await expect(panel).toBeVisible({ timeout: 2_000 });
    return;
  } catch {
    if (await dropletBtn.isVisible()) {
      await dropletBtn.click();
    }
  }
  await expect(panel).toBeVisible();
}

/**
 * 展开悬浮文档大纲面板。
 */
async function openOutlineCard(page: Page): Promise<void> {
  const railOutlineOpenBtn = page.getByRole("button", {
    name: "展开文档大纲",
    exact: true
  });
  if (await railOutlineOpenBtn.isVisible()) {
    await railOutlineOpenBtn.click();
  }
  await openDropletPanel(page, "展开悬浮文档大纲", ".md-ui-outline-panel");
}

/**
 * 展开悬浮围栏块直达面板。
 */
async function openFenceNavigatorCard(page: Page): Promise<void> {
  await openDropletPanel(page, "展开围栏块快捷编辑", ".md-ui-fence-nav-panel");
}

test.describe("M04 工作台同构交互与真实全场景 E2E", () => {
  test("场景 1：极短无围栏纯文本文档下围栏水滴隐藏、大纲引导与工作室空态不崩", async ({
    page
  }) => {
    const errors = collectErrors(page);
    await recordRenderEvents(page);
    await page.goto("/");
    await waitForPreviewSettled(page, 0);

    await loadMarkdownBuffer(
      page,
      "plain-short.md",
      "这是一段没有任何标题与围栏块的纯文本。\n\n用于验证空状态收敛表现。"
    );

    // 展开编辑区与格式工具栏：无围栏块时「围栏块直达」彻底不可见
    await ensureFormatToolbarOpen(page);
    await expect(
      page.getByRole("button", { name: "展开围栏块快捷编辑" })
    ).toBeHidden();

    // 展开大纲面板：展示空大纲友好提示且无章节按钮
    await openOutlineCard(page);
    await expect(page.getByText("暂无结构化标题")).toBeVisible();
    await expect(
      page.locator('nav[aria-label="文档标题导航"] button')
    ).toHaveCount(0);

    // 从工具栏打开 Mermaid 工作室空态，能切换模板并干净取消
    await page
      .getByRole("button", { name: "打开 Mermaid 图表编辑器" })
      .click();
    const dialog = page.getByRole("dialog", {
      name: /Mermaid 流程图与结构图工作室/u
    });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "取消", exact: true }).click();
    await expect(dialog).toBeHidden();

    expect(errors).toEqual([]);
  });

  test("场景 2：28 标题 CRLF 长文档大纲滚动、点击跳转稳定不回弹、同步滚动与双击回跳", async ({
    page
  }) => {
    const errors = collectErrors(page);
    await recordRenderEvents(page);
    await page.goto("/");
    await waitForPreviewSettled(page, 0);

    const sections: string[] = ["# 长文档综合验证首页", ""];
    for (let i = 1; i <= 28; i += 1) {
      sections.push(`## 第 ${i} 节 架构详述 foo_bar_${i}`);
      sections.push("");
      sections.push(
        `第 ${i} 节包含足够长度的中文排版段落与技术指标说明（标识符 sample_token_${i}），确保分页高度足以触发完整滚动条与多页跨度。`
      );
      sections.push("");
    }
    const longCrlfDoc = sections.join("\r\n");
    await loadMarkdownBuffer(page, "long-crlf.md", longCrlfDoc);

    // 打开编辑区并开启单向同步滚动
    await ensureEditorOpen(page);
    await page
      .getByRole("button", { name: "开启源码跟随同步滚动", exact: true })
      .click();

    // 验证编辑区真实滚动容器为 CodeMirror 内部 .cm-scroller 且单向跟随生效
    const cmScroller = page.locator(".cm-scroller");
    const previewScroller = page.locator(".md-ui-preview-stage__scroll");

    const scrollerLayout = await page.evaluate(() => {
      const surface = document.querySelector(".md-ui-editor-pane__surface");
      const cm = document.querySelector(".cm-scroller");
      return {
        surfaceOverflow: surface
          ? surface.scrollHeight - surface.clientHeight
          : -1,
        cmOverflow: cm ? cm.scrollHeight - cm.clientHeight : -1
      };
    });
    expect(scrollerLayout.cmOverflow).toBeGreaterThan(200);
    expect(scrollerLayout.surfaceOverflow).toBeLessThanOrEqual(1);

    const cmBox = await cmScroller.boundingBox();
    expect(cmBox).not.toBeNull();
    await page.mouse.move(cmBox!.x + cmBox!.width / 2, cmBox!.y + cmBox!.height / 2);
    await page.mouse.wheel(0, 1000);

    await expect
      .poll(async () => cmScroller.evaluate((el) => el.scrollTop), {
        timeout: 5_000
      })
      .toBeGreaterThan(200);
    await expect
      .poll(async () => previewScroller.evaluate((el) => el.scrollTop), {
        timeout: 5_000
      })
      .toBeGreaterThan(200);

    // 编辑区滚到底部时，预览区也应同步到达最底端而不被末尾标题截断
    await cmScroller.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await expect
      .poll(
        async () =>
          previewScroller.evaluate(
            (el) => el.scrollHeight - el.clientHeight - el.scrollTop
          ),
        { timeout: 5_000 }
      )
      .toBeLessThanOrEqual(4);

    // 复位编辑区至顶部，准备后续大纲跳转不回弹验证
    await cmScroller.evaluate((el) => {
      el.scrollTop = 0;
    });
    await expect
      .poll(async () => previewScroller.evaluate((el) => el.scrollTop), {
        timeout: 5_000
      })
      .toBeLessThan(100);

    // 打开文档大纲并固定常驻，验证列表自身可滚动
    await openOutlineCard(page);
    await page
      .getByRole("button", { name: "固定常驻大纲", exact: true })
      .click();

    const outlineNav = page.locator('nav[aria-label="文档标题导航"]');
    await expect(outlineNav).toBeVisible();
    const outlineScrollMetrics = await outlineNav.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight
    }));
    expect(outlineScrollMetrics.scrollHeight).toBeGreaterThanOrEqual(
      outlineScrollMetrics.clientHeight
    );

    // 点击靠后的第 22 节，校验预览区滚动到高位且等待 700ms 后不发生编辑器触发的回弹
    const targetHeadingBtn = outlineNav
      .locator("button")
      .filter({ hasText: "第 22 节" })
      .first();
    await targetHeadingBtn.scrollIntoViewIfNeeded();
    await targetHeadingBtn.click();

    await expect
      .poll(
        async () => previewScroller.evaluate((el) => el.scrollTop),
        { timeout: 10_000 }
      )
      .toBeGreaterThan(500);

    await page.waitForTimeout(750);
    const settledScrollTop = await previewScroller.evaluate(
      (el) => el.scrollTop
    );
    expect(settledScrollTop).toBeGreaterThan(500);

    // 取消同步滚动、关闭大纲后，编辑区回滚不应再带动预览区回滚，随后验证双击正文反查源码行
    await page.getByRole("button", { name: "取消固定大纲", exact: true }).click();
    await page
      .getByRole("button", { name: /关闭源码与预览同步滚动/u })
      .click();

    const previewTopBeforeReset = await previewScroller.evaluate(
      (el) => el.scrollTop
    );
    await cmScroller.evaluate((el) => {
      el.scrollTop = 0;
    });
    await page.waitForTimeout(350);
    const previewTopAfterReset = await previewScroller.evaluate(
      (el) => el.scrollTop
    );
    expect(Math.abs(previewTopAfterReset - previewTopBeforeReset)).toBeLessThanOrEqual(4);

    const frame = previewFrame(page);
    const secondHeading = frame
      .locator(':is(#write, [data-paging-document]) h2')
      .filter({ hasText: "第 2 节" })
      .first();
    await secondHeading.scrollIntoViewIfNeeded();
    await secondHeading.dblclick();

    await expect(page.getByText(/已定位至源码第 \d+ 行/u)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("场景 3：四大工作室往返保真、blob SVG 沙箱隔离、叠加 Esc、错误诊断与 0.6.0 真实导图", async ({
    page
  }) => {
    const errors = collectErrors(page);
    await recordRenderEvents(page);
    await page.goto("/");
    await waitForPreviewSettled(page, 0);

    const docWithAllBlocks = [
      "---",
      "# 保留顶层注释",
      "title: 原始项目方案",
      "document:",
      "  profile: project-report",
      "customPlugin:",
      "  enabled: true",
      "---",
      "",
      "# 方案正文",
      "",
      "```mermaid",
      "flowchart LR",
      "  Start[接入] --> End[输出]",
      "```",
      "",
      "```echarts",
      "version: 1",
      "option:",
      "  title:",
      "    text: 季度销量趋势",
      "  xAxis:",
      "    type: category",
      "    data: [Q1, Q2, Q3]",
      "  yAxis:",
      "    type: value",
      "  series:",
      "    - type: bar",
      "      data: [120, 180, 240]",
      "```",
      "",
      "$$",
      "E = mc^2",
      "$$"
    ].join("\n");

    await loadMarkdownBuffer(page, "all-studios.md", docWithAllBlocks);
    await ensureFormatToolbarOpen(page);

    // 1. Front Matter 工作室修改并保留未知嵌套字段与注释
    await page
      .getByRole("button", { name: "编辑 Front Matter 封面与元数据" })
      .click();
    const fmDialog = page.getByRole("dialog", {
      name: /Front Matter 封面与文档元数据/u
    });
    await expect(fmDialog).toBeVisible();
    await fmDialog.getByLabel("文档标题").fill("修订版架构方案");
    const afterFmUpdate = await renderedCount(page);
    await fmDialog
      .getByRole("button", { name: "更新并写回源码", exact: true })
      .click();
    await waitForPreviewSettled(page, afterFmUpdate);

    const cmTextAfterFm = await page
      .locator(".cm-content")
      .evaluate((el) => el.textContent ?? "");
    expect(cmTextAfterFm).toContain("修订版架构方案");
    expect(cmTextAfterFm).toContain("customPlugin:");
    expect(cmTextAfterFm).toContain("# 保留顶层注释");

    // 2. 通过「围栏块直达」打开 Mermaid 工作室：blob 渲染隔离、叠加 AssetExportDialog 仅 Esc 关顶层、真实 /api/render/mermaid 200 OK
    await openFenceNavigatorCard(page);
    const fenceItem = page
      .locator('nav[aria-label="文档围栏块列表"] button[data-fence-kind="mermaid"]')
      .first();
    await fenceItem.click();

    const mermaidDialog = page.getByRole("dialog", {
      name: /Mermaid 流程图与结构图工作室/u
    });
    await expect(mermaidDialog).toBeVisible();
    const studioBlobImg = mermaidDialog.locator(
      '.studio-live-preview__svg img[src^="blob:"]'
    );
    await expect(studioBlobImg).toBeVisible({ timeout: 20_000 });
    await expect(
      mermaidDialog.locator(".studio-live-preview__svg svg")
    ).toHaveCount(0);

    // 触发叠加导出弹窗，按 Esc 验证只关闭顶层而不关 Mermaid 工作室
    await mermaidDialog
      .getByRole("button", { name: "导出图片", exact: true })
      .click();
    const assetDialog = page.getByRole("dialog", {
      name: "另存为高清图片",
      exact: true
    });
    await expect(assetDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(assetDialog).toBeHidden();
    await expect(mermaidDialog).toBeVisible();

    // 再次打开导出弹窗并真正调用服务端 /api/render/mermaid 返回 200 OK
    await mermaidDialog
      .getByRole("button", { name: "导出图片", exact: true })
      .click();
    await expect(assetDialog).toBeVisible();
    const mermaidRenderResPromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/render/mermaid") &&
        res.request().method() === "POST"
    );
    await assetDialog
      .getByRole("button", { name: "导出图片", exact: true })
      .click();
    const mermaidRenderRes = await mermaidRenderResPromise;
    expect(mermaidRenderRes.status()).toBe(200);
    await expect(assetDialog).toBeHidden();
    await mermaidDialog.getByRole("button", { name: "取消", exact: true }).click();
    await expect(mermaidDialog).toBeHidden();

    // 3. ECharts 工作室：输入损坏 YAML 展示错误诊断并清空旧预览，恢复后导图 200 OK
    await openFenceNavigatorCard(page);
    await page
      .locator('nav[aria-label="文档围栏块列表"] button[data-fence-kind="echarts"]')
      .first()
      .click();
    const echartsDialog = page.getByRole("dialog", {
      name: /ECharts 数据可视化图表工作室/u
    });
    await expect(echartsDialog).toBeVisible();
    await expect(
      echartsDialog.locator('.studio-live-preview__svg img[src^="blob:"]')
    ).toBeVisible({ timeout: 20_000 });

    const codeArea = echartsDialog.getByRole("textbox", {
      name: /ECharts 数据可视化图表工作室源码输入框/u
    });
    const validYaml = await codeArea.inputValue();
    await codeArea.fill("{{{broken_yaml");
    await expect(
      echartsDialog.locator(".md-ui-studio-dialog__diagnostics")
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      echartsDialog.locator('.studio-live-preview__svg img[src^="blob:"]')
    ).toHaveCount(0);

    await codeArea.fill(validYaml);
    await expect(
      echartsDialog.locator('.studio-live-preview__svg img[src^="blob:"]')
    ).toBeVisible({ timeout: 20_000 });
    await echartsDialog
      .getByRole("button", { name: "导出图片", exact: true })
      .click();
    const echartsAssetDialog = page.getByRole("dialog", {
      name: "另存为高清图片",
      exact: true
    });
    await expect(echartsAssetDialog).toBeVisible();
    const echartsRenderResPromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/render/echarts") &&
        res.request().method() === "POST"
    );
    await echartsAssetDialog
      .getByRole("button", { name: "导出图片", exact: true })
      .click();
    const echartsRenderRes = await echartsRenderResPromise;
    expect(echartsRenderRes.status()).toBe(200);
    await echartsDialog.getByRole("button", { name: "取消", exact: true }).click();

    // 4. Math 公式工作室渲染 KaTeX
    await openFenceNavigatorCard(page);
    await page
      .locator('nav[aria-label="文档围栏块列表"] button[data-fence-kind="math"]')
      .first()
      .click();
    const mathDialog = page.getByRole("dialog", {
      name: /KaTeX 数学公式工作室/u
    });
    await expect(mathDialog).toBeVisible();
    await expect(mathDialog.locator(".studio-live-preview .katex")).toBeVisible();
    await mathDialog.getByRole("button", { name: "取消", exact: true }).click();

    expect(errors).toEqual([]);
  });

  test("场景 4：分页第 2+ 页与连续模式右键菜单、编辑器粘贴 PNG 与真实 PDF 导出", async ({
    page
  }) => {
    const errors = collectErrors(page);
    await recordRenderEvents(page);
    await page.goto("/");
    await waitForPreviewSettled(page, 0);

    const filler = Array.from(
      { length: 50 },
      (_, idx) => `第 ${idx + 1} 段用于将下方 Mermaid 图表稳妥推移至分页预览第 2 页以后的详细工程说明文本，确保第一页版芯高度完全被填充并自然换页。\n`
    ).join("\n");
    const multiPageDiagramDoc = [
      "# 跨页图表右键菜单测试",
      "",
      filler,
      "```mermaid",
      "flowchart LR",
      "  PageTwoStart --> PageTwoEnd",
      "```"
    ].join("\n");

    await loadMarkdownBuffer(page, "paged-media.md", multiPageDiagramDoc);
    const frame = previewFrame(page);
    await expect(frame.locator(".pagedjs_page").nth(1)).toBeVisible({
      timeout: 20_000
    });

    const page2Diagram = frame.locator(".pagedjs_page .mermaid").last();
    await page2Diagram.scrollIntoViewIfNeeded();
    await page2Diagram.click({ button: "right" });
    const ctxMenu = page.getByRole("menu", { name: /Mermaid.*操作菜单/u });
    await expect(ctxMenu).toBeVisible();

    const menuBox = await ctxMenu.boundingBox();
    const viewport = page.viewportSize()!;
    expect(menuBox).not.toBeNull();
    expect(menuBox!.x).toBeGreaterThanOrEqual(0);
    expect(menuBox!.y).toBeGreaterThanOrEqual(0);
    expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(viewport.width);
    expect(menuBox!.y + menuBox!.height).toBeLessThanOrEqual(viewport.height);

    // 切换至连续模式再次右键验证菜单可用
    await page.keyboard.press("Escape");
    await expect(ctxMenu).toBeHidden();
    await page.getByRole("button", { name: "连续", exact: true }).click();
    const continuousDiagram = frame.locator("#write .mermaid").last();
    await expect(continuousDiagram).toBeVisible({ timeout: 20_000 });
    await continuousDiagram.scrollIntoViewIfNeeded();
    await continuousDiagram.click({ button: "right" });
    await expect(ctxMenu).toBeVisible();
    await page.keyboard.press("Escape");

    // 粘贴真实 1x1 PNG 至编辑区并校验源码插入与预览渲染
    await ensureEditorOpen(page);
    const editorContent = page.locator(".cm-content");
    await editorContent.click();

    const settledBeforePaste = await renderedCount(page);
    await page.evaluate(() => {
      const pngBase64 =
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
      const binary = atob(pngBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      const file = new File([bytes], "paste-test.png", { type: "image/png" });
      const dt = new DataTransfer();
      dt.items.add(file);
      const event = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dt
      });
      document.querySelector(".cm-content")?.dispatchEvent(event);
    });
    await waitForPreviewSettled(page, settledBeforePaste);

    const cmAfterPaste = await editorContent.evaluate(
      (el) => el.textContent ?? ""
    );
    expect(cmAfterPaste).toContain("![图片](");
    await expect(
      frame.locator('img[src*="data:image/png;base64,"]')
    ).toHaveCount(1);

    // 发起真实 PDF 导出并验证服务端返回 200 OK + application/pdf
    await page.getByRole("button", { name: "导出", exact: true }).click();
    const pdfResPromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/pdf") && res.request().method() === "POST"
    );
    await page.getByRole("menuitem", { name: /导出 PDF/u }).click();
    const pdfRes = await pdfResPromise;
    expect(pdfRes.status()).toBe(200);
    expect(pdfRes.headers()["content-type"]).toContain("application/pdf");

    expect(errors).toEqual([]);
  });

  test("场景 5：支持封面主题的封面开关联动预览显隐及 PDF/DOCX 载荷一致性", async ({
    page
  }) => {
    const errors = collectErrors(page);
    await recordRenderEvents(page);
    await page.goto("/");
    await waitForPreviewSettled(page, 0);

    await loadMarkdownBuffer(
      page,
      "cover-report.md",
      [
        "---",
        "title: 智慧水务工程可研报告",
        "author: 规划设计院",
        "document:",
        "  profile: project-report",
        "  projectName: 城市供水改造一期",
        "---",
        "",
        "# 第一章 项目概况",
        "",
        "正文说明内容。"
      ].join("\n")
    );

    const beforeTheme = await renderedCount(page);
    await selectCustomOption(
      page,
      page.getByLabel("预览悬浮指挥条"),
      "预览主题",
      "formal-feasibility"
    );
    await waitForPreviewSettled(page, beforeTheme);

    const closeCoverBtn = page.getByRole("button", {
      name: "关闭封面页",
      exact: true
    });
    await expect(closeCoverBtn).toHaveAttribute("aria-pressed", "true");
    const frame = previewFrame(page);
    await expect(
      frame.locator('[data-semantic-region="cover"]').first()
    ).toBeVisible();

    // 关闭封面后，预览封面隐藏且后续 PDF 请求携带 hideCover: true & includeCover: false
    const beforeHide = await renderedCount(page);
    await closeCoverBtn.click();
    await waitForPreviewSettled(page, beforeHide);

    await expect(
      page.getByRole("button", { name: "开启封面页", exact: true })
    ).toHaveAttribute("aria-pressed", "false");
    await expect(
      frame.locator('[data-semantic-region="cover"]')
    ).toBeHidden();

    await page.getByRole("button", { name: "导出", exact: true }).click();
    const pdfReqPromise = page.waitForRequest(
      (req) =>
        req.url().includes("/api/pdf") && req.method() === "POST"
    );
    const pdfResPromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/pdf") && res.request().method() === "POST"
    );
    await page.getByRole("menuitem", { name: /导出 PDF/u }).click();
    const pdfReq = await pdfReqPromise;
    const pdfRes = await pdfResPromise;
    expect(pdfRes.status()).toBe(200);
    const postedJson = pdfReq.postDataJSON() as {
      hideCover?: boolean;
      includeCover?: boolean;
    };
    expect(postedJson.hideCover).toBe(true);
    expect(postedJson.includeCover).toBe(false);

    expect(errors).toEqual([]);
  });

  test("场景 6：多视口（1440/1000/640）与浅色/深色/省电降级态零溢出与零重叠检查", async ({
    page
  }) => {
    const errors = collectErrors(page);
    await recordRenderEvents(page);
    await page.goto("/");
    await waitForPreviewSettled(page, 0);

    const viewports = [
      { width: 1440, height: 900 },
      { width: 1000, height: 800 },
      { width: 640, height: 800 }
    ];

    // 切换深色与省电降级，依次验证各视口布局无超出及非预期重叠
    await page.getByRole("button", { name: /切换至端砚深色/u }).click();
    await page.getByRole("button", { name: /关闭液态玻璃特效/u }).click();
    await expect(page.locator(".md-ui-root")).toHaveAttribute(
      "data-md-theme",
      "dark"
    );
    await expect(page.locator(".md-ui-root")).toHaveAttribute(
      "data-md-effects",
      "reduced"
    );

    await openOutlineCard(page);
    await page
      .getByRole("button", { name: "固定常驻大纲", exact: true })
      .click();

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      // 清除侧轨按钮焦点并将指针移离左侧窄轨，确保其收拢回 52px 常态宽度
      await page.evaluate(() => {
        (document.activeElement as HTMLElement | null)?.blur?.();
      });
      await page.mouse.move(vp.width - 24, 120);
      await page.waitForTimeout(350);

      const layoutReport = await page.evaluate(() => {
        const rail = document.querySelector(".md-ui-liquid-rail__row");
        const dock = document.querySelector(".md-ui-studio-dock");
        const outline = document.querySelector(".md-ui-outline-panel");
        const boxOf = (el: Element | null) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return {
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
            width: r.width,
            height: r.height
          };
        };
        return {
          vw: window.innerWidth,
          vh: window.innerHeight,
          rail: boxOf(rail),
          dock: boxOf(dock),
          outline: boxOf(outline)
        };
      });

      expect(layoutReport.rail).not.toBeNull();
      expect(layoutReport.dock).not.toBeNull();
      expect(layoutReport.outline).not.toBeNull();
      expect(layoutReport.rail!.bottom).toBeLessThanOrEqual(layoutReport.vh);
      expect(layoutReport.dock!.right).toBeLessThanOrEqual(layoutReport.vw);
      expect(layoutReport.outline!.right).toBeLessThanOrEqual(layoutReport.vw);
      expect(layoutReport.outline!.bottom).toBeLessThanOrEqual(layoutReport.vh);
      // 窄轨与固定大纲横向不能互相踩踏
      expect(layoutReport.outline!.left).toBeGreaterThanOrEqual(
        layoutReport.rail!.right - 1
      );
    }

    expect(errors).toEqual([]);
  });

  test("场景 7：跨平台几何不变量（Select 对齐、ECharts 限宽与去重报错、中窄屏单行 Dock 与三方零重叠）", async ({
    page
  }) => {
    const errors = collectErrors(page);
    await recordRenderEvents(page);
    await page.goto("/");
    await waitForPreviewSettled(page, 0);

    // 1. 底部「预览主题」Select Portal 浮层左缘对齐且不超出视口
    const themeTrigger = page.getByRole("combobox", {
      name: "预览主题",
      exact: true
    });
    await themeTrigger.click();
    const themePopover = page.locator(".md-ui-select__popover.is-portaled");
    await expect(themePopover).toBeVisible();
    const themeGeom = await page.evaluate(() => {
      const trigger = document.querySelector(
        '[role="combobox"][aria-label="预览主题"]'
      );
      const popover = document.querySelector(".md-ui-select__popover.is-portaled");
      if (!trigger || !popover) return null;
      const t = trigger.getBoundingClientRect();
      const p = popover.getBoundingClientRect();
      return {
        vw: window.innerWidth,
        vh: window.innerHeight,
        deltaX: Math.abs(p.left - t.left),
        p
      };
    });
    expect(themeGeom).not.toBeNull();
    expect(themeGeom!.deltaX).toBeLessThanOrEqual(20);
    expect(themeGeom!.p.left).toBeGreaterThanOrEqual(-1);
    expect(themeGeom!.p.top).toBeGreaterThanOrEqual(-1);
    expect(themeGeom!.p.right).toBeLessThanOrEqual(themeGeom!.vw + 1);
    expect(themeGeom!.p.bottom).toBeLessThanOrEqual(themeGeom!.vh + 1);
    await page.keyboard.press("Escape");
    await expect(themePopover).toBeHidden();

    // 2. 1000×800 纯预览视口下，底部控制条保持单行且不溢出视口
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.waitForTimeout(250);
    const dockMetrics = await page.evaluate(() => {
      const dock = document.querySelector(".md-ui-studio-dock");
      if (!dock) return null;
      const r = dock.getBoundingClientRect();
      return {
        vw: window.innerWidth,
        left: r.left,
        right: r.right,
        height: r.height
      };
    });
    expect(dockMetrics).not.toBeNull();
    expect(dockMetrics!.left).toBeGreaterThanOrEqual(-1);
    expect(dockMetrics!.right).toBeLessThanOrEqual(dockMetrics!.vw + 1);
    expect(dockMetrics!.height).toBeLessThanOrEqual(54);

    // 3. 回到标准桌面视口并展开编辑区与格式工具栏，校验 Front Matter 与 ECharts 工作室不变式
    await page.setViewportSize({ width: 1440, height: 900 });
    await ensureFormatToolbarOpen(page);

    await page
      .getByRole("button", { name: "编辑 Front Matter 封面与元数据" })
      .click();
    const fmDialog = page.getByRole("dialog", {
      name: /Front Matter 封面与文档元数据/u
    });
    await expect(fmDialog).toBeVisible();
    const fmSelects = fmDialog.getByRole("combobox");
    if ((await fmSelects.count()) > 0) {
      const firstFmTrigger = fmSelects.first();
      await firstFmTrigger.click();
      const fmPopover = page.locator(".md-ui-select__popover.is-portaled");
      await expect(fmPopover).toBeVisible();
      const fmTriggerBox = await firstFmTrigger.boundingBox();
      const fmPopoverBox = await fmPopover.boundingBox();
      expect(fmTriggerBox).not.toBeNull();
      expect(fmPopoverBox).not.toBeNull();
      expect(Math.abs(fmPopoverBox!.x - fmTriggerBox!.x)).toBeLessThanOrEqual(20);
      expect(fmPopoverBox!.x + fmPopoverBox!.width).toBeLessThanOrEqual(1441);
      await page.keyboard.press("Escape");
    }
    await fmDialog.getByRole("button", { name: "取消", exact: true }).click();
    await expect(fmDialog).toBeHidden();

    // 切换到 ECharts 工作室：检验图表限宽拟合与损坏 YAML 单条去重错误提示
    await page.getByRole("button", { name: "打开 ECharts 图表编辑器" }).click();
    const echartsDialog = page.getByRole("dialog", {
      name: /ECharts 数据可视化图表工作室/u
    });
    await expect(echartsDialog).toBeVisible();
    const chartImg = echartsDialog.locator(
      '.studio-live-preview__svg img[src^="blob:"]'
    );
    await expect(chartImg).toBeVisible({ timeout: 20_000 });
    const chartBox = await chartImg.boundingBox();
    const canvasBox = await echartsDialog
      .locator(".md-ui-studio-dialog__preview-canvas")
      .boundingBox();
    expect(chartBox).not.toBeNull();
    expect(canvasBox).not.toBeNull();
    expect(chartBox!.width).toBeLessThanOrEqual(canvasBox!.width + 2);
    expect(chartBox!.height).toBeLessThanOrEqual(canvasBox!.height + 2);

    const echartsTextarea = echartsDialog.getByRole("textbox", {
      name: /ECharts 数据可视化图表工作室源码输入框/u
    });
    await echartsTextarea.fill("{{{broken");
    await expect(
      echartsDialog.locator(".md-ui-studio-dialog__diagnostics p")
    ).toHaveCount(1, { timeout: 15_000 });
    await expect(
      echartsDialog.locator(".studio-live-preview__error")
    ).toBeVisible();
    await echartsDialog.getByRole("button", { name: "取消", exact: true }).click();
    await expect(echartsDialog).toBeHidden();

    // 4. 640×800 窄屏：编辑区展开 + 固定大纲开启，三方严格不重叠且不超视口
    await openOutlineCard(page);
    await page
      .getByRole("button", { name: "固定常驻大纲", exact: true })
      .click();
    await page.setViewportSize({ width: 640, height: 800 });
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur?.();
    });
    await page.mouse.move(620, 120);
    await page.waitForTimeout(350);

    const narrowReport = await page.evaluate(() => {
      const editor = document.querySelector(".md-ui-editor-pane");
      const rail = document.querySelector(".md-ui-liquid-rail__row");
      const outline = document.querySelector(".md-ui-outline-panel");
      if (!editor || !rail || !outline) return null;
      return {
        vw: window.innerWidth,
        editor: editor.getBoundingClientRect().toJSON(),
        rail: rail.getBoundingClientRect().toJSON(),
        outline: outline.getBoundingClientRect().toJSON()
      };
    });
    expect(narrowReport).not.toBeNull();
    expect(narrowReport!.editor.right).toBeLessThanOrEqual(
      narrowReport!.rail.left + 1
    );
    expect(narrowReport!.rail.right).toBeLessThanOrEqual(
      narrowReport!.outline.left + 1
    );
    expect(narrowReport!.outline.right).toBeLessThanOrEqual(
      narrowReport!.vw + 1
    );

    expect(errors).toEqual([]);
  });
});
