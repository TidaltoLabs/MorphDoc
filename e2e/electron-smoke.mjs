import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * 跨平台 Electron 桌面端真实渲染与核心工作室冒烟测试脚本。
 *
 * 覆盖内容：
 * 1. 验证桌面 preload IPC 桥接（morphDocDesktop）、平台标识与离线主题列表；
 * 2. 验证底部「预览主题」Select Portal 浮层左缘对齐与视口收敛；
 * 3. 验证展开编辑区 -> 格式工具栏 -> ECharts 工作室离线预览渲染及预览图片裁切不溢出；
 * 4. 捕获全程 pageerror 与严重 console.error，失败时输出截图至 e2e/test-results/electron-smoke-failure.png。
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");

const rootRequire = createRequire(path.join(repoRoot, "package.json"));
const desktopRequire = createRequire(
  path.join(repoRoot, "apps/desktop/package.json")
);

const { _electron: electron } = rootRequire("@playwright/test");
const executablePath = desktopRequire("electron");
const mainEntry = path.join(repoRoot, "apps/desktop/dist/main.js");
const failureScreenshotPath = path.join(
  repoRoot,
  "e2e/test-results/electron-smoke-failure.png"
);

// 隔离每次运行的用户数据目录，避免污染宿主机真实配置或遗留状态
const userDataDir = mkdtempSync(
  path.join(os.tmpdir(), "morphdoc-electron-smoke-")
);

const launchArgs = [mainEntry, `--user-data-dir=${userDataDir}`];
if (process.platform === "linux") {
  // GitHub Ubuntu 等无特权命名空间容器需要禁用沙箱以拉起 Chromium
  launchArgs.push("--no-sandbox", "--disable-gpu-sandbox");
}

const pageErrors = [];
const consoleErrors = [];
const failedRequests = [];

let electronApp;
let windowRef;

try {
  electronApp = await electron.launch({
    executablePath,
    args: launchArgs,
    env: {
      ...process.env,
      NODE_ENV: "production"
    }
  });

  const window = await electronApp.firstWindow({ timeout: 30_000 });
  windowRef = window;

  window.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });
  window.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  window.on("response", (resp) => {
    if (resp.status() >= 400) {
      failedRequests.push({ url: resp.url(), status: resp.status() });
    }
  });

  await window.waitForLoadState("domcontentloaded");
  await window.waitForSelector(".md-ui-workspace", { timeout: 20_000 });

  // 等待内置离线预览帧完成首轮渲染
  const previewFrame = window.frameLocator('iframe[title="文档内容预览"]');
  await previewFrame.locator("#write").waitFor({ state: "visible", timeout: 20_000 });
  await window.waitForTimeout(800);

  // 1. 校验 preload IPC 桥接、平台标识与离线主题数量
  const expectedDesktopPlatform =
    process.platform === "darwin"
      ? "darwin"
      : process.platform === "win32"
        ? "win32"
        : "linux";
  const expectedUiPlatform =
    process.platform === "darwin"
      ? "macos"
      : process.platform === "win32"
        ? "windows"
        : "web";

  const bridgeCheck = await window.evaluate(async () => {
    const api = window.morphDocDesktop;
    if (!api) {
      return { ok: false, reason: "morphDocDesktop 未挂载" };
    }
    const themePayload = await api.listThemes();
    const themeList = Array.isArray(themePayload)
      ? themePayload
      : Array.isArray(themePayload?.themes)
        ? themePayload.themes
        : [];
    const rootEl = document.querySelector(".md-ui-root");
    return {
      ok: true,
      platform: api.platform,
      dataPlatform: rootEl?.getAttribute("data-md-platform") ?? null,
      themeCount: themeList.length
    };
  });

  if (!bridgeCheck.ok) {
    throw new Error(`桌面 preload 桥接异常：${bridgeCheck.reason}`);
  }
  if (bridgeCheck.platform !== expectedDesktopPlatform) {
    throw new Error(
      `桌面平台标识不匹配：期望 ${expectedDesktopPlatform}，实际 ${bridgeCheck.platform}`
    );
  }
  if (bridgeCheck.dataPlatform !== expectedUiPlatform) {
    throw new Error(
      `宿主 UI 平台属性不匹配：期望 ${expectedUiPlatform}，实际 ${bridgeCheck.dataPlatform}`
    );
  }
  if (bridgeCheck.themeCount < 15) {
    throw new Error(
      `离线内置主题数量异常：期望 >= 15，实际 ${bridgeCheck.themeCount}`
    );
  }

  // 2. 校验底部「预览主题」Select Portal 浮层左缘对齐与视口收敛
  const themeTrigger = window.locator('[role="combobox"][aria-label="预览主题"]');
  await themeTrigger.click();
  const popover = window.locator(".md-ui-select__popover.is-portaled");
  await popover.waitFor({ state: "visible", timeout: 5_000 });
  const viewportSize = await window.evaluate(() => ({
    width: window.innerWidth,
    height: window.innerHeight
  }));
  const triggerBox = await themeTrigger.boundingBox();
  const popoverBox = await popover.boundingBox();
  if (!triggerBox || !popoverBox) {
    throw new Error("未能读取预览主题下拉框或浮层的几何包围盒");
  }
  if (Math.abs(popoverBox.x - triggerBox.x) > 20) {
    throw new Error(
      `预览主题浮层横向未对齐：trigger.x=${triggerBox.x}, popover.x=${popoverBox.x}`
    );
  }
  if (
    popoverBox.x < -1 ||
    popoverBox.y < -1 ||
    popoverBox.x + popoverBox.width > viewportSize.width + 1 ||
    popoverBox.y + popoverBox.height > viewportSize.height + 1
  ) {
    throw new Error(
      `预览主题浮层超出视口边界：${JSON.stringify(popoverBox)} in ${JSON.stringify(viewportSize)}`
    );
  }
  await window.keyboard.press("Escape");

  // 3. 校验编辑区展开、格式工具栏与 ECharts 工作室离线预览及视口适配
  await window.getByRole("button", { name: "编辑", exact: true }).click();
  await window.locator(".cm-content").waitFor({ state: "visible", timeout: 10_000 });
  await window.getByRole("button", { name: /格式工具栏/u }).click();
  await window.getByRole("button", { name: "打开 ECharts 图表编辑器" }).click();

  const studioDialog = window.locator(".md-ui-studio-dialog");
  await studioDialog.waitFor({ state: "visible", timeout: 10_000 });
  const studioImg = studioDialog.locator("img.studio-live-preview__img");
  await studioImg.waitFor({ state: "visible", timeout: 15_000 });

  const canvasBox = await studioDialog
    .locator(".md-ui-studio-dialog__preview-canvas")
    .boundingBox();
  const imgBox = await studioImg.boundingBox();
  if (!canvasBox || !imgBox) {
    throw new Error("未能获取 ECharts 工作室画布或预览图的包围盒");
  }
  if (imgBox.width > canvasBox.width + 2 || imgBox.height > canvasBox.height + 2) {
    throw new Error(
      `ECharts 预览图溢出画布区域：img=${imgBox.width}x${imgBox.height}, canvas=${canvasBox.width}x${canvasBox.height}`
    );
  }

  await studioDialog.getByRole("button", { name: "取消" }).click();
  await studioDialog.waitFor({ state: "hidden", timeout: 5_000 });

  // 允许未执行 build:font-pack 时的可选公文字体缺省 404，其余任何核心资产失败或 JS 控制台错误一律拦截
  const unexpectedFailedRequests = failedRequests.filter(
    (item) => !item.url.includes("/_shared/official-fonts/")
  );
  const resource404Text =
    "Failed to load resource: the server responded with a status of 404 (Not Found)";
  const unexpectedConsoleErrors = consoleErrors.filter((text) => {
    if (text === resource404Text && unexpectedFailedRequests.length === 0) {
      return false;
    }
    return true;
  });

  if (
    pageErrors.length > 0 ||
    unexpectedFailedRequests.length > 0 ||
    unexpectedConsoleErrors.length > 0
  ) {
    throw new Error(
      `运行时发生未预期控制台/页面错误：pageErrors=${JSON.stringify(pageErrors)}, unexpectedConsoleErrors=${JSON.stringify(unexpectedConsoleErrors)}, unexpectedFailedRequests=${JSON.stringify(unexpectedFailedRequests)}`
    );
  }

  // 通过冒烟后清理上次可能残留的失败截图
  rmSync(failureScreenshotPath, { force: true });

  console.log(
    JSON.stringify(
      {
        status: "passed",
        platform: bridgeCheck.platform,
        uiPlatform: bridgeCheck.dataPlatform,
        themeCount: bridgeCheck.themeCount,
        selectAlignDeltaPx: Number(Math.abs(popoverBox.x - triggerBox.x).toFixed(2)),
        chartImgSize: `${Math.round(imgBox.width)}x${Math.round(imgBox.height)}`,
        canvasSize: `${Math.round(canvasBox.width)}x${Math.round(canvasBox.height)}`,
        optionalFontMissesCount: failedRequests.length
      },
      null,
      2
    )
  );
} catch (error) {
  if (windowRef) {
    try {
      mkdirSync(path.dirname(failureScreenshotPath), { recursive: true });
      await windowRef.screenshot({ path: failureScreenshotPath });
      console.error(`失败现场截图已保存至：${failureScreenshotPath}`);
    } catch {
      // 窗口可能尚未打开或已销毁，忽略截图异常
    }
  }
  console.error("Electron 桌面端冒烟测试失败：", error);
  process.exitCode = 1;
} finally {
  if (electronApp) {
    try {
      await electronApp.close();
    } catch {
      // 忽略关闭异常，保证后续临时目录清理
    }
  }
  rmSync(userDataDir, { recursive: true, force: true });
}
