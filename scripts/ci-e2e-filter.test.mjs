import assert from "node:assert/strict";
import test from "node:test";
import {
  isAlwaysNonRuntimeDocPath,
  isVersionOnlyPackageJsonChange,
  shouldRunE2E
} from "./ci-e2e-filter.mjs";

test("识别纯文档与治理白名单路径，绝不误放行代码或夹具路径", () => {
  assert.equal(isAlwaysNonRuntimeDocPath("docs/PROGRESS.md"), true);
  assert.equal(isAlwaysNonRuntimeDocPath("docs/releases/v1.2.4.md"), true);
  assert.equal(isAlwaysNonRuntimeDocPath("README.md"), true);
  assert.equal(isAlwaysNonRuntimeDocPath("CHANGELOG.md"), true);
  assert.equal(isAlwaysNonRuntimeDocPath("ROADMAP.md"), true);
  assert.equal(isAlwaysNonRuntimeDocPath("AGENTS.md"), true);
  assert.equal(isAlwaysNonRuntimeDocPath("CLAUDE.md"), true);
  assert.equal(
    isAlwaysNonRuntimeDocPath(".agents/skills/storybook-ui-design/SKILL.md"),
    true
  );
  assert.equal(
    isAlwaysNonRuntimeDocPath(".claude/skills/storybook-ui-design"),
    true
  );
  assert.equal(isAlwaysNonRuntimeDocPath("themes/THEME_NOTICE.md"), true);

  // 夹具与业务目录中的 Markdown 必须继续触发 E2E
  assert.equal(
    isAlwaysNonRuntimeDocPath("fixtures/markdown/static/diagrams.md"),
    false
  );
  assert.equal(isAlwaysNonRuntimeDocPath("apps/web/README.md"), false);
  assert.equal(isAlwaysNonRuntimeDocPath(".github/workflows/e2e.yml"), false);
});

test("精确区分 package.json 仅改 version 与实质依赖/脚本变更", () => {
  const basePkg = JSON.stringify({
    name: "morphdoc",
    version: "1.2.3",
    scripts: { test: "vitest run" },
    dependencies: { zod: "4.6.7" }
  });
  const versionOnlyPkg = JSON.stringify({
    name: "morphdoc",
    version: "1.2.4",
    scripts: { test: "vitest run" },
    dependencies: { zod: "4.6.7" }
  });
  const scriptChangedPkg = JSON.stringify({
    name: "morphdoc",
    version: "1.2.4",
    scripts: { test: "vitest run --bail=1" },
    dependencies: { zod: "4.6.7" }
  });

  assert.equal(isVersionOnlyPackageJsonChange(basePkg, versionOnlyPkg), true);
  assert.equal(isVersionOnlyPackageJsonChange(basePkg, scriptChangedPkg), false);
  assert.equal(isVersionOnlyPackageJsonChange("{invalid", versionOnlyPkg), false);
});

test("纯文档 PR 与仅改 version + 发行说明的发版 PR 判定跳过重型 E2E", () => {
  const baseRoot = JSON.stringify({ name: "morphdoc", version: "1.2.3" });
  const headRoot = JSON.stringify({ name: "morphdoc", version: "1.2.4" });
  const baseDesktop = JSON.stringify({ name: "desktop", version: "1.2.3" });
  const headDesktop = JSON.stringify({ name: "desktop", version: "1.2.4" });

  const releaseDecision = shouldRunE2E({
    eventName: "pull_request",
    changedFiles: [
      "package.json",
      "apps/desktop/package.json",
      "CHANGELOG.md",
      "ROADMAP.md",
      "docs/PROGRESS.md",
      "docs/WORKFLOW.md",
      "docs/milestones/M04-workbench-studios-and-editing.md",
      "docs/releases/v1.2.4.md"
    ],
    readBaseAndHead: (filePath) =>
      filePath === "package.json"
        ? { baseText: baseRoot, headText: headRoot }
        : { baseText: baseDesktop, headText: headDesktop }
  });
  assert.equal(releaseDecision.runE2E, false);

  const skillGovernanceDecision = shouldRunE2E({
    eventName: "pull_request",
    changedFiles: [
      "AGENTS.md",
      "CLAUDE.md",
      ".agents/skills/docs-and-release-gov/SKILL.md",
      ".claude/skills/docs-and-release-gov"
    ],
    readBaseAndHead: () => ({})
  });
  assert.equal(skillGovernanceDecision.runE2E, false);
});

test("混入源码、夹具、工作流或非 version 的 package.json 修改时必须触发 E2E", () => {
  const codeDecision = shouldRunE2E({
    eventName: "pull_request",
    changedFiles: ["docs/PROGRESS.md", "apps/web/src/App.tsx"],
    readBaseAndHead: () => ({})
  });
  assert.equal(codeDecision.runE2E, true);
  assert.match(codeDecision.reason, /apps\/web\/src\/App\.tsx/u);

  const workflowDecision = shouldRunE2E({
    eventName: "pull_request",
    changedFiles: [".github/workflows/e2e.yml"],
    readBaseAndHead: () => ({})
  });
  assert.equal(workflowDecision.runE2E, true);

  const depDecision = shouldRunE2E({
    eventName: "pull_request",
    changedFiles: ["package.json", "docs/PROGRESS.md"],
    readBaseAndHead: () => ({
      baseText: JSON.stringify({ version: "1.2.3", dependencies: { a: "1.0.0" } }),
      headText: JSON.stringify({ version: "1.2.4", dependencies: { a: "1.1.0" } })
    })
  });
  assert.equal(depDecision.runE2E, true);
});

test("非 pull_request 事件或空变更清单保守返回全量执行 E2E", () => {
  assert.equal(
    shouldRunE2E({
      eventName: "workflow_dispatch",
      changedFiles: ["docs/README.md"],
      readBaseAndHead: () => ({})
    }).runE2E,
    true
  );
  assert.equal(
    shouldRunE2E({
      eventName: "pull_request",
      changedFiles: [],
      readBaseAndHead: () => ({})
    }).runE2E,
    true
  );
});
