import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/**
 * PR 变更门控脚本：判断当前改动是否需要执行完整的三平台 Web E2E 与 Electron 冒烟测试。
 *
 * 设计原则（默认保守）：
 * - 非 pull_request 事件（如 workflow_dispatch）始终返回 `run_e2e=true`；
 * - 未检测到任何变更或校验过程异常时始终返回 `run_e2e=true`；
 * - 仅当全部变更文件均为「纯文档/治理文件」或「仅改动顶层 `version` 字段的 package.json」时，
 *   才返回 `run_e2e=false`，使纯文档与纯发版 PR 可秒级放行必需状态检查而不遗漏真实代码测试。
 */

const PACKAGE_JSON_VERSION_FILES = new Set([
  "package.json",
  "apps/desktop/package.json"
]);

/**
 * 判断路径是否属于绝对不影响运行时、构建产物或 E2E 夹具的纯文档与治理路径。
 *
 * @param {string} rawPath Git 返回的相对文件路径
 * @returns {boolean} 是否为纯文档/治理文件
 */
export function isAlwaysNonRuntimeDocPath(rawPath) {
  const normalized = rawPath.replace(/\\/gu, "/").trim();
  if (!normalized) {
    return false;
  }
  if (/^docs\//u.test(normalized)) {
    return true;
  }
  if (/^\.agents\//u.test(normalized) || /^\.claude\//u.test(normalized)) {
    return true;
  }
  if (/^\.github\/ISSUE_TEMPLATE\//u.test(normalized)) {
    return true;
  }
  if (normalized === "themes/THEME_NOTICE.md") {
    return true;
  }
  return /^(?:README|AGENTS|CLAUDE|ROADMAP|CHANGELOG|LICENSE|NOTICE)(?:\.md)?$/u.test(
    normalized
  );
}

/**
 * 递归深比较两个 JSON 解析值是否完全相等。
 *
 * @param {unknown} left 左侧值
 * @param {unknown} right 右侧值
 * @returns {boolean} 是否深层等价
 */
function deepEqualJson(left, right) {
  if (Object.is(left, right)) {
    return true;
  }
  if (
    typeof left !== "object" ||
    left === null ||
    typeof right !== "object" ||
    right === null
  ) {
    return false;
  }
  if (Array.isArray(left) !== Array.isArray(right)) {
    return false;
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    if (left.length !== right.length) {
      return false;
    }
    for (let i = 0; i < left.length; i += 1) {
      if (!deepEqualJson(left[i], right[i])) {
        return false;
      }
    }
    return true;
  }
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) {
    return false;
  }
  for (const key of leftKeys) {
    if (!Object.hasOwn(right, key)) {
      return false;
    }
    if (!deepEqualJson(left[key], right[key])) {
      return false;
    }
  }
  return true;
}

/**
 * 判断 package.json 是否“至多只修改了顶层 version 字段”。
 * 若 JSON 无法解析、非普通对象或修改了依赖/脚本/引擎等任意其他字段，均保守返回 false。
 *
 * @param {string | undefined} baseText 基线文件内容
 * @param {string | undefined} headText 当前分支文件内容
 * @returns {boolean} 是否仅改动 version 字段
 */
export function isVersionOnlyPackageJsonChange(baseText, headText) {
  if (typeof baseText !== "string" || typeof headText !== "string") {
    return false;
  }
  try {
    const baseObj = JSON.parse(baseText);
    const headObj = JSON.parse(headText);
    if (
      typeof baseObj !== "object" ||
      baseObj === null ||
      Array.isArray(baseObj) ||
      typeof headObj !== "object" ||
      headObj === null ||
      Array.isArray(headObj)
    ) {
      return false;
    }
    const baseWithoutVersion = { ...baseObj };
    const headWithoutVersion = { ...headObj };
    delete baseWithoutVersion.version;
    delete headWithoutVersion.version;
    return deepEqualJson(baseWithoutVersion, headWithoutVersion);
  } catch {
    return false;
  }
}

/**
 * 综合事件类型与变更清单，决策是否需要执行完整 E2E 套件。
 *
 * @param {{
 *   eventName: string;
 *   changedFiles: string[];
 *   readBaseAndHead: (filePath: string) => { baseText?: string; headText?: string };
 * }} params 决策输入
 * @returns {{ runE2E: boolean; reason: string }} 是否需要运行及中文原因
 */
export function shouldRunE2E({ eventName, changedFiles, readBaseAndHead }) {
  if (eventName !== "pull_request") {
    return {
      runE2E: true,
      reason: `非 pull_request 事件（${eventName || "unknown"}），默认全量执行 E2E`
    };
  }
  if (!Array.isArray(changedFiles) || changedFiles.length === 0) {
    return {
      runE2E: true,
      reason: "未获取到变更文件列表，保守全量执行 E2E"
    };
  }

  for (const rawFile of changedFiles) {
    const filePath = rawFile.replace(/\\/gu, "/").trim();
    if (!filePath) {
      continue;
    }
    if (isAlwaysNonRuntimeDocPath(filePath)) {
      continue;
    }
    if (PACKAGE_JSON_VERSION_FILES.has(filePath)) {
      const { baseText, headText } = readBaseAndHead(filePath);
      if (isVersionOnlyPackageJsonChange(baseText, headText)) {
        continue;
      }
      return {
        runE2E: true,
        reason: `${filePath} 包含除 version 以外的字段变更`
      };
    }
    return {
      runE2E: true,
      reason: `触及运行/构建/测试或工作流文件：${filePath}`
    };
  }

  return {
    runE2E: false,
    reason: "全部变更仅涉及文档或发版版本号，跳过重型 E2E 与桌面冒烟"
  };
}

function runGit(args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function parseCliArgs(argv) {
  const result = {
    eventName: process.env.GITHUB_EVENT_NAME ?? "",
    baseRef: process.env.GITHUB_BASE_REF ?? "main",
    githubOutput: process.env.GITHUB_OUTPUT ?? ""
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    const next = argv[i + 1];
    if (token === "--event" && next) {
      result.eventName = next;
      i += 1;
    } else if (token === "--base" && next) {
      result.baseRef = next;
      i += 1;
    } else if (token === "--github-output" && next) {
      result.githubOutput = next;
      i += 1;
    }
  }
  return result;
}

function main() {
  const { eventName, baseRef, githubOutput } = parseCliArgs(
    process.argv.slice(2)
  );

  let decision;
  if (eventName !== "pull_request") {
    decision = shouldRunE2E({
      eventName,
      changedFiles: [],
      readBaseAndHead: () => ({})
    });
  } else {
    try {
      const originBase = `origin/${baseRef}`;
      const mergeBase = runGit(["merge-base", originBase, "HEAD"]);
      const diffOutput = runGit([
        "diff",
        "--name-only",
        "--diff-filter=ACDMRT",
        mergeBase,
        "HEAD"
      ]);
      const changedFiles = diffOutput
        .split(/\r?\n/u)
        .map((line) => line.trim())
        .filter(Boolean);

      decision = shouldRunE2E({
        eventName,
        changedFiles,
        readBaseAndHead: (filePath) => {
          let baseText;
          let headText;
          try {
            baseText = execFileSync("git", ["show", `${mergeBase}:${filePath}`], {
              encoding: "utf8"
            });
          } catch {
            baseText = undefined;
          }
          const absHeadPath = path.resolve(process.cwd(), filePath);
          if (existsSync(absHeadPath)) {
            headText = readFileSync(absHeadPath, "utf8");
          }
          return { baseText, headText };
        }
      });
    } catch (error) {
      decision = {
        runE2E: true,
        reason: `解析 PR 变更清单失败，保守全量执行 E2E：${error instanceof Error ? error.message : String(error)}`
      };
    }
  }

  console.log(`[ci-e2e-filter] run_e2e=${decision.runE2E} (${decision.reason})`);
  if (githubOutput) {
    appendFileSync(githubOutput, `run_e2e=${decision.runE2E}\n`, "utf8");
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  main();
}
