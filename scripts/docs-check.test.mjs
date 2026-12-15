import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  checkDocs,
  checkNumberSequence,
  extractFrontmatter,
  extractMarkdownLinks,
  extractWikilinks
} from "./docs-check.mjs";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** 在临时目录构造最小合法文档骨架并写入自定义文件，测试结束后清理。 */
function withTempRepo(files, callback) {
  const root = mkdtempSync(join(tmpdir(), "morphdoc-docs-check-"));
  try {
    for (const [relPath, content] of Object.entries(files)) {
      const fullPath = join(root, relPath);
      mkdirSync(dirname(fullPath), { recursive: true });
      writeFileSync(fullPath, content, "utf8");
    }
    return callback(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function validFrontmatter(type = "guide", status = "active") {
  return `---\ntitle: 测试文档\ntype: ${type}\nstatus: ${status}\nupdated: 2026-12-15\n---\n\n`;
}

test("真实仓库工程文档一致性检查全部通过", () => {
  const report = checkDocs(repositoryRoot);
  assert.deepEqual(report.issues, []);
  assert.ok(report.checkedFiles > 0);
});

test("extractFrontmatter 正确解析字段并识别未闭合头部", () => {
  const ok = extractFrontmatter("---\ntitle: 示例\ntype: guide\nstatus: active\nupdated: 2026-12-15\n---\n正文");
  assert.equal(ok.exists, true);
  assert.equal(ok.closed, true);
  assert.equal(ok.fields.type, "guide");

  const unclosed = extractFrontmatter("---\ntitle: 未闭合\n正文");
  assert.equal(unclosed.exists, true);
  assert.equal(unclosed.closed, false);
});

test("extractWikilinks 与 extractMarkdownLinks 自动忽略围栏代码块和行内代码", () => {
  const markdown = [
    "正文双链 [[A1-core]] 与 [有效链接](docs/guide.md#锚点)。",
    "行内示例 `[[不存在]]` 与 `![图](missing.png)` 应忽略。",
    "```markdown",
    "[[代码块双链]]",
    "[代码块链接](nope.md)",
    "```"
  ].join("\n");

  assert.deepEqual(
    extractWikilinks(markdown).map((item) => item.target),
    ["A1-core"]
  );
  assert.deepEqual(
    extractMarkdownLinks(markdown).map((item) => item.href),
    ["docs/guide.md#锚点"]
  );
});

test("checkNumberSequence 检出重复编号与断号", () => {
  withTempRepo(
    {
      "docs/decisions/D1-first.md": "# D1\n",
      "docs/decisions/D1-dup.md": "# D1 dup\n",
      "docs/decisions/D3-third.md": "# D3\n"
    },
    (root) => {
      const result = checkNumberSequence(
        join(root, "docs/decisions"),
        /^D0*([1-9]\d*)-.*\.md$/u,
        (n) => `D${n}`
      );
      assert.deepEqual(result.duplicates, ["D1"]);
      assert.deepEqual(result.gaps, ["D2"]);
    }
  );
});

test("checkDocs 检出悬空双链、失效路径、未定义约束与非法 frontmatter", () => {
  withTempRepo(
    {
      "README.md": "# 根说明\n<img src=\"docs/missing.png\" />\n",
      "AGENTS.md": `${validFrontmatter("agents-guide")}引用了 [[missing-doc]] 与 C99。\n`,
      "ROADMAP.md": `${validFrontmatter("roadmap")}[失效链接](docs/none.md)\n`,
      "docs/architecture/A1-core.md": `${validFrontmatter("architecture", "draft-v2")}| C1 | 约束 |\n`,
      "docs/bad-fm.md": "---\ntitle: 错枚举\ntype: unknown\nstatus: weird\nupdated: bad-date\n---\n"
    },
    (root) => {
      const { issues } = checkDocs(root);
      const categories = new Set(issues.map((item) => item.category));
      assert.ok(categories.has("悬空双链"));
      assert.ok(categories.has("失效路径"));
      assert.ok(categories.has("未定义约束"));
      assert.ok(categories.has("frontmatter"));
      assert.ok(issues.some((item) => item.file === "AGENTS.md" && item.message.includes("C99")));
      assert.ok(issues.some((item) => item.file === "docs/bad-fm.md" && item.message.includes("unknown")));
    }
  );
});

test("checkDocs 对规范完整的临时仓库返回零问题", () => {
  withTempRepo(
    {
      "README.md": "# 项目\n<a href=\"docs/guide.md#sec\">指南</a>\n",
      "AGENTS.md": `${validFrontmatter("agents-guide")}遵守 [[A1-core]] 中的 C1。\n`,
      "ROADMAP.md": `${validFrontmatter("roadmap")}见 [[M01-init]]。\n`,
      "docs/guide.md": `${validFrontmatter("guide")}# 指南\n`,
      "docs/architecture/A1-core.md": `${validFrontmatter("architecture", "accepted")}| C1 | 约束 |\n`,
      "docs/milestones/M01-init.md": `${validFrontmatter("milestone", "completed")}参考 C1。\n`,
      "docs/releases/v1.0.0.md": "# 发布说明（免 frontmatter）\n"
    },
    (root) => {
      const { issues } = checkDocs(root);
      assert.deepEqual(issues, []);
    }
  );
});
