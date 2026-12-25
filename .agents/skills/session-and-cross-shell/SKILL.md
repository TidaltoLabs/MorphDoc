---
name: session-and-cross-shell
description: 新会话启动、上下文压缩后、确认仓库根目录与跨平台 Shell/UTF-8 操作规范、文件修改/删除前对齐确认节奏，或查找 docs/PROGRESS.md、ROADMAP.md、docs/README.md 交接入口时使用。
---

# 会话启动、沟通节奏、跨平台 Shell 与交接入口

本规范适用于仓库根目录及其所有子目录。进入本项目的新会话必须先完整阅读根目录 `AGENTS.md` 与 [docs/PROGRESS.md](../../../docs/PROGRESS.md)。

## 1. 语言与沟通节奏

- 所有解释、询问、进度汇报、提交说明和项目文档必须使用简体中文，代码及必要的技术标识除外。
- 涉及架构调整、新功能模块或明显改变现有实现方向时，先用文字或 Mermaid 对齐设计，等待用户确认后再进入编码。
- 与全局闭环控制对齐（双节点门禁）：目标、验收标准与约束清晰后，端到端闭环推进；纯只读查询、明确 Bug 修复与局部常规改动无需逐文件或逐小步停等确认。
- 代码量较大或跨多阶段任务按阶段汇报可机验结果；仅遇架构分叉、契约冲突或高危/不可逆操作（如破坏性删除、强推、发版打标）时停下确认。
- Mermaid 中的中文标题和节点文字必须使用英文双引号包裹。

## 2. 会话启动只读检查

新会话、上下文压缩后或对当前目录不确定时，在执行其他 Shell 命令前先确认仓库根目录。不得假设固定绝对路径或盘符——协作环境可能是 Windows、macOS 或 Linux，克隆位置因机器而异。可用如下只读方式确认（按当前 Shell 语法改写等价命令）：

```text
git rev-parse --show-toplevel
```

随后依次执行只读检查：

```text
git status --short
git log --oneline -5
读取 docs/PROGRESS.md（显式使用 UTF-8 编码）
```

当前工作区可能包含用户或上一个会话留下的未提交修改。禁止使用 `git reset --hard`、`git checkout --`、`git clean` 等方式丢弃修改，除非用户明确要求。

## 3. 跨平台 Shell 与文件操作

- 不假设固定 Shell 类型（PowerShell、bash、zsh 等均可能）；命令语法跟随当前会话实际使用的 Shell，禁止把某一种 Shell 的专属语法当作硬性要求写入产物、脚本或文档。
- 不要通过绝对路径 `cd` 前缀拼接命令；工具支持时优先使用 `workdir`。
- 子目录操作使用相对路径或直接设置 `workdir`。
- 读取、写入、追加或替换文本文件时显式指定 UTF-8 编码。
- 本地文件修改优先使用补丁工具，避免使用不透明的大段覆盖命令。
- 不执行破坏性删除；如确需删除，先确认精确目标并向用户说明。

## 4. 当前交接入口

项目的实时状态、已完成内容、未提交修改和下一步顺序以 [docs/PROGRESS.md](../../../docs/PROGRESS.md) 为准。新会话不得仅凭 Git 提交标题判断进度。

计划版本和迁移里程碑见 [ROADMAP.md](../../../ROADMAP.md)。通用渲染包与同构产品外壳的架构、调研、决策、里程碑和审查从 [docs/README.md](../../../docs/README.md) 进入（含 [D3](../../../docs/decisions/D3-storybook-first-ui-design-system.md)、[A2](../../../docs/architecture/A2-isomorphic-ui-shell.md) 与 [M03](../../../docs/milestones/M03-ink-wash-ui-and-direct-print.md)）。正式构建按锁文件消费 npm，既有版本规则和发行记录延续使用。
