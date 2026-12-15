#!/usr/bin/env node
/**
 * 工程文档一致性校验脚本：面向本地与 CI 的跨平台文档门禁。
 *
 * 覆盖四类确定性检查：
 *   1. [[双链]] 完整性（存在性与同名歧义检查，自动剔除代码块与行内代码）；
 *   2. 编号唯一性与连续性（A<N> / D<N> / M<NN> / NN / R<N> 文件编号及 C<N> 约束引用）；
 *   3. Frontmatter 完整性与枚举校验（AGENTS.md、ROADMAP.md 与 docs/**，排除历史自动生成的 releases/v*.md）；
 *   4. Markdown 与 HTML 本地相对路径链接存在性检查（文件或目录存在性）。
 *
 * 用法：
 *   node scripts/docs-check.mjs            校验当前仓库
 *   node scripts/docs-check.mjs <目录>     校验指定根目录
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** 遍历仓库时跳过的构建输出、依赖与临时目录。 */
const IGNORED_DIRECTORIES = new Set([
  "node_modules",
  ".git",
  "dist",
  "coverage",
  "output",
  "tmp",
  "_refs",
  "storybook-static",
  ".local",
  "playwright-report",
  "test-results",
  "release"
]);

/** AGENTS.md §10.3 声明的合法 frontmatter type 枚举。 */
export const VALID_DOC_TYPES = new Set([
  "index",
  "architecture",
  "decision",
  "milestone",
  "research-report",
  "review-record",
  "guide",
  "progress",
  "archive",
  "roadmap",
  "agents-guide"
]);

/** AGENTS.md §10.3 声明的合法 frontmatter status 枚举（另允许 draft-v<N>）。 */
export const VALID_DOC_STATUSES = new Set([
  "draft",
  "active",
  "accepted",
  "completed",
  "superseded",
  "archived"
]);

const DRAFT_VERSION_PATTERN = /^draft-v[1-9]\d*$/u;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;

/** 受编号连续性治理的 docs 子目录配置。 */
const NUMBERED_COLLECTIONS = [
  {
    label: "architecture/A<N>",
    dir: "docs/architecture",
    filePattern: /^A0*([1-9]\d*)-.*\.md$/u,
    formatNumber: (n) => `A${n}`
  },
  {
    label: "decisions/D<N>",
    dir: "docs/decisions",
    filePattern: /^D0*([1-9]\d*)-.*\.md$/u,
    formatNumber: (n) => `D${n}`
  },
  {
    label: "milestones/M<NN>",
    dir: "docs/milestones",
    filePattern: /^M0*([1-9]\d*)-.*\.md$/u,
    formatNumber: (n) => `M${String(n).padStart(2, "0")}`
  },
  {
    label: "research/NN",
    dir: "docs/research",
    filePattern: /^0*([1-9]\d*)-.*\.md$/u,
    formatNumber: (n) => String(n).padStart(2, "0")
  },
  {
    label: "reviews/R<N>",
    dir: "docs/reviews",
    filePattern: /^R0*([1-9]\d*)-.*\.md$/u,
    formatNumber: (n) => `R${n}`
  }
];

/** 统一路径分隔符为正斜杠，保证跨平台输出一致。 */
function toPosixPath(filePath) {
  return filePath.replace(/\\/gu, "/");
}

/**
 * 递归收集指定目录下的全部 Markdown 文件（相对 rootDir 的 POSIX 路径）。
 *
 * @param {string} rootDir 仓库根目录
 * @returns {string[]} 排序后的相对路径列表
 */
export function collectMarkdownFiles(rootDir) {
  const results = [];

  function walk(currentDir) {
    for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (IGNORED_DIRECTORIES.has(entry.name)) continue;
        walk(join(currentDir, entry.name));
      } else if (entry.isFile() && entry.name.endsWith(".md")) {
        results.push(toPosixPath(relative(rootDir, join(currentDir, entry.name))));
      }
    }
  }

  walk(rootDir);
  return results.sort();
}

/**
 * 解析文档顶部的 YAML frontmatter 字段。
 *
 * @param {string} content Markdown 文件全文
 * @returns {{ exists: boolean, closed: boolean, fields: Record<string, string> }} 解析结果
 */
export function extractFrontmatter(content) {
  const normalized = content.replace(/\r\n/gu, "\n");
  if (!normalized.startsWith("---\n")) {
    return { exists: false, closed: false, fields: {} };
  }
  const endIndex = normalized.indexOf("\n---", 3);
  if (endIndex === -1) {
    return { exists: true, closed: false, fields: {} };
  }
  const rawBlock = normalized.slice(4, endIndex);
  const fields = {};
  for (const line of rawBlock.split("\n")) {
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/u);
    if (match) {
      const value = match[2].trim().replace(/^["'](.*)["']$/u, "$1");
      fields[match[1]] = value;
    }
  }
  return { exists: true, closed: true, fields };
}

/**
 * 逐行剥离围栏代码块与行内代码，保留原始行号供精准报错与链接提取。
 *
 * @param {string} content Markdown 文件全文
 * @returns {{ lineNumber: number, text: string }[]} 清洗后的非代码行列表
 */
export function stripCodeFromLines(content) {
  const lines = content.replace(/\r\n/gu, "\n").split("\n");
  const result = [];
  let inFence = false;
  let fenceChar = "";

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trimStart();
    const fenceMatch = trimmed.match(/^(```+|~~~+)/u);
    if (fenceMatch) {
      const markerChar = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = markerChar;
      } else if (markerChar === fenceChar) {
        inFence = false;
        fenceChar = "";
      }
      continue;
    }
    if (inFence) continue;
    // 剔除行内反引号片段，避免代码示例中的 [[...]] 或 [a](b) 产生误报
    const withoutInlineCode = line.replace(/`[^`]*`/gu, "");
    result.push({ lineNumber: index + 1, text: withoutInlineCode });
  }
  return result;
}

/**
 * 从清洗后的文本中提取 [[target]] 双链引用。
 *
 * @param {string} content Markdown 文件全文
 * @returns {{ lineNumber: number, raw: string, target: string }[]} 双链列表
 */
export function extractWikilinks(content) {
  const links = [];
  for (const { lineNumber, text } of stripCodeFromLines(content)) {
    for (const match of text.matchAll(/\[\[([^\]]+)\]\]/gu)) {
      const raw = match[1];
      const target = raw.split(/[|#]/u)[0].trim();
      if (target) {
        links.push({ lineNumber, raw, target });
      }
    }
  }
  return links;
}

/**
 * 从清洗后的文本中提取 Markdown 链接与 HTML src/href 本地相对引用。
 *
 * @param {string} content Markdown 文件全文
 * @returns {{ lineNumber: number, href: string }[]} 链接列表
 */
export function extractMarkdownLinks(content) {
  const links = [];
  for (const { lineNumber, text } of stripCodeFromLines(content)) {
    // 匹配 Markdown 链接与图片：[label](href "title")
    for (const match of text.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+[^)]*)?\)/gu)) {
      links.push({ lineNumber, href: match[1].trim() });
    }
    // 匹配 HTML 内嵌链接与图片：<a href="..."> / <img src="...">
    for (const match of text.matchAll(/<(?:a|img)\b[^>]*?\b(?:href|src)=["']([^"']+)["']/giu)) {
      links.push({ lineNumber, href: match[1].trim() });
    }
  }
  return links;
}

/**
 * 校验目录内编号文件是否从 1 开始连续无重复、无断号。
 *
 * @param {string} dirPath 目录绝对路径
 * @param {RegExp} filePattern 从文件名提取数字的正则（第 1 捕获组为编号）
 * @param {(num: number) => string} formatNumber 编号格式化函数
 * @returns {{ duplicates: string[], gaps: string[], numbers: number[] }} 校验结果
 */
export function checkNumberSequence(dirPath, filePattern, formatNumber) {
  if (!existsSync(dirPath)) {
    return { duplicates: [], gaps: [], numbers: [] };
  }
  const counts = new Map();
  for (const entry of readdirSync(dirPath, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const match = entry.name.match(filePattern);
    if (!match) continue;
    const num = Number.parseInt(match[1], 10);
    counts.set(num, (counts.get(num) ?? 0) + 1);
  }
  const numbers = [...counts.keys()].sort((a, b) => a - b);
  const duplicates = numbers.filter((num) => counts.get(num) > 1).map(formatNumber);
  const gaps = [];
  if (numbers.length > 0) {
    let expected = 1;
    for (const num of numbers) {
      while (expected < num) {
        gaps.push(formatNumber(expected));
        expected += 1;
      }
      expected = num + 1;
    }
  }
  return { duplicates, gaps, numbers };
}

/** 判断状态值是否符合 AGENTS.md §10.3 约定。 */
export function isValidStatus(status) {
  return VALID_DOC_STATUSES.has(status) || DRAFT_VERSION_PATTERN.test(status);
}

/** 判断是否为外部协议或纯锚点链接（不校验本地文件存在性）。 */
function isExternalOrAnchorHref(href) {
  return /^(?:https?:|mailto:|tel:|data:|file:|#)/iu.test(href);
}

/**
 * 执行全库工程文档一致性检查。
 *
 * @param {string} [rootDir=repositoryRoot] 仓库根目录
 * @returns {{ issues: { file: string, line: number, category: string, message: string }[], checkedFiles: number }} 检查报告
 */
export function checkDocs(rootDir = repositoryRoot) {
  const issues = [];
  const allMdFiles = collectMarkdownFiles(rootDir);
  const basenameIndex = new Map();

  for (const relPath of allMdFiles) {
    const base = basename(relPath, ".md");
    if (!basenameIndex.has(base)) {
      basenameIndex.set(base, []);
    }
    basenameIndex.get(base).push(relPath);
  }

  // 受工程体系检查的主范围：顶层文档与 docs/**（排除自动生成的 releases/v*.md，避免旧历史发版正文干扰）
  const governedFiles = allMdFiles.filter(
    (relPath) =>
      relPath === "README.md" ||
      relPath === "AGENTS.md" ||
      relPath === "ROADMAP.md" ||
      relPath.startsWith("docs/")
  );

  // 1. 收集架构文档中定义的 C<N> 约束编号集合
  const definedConstraints = new Set();
  for (const relPath of governedFiles) {
    if (!relPath.startsWith("docs/architecture/") || relPath.endsWith("/README.md")) continue;
    const text = readFileSync(join(rootDir, relPath), "utf8");
    for (const { text: lineText } of stripCodeFromLines(text)) {
      for (const match of lineText.matchAll(/\bC([1-9]\d*)\b/gu)) {
        definedConstraints.add(`C${match[1]}`);
      }
    }
  }

  // 2. 校验编号目录的唯一性与连续性
  for (const spec of NUMBERED_COLLECTIONS) {
    const seq = checkNumberSequence(join(rootDir, spec.dir), spec.filePattern, spec.formatNumber);
    for (const dup of seq.duplicates) {
      issues.push({
        file: spec.dir,
        line: 1,
        category: "编号重复",
        message: `${spec.label} 存在重复编号 ${dup}`
      });
    }
    for (const gap of seq.gaps) {
      issues.push({
        file: spec.dir,
        line: 1,
        category: "编号断号",
        message: `${spec.label} 存在断号 ${gap}`
      });
    }
  }

  // 3. 逐文档检查 frontmatter、双链、本地相对链接与 C<N> 约束引用
  for (const relPath of governedFiles) {
    const absPath = join(rootDir, relPath);
    const content = readFileSync(absPath, "utf8");
    const isAutoReleaseNote = /^docs\/releases\/v.+\.md$/u.test(relPath);
    const isReadme = relPath === "README.md";

    // 3a. Frontmatter 完整性与枚举校验（顶层 README 与自动生成的版本发布说明不强制 frontmatter）
    if (!isReadme && !isAutoReleaseNote) {
      const fm = extractFrontmatter(content);
      if (!fm.exists || !fm.closed) {
        issues.push({
          file: relPath,
          line: 1,
          category: "frontmatter",
          message: "缺少完整的 YAML frontmatter（--- ... ---）"
        });
      } else {
        for (const required of ["title", "type", "status", "updated"]) {
          if (!fm.fields[required]) {
            issues.push({
              file: relPath,
              line: 1,
              category: "frontmatter",
              message: `frontmatter 缺少必填字段 ${required}`
            });
          }
        }
        if (fm.fields.type && !VALID_DOC_TYPES.has(fm.fields.type)) {
          issues.push({
            file: relPath,
            line: 1,
            category: "frontmatter",
            message: `非法 type 值 "${fm.fields.type}"`
          });
        }
        if (fm.fields.status && !isValidStatus(fm.fields.status)) {
          issues.push({
            file: relPath,
            line: 1,
            category: "frontmatter",
            message: `非法 status 值 "${fm.fields.status}"`
          });
        }
        if (fm.fields.updated && !DATE_PATTERN.test(fm.fields.updated)) {
          issues.push({
            file: relPath,
            line: 1,
            category: "frontmatter",
            message: `updated 日期格式应为 YYYY-MM-DD，当前为 "${fm.fields.updated}"`
          });
        }
      }
    }

    // 3b. [[...]] 双链存在性与歧义检查
    for (const link of extractWikilinks(content)) {
      if (link.target.includes("/")) {
        const directPath = join(rootDir, link.target);
        const mdPath = join(rootDir, `${link.target}.md`);
        if (!existsSync(directPath) && !existsSync(mdPath)) {
          issues.push({
            file: relPath,
            line: link.lineNumber,
            category: "悬空双链",
            message: `[[${link.raw}]] 指向的路径不存在`
          });
        }
      } else {
        const hits = basenameIndex.get(link.target) ?? [];
        if (hits.length === 0) {
          issues.push({
            file: relPath,
            line: link.lineNumber,
            category: "悬空双链",
            message: `[[${link.raw}]] 未找到同名文档`
          });
        } else if (hits.length > 1) {
          issues.push({
            file: relPath,
            line: link.lineNumber,
            category: "双链歧义",
            message: `[[${link.raw}]] 命中多个同名文档：${hits.join(", ")}`
          });
        }
      }
    }

    // 3c. 本地相对链接与图片路径存在性检查
    for (const link of extractMarkdownLinks(content)) {
      if (isExternalOrAnchorHref(link.href)) continue;
      const cleanPath = link.href.split("#")[0].split("?")[0];
      if (!cleanPath) continue;
      const resolvedTarget = resolve(dirname(absPath), cleanPath);
      if (!existsSync(resolvedTarget)) {
        issues.push({
          file: relPath,
          line: link.lineNumber,
          category: "失效路径",
          message: `相对路径不存在：${link.href}`
        });
      }
    }

    // 3d. 受治理核心工程文档的 C<N> 约束引用合法性检查
    const isCoreGovernanceDoc =
      relPath === "AGENTS.md" ||
      relPath === "ROADMAP.md" ||
      /^docs\/(?:architecture|decisions|milestones|research|reviews)\//u.test(relPath);
    if (isCoreGovernanceDoc) {
      for (const { lineNumber, text: lineText } of stripCodeFromLines(content)) {
        for (const match of lineText.matchAll(/\bC([1-9]\d*)\b/gu)) {
          const id = `C${match[1]}`;
          if (!definedConstraints.has(id)) {
            issues.push({
              file: relPath,
              line: lineNumber,
              category: "未定义约束",
              message: `引用了未在 docs/architecture/ 中定义的约束编号 ${id}`
            });
          }
        }
      }
    }
  }

  return { issues, checkedFiles: governedFiles.length };
}

function main() {
  const targetArg = process.argv[2];
  const rootDir = targetArg ? resolve(targetArg) : repositoryRoot;
  const { issues, checkedFiles } = checkDocs(rootDir);

  if (issues.length > 0) {
    for (const issue of issues) {
      process.stderr.write(
        `${issue.file}:${issue.line} [${issue.category}] ${issue.message}\n`
      );
    }
    process.stderr.write(`\n文档一致性检查失败：共发现 ${issues.length} 处问题（已扫描 ${checkedFiles} 份文档）。\n`);
    process.exitCode = 1;
    return;
  }

  process.stdout.write(`文档一致性检查通过：已核验 ${checkedFiles} 份文档，零死链、零编号冲突、frontmatter 合规。\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
