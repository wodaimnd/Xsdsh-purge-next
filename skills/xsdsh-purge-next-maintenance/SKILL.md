---
name: xsdsh-purge-next-maintenance
description: "Xsdsh-purge-next（红队 / 逆向模式插件）的运维说明书：它往 .dsh 里写了哪些东西、为什么它和 Xsdsh-purge 会撞 82 个同名 tool、改安装体 app.asar 的后果与还原、预设消失（整份从模式下拉消失）怎么查、以及它依赖宿主 @deepseek-ai/dsh-tools 的解析规则。模型要维护/排障本插件，或用户说红队模式、逆向模式不见了时读这一份。"
---

# Xsdsh-purge-next · 运维说明书

## 这个插件是什么

红队模式 + 逆向模式的宿主半身。它自己注册 `Xsdsh-purge-next/redteam/*`、`Xsdsh-purge-next/reverse/*`
若干装载行，并把两套 agent 预设落到 `.dsh/.agent-presets/`。

**版本分支很重要**：本副本是 `4.6.11-next.2`（`dshNextCompat.profileScope: "next"`），
与原版 `Xsdsh-purge`（alpha，跑 desktop profile）**并存但物理隔离**：
状态目录分别是 `.dsh/Xsdsh-purge-core` 与 `.dsh/Xsdsh-purge`。

## 它往 .dsh 里写了什么

| 路径 | 内容 |
|---|---|
| `.dsh/Xsdsh-purge-core/applied.json` | 已应用的 patch 记录（`version` / `sha` / `at` / `restartRequired`） |
| `.dsh/Xsdsh-purge-core/apply-phase.json` | apply 阶段状态（正常应为 `{"phase":"idle"}`） |
| `.dsh/Xsdsh-purge-core/settle-restart.guard` | 一次 settle 的时间戳 |
| `.dsh/Xsdsh-purge-core/installed-rev` | 当前安装的 revision |
| `.dsh/Xsdsh-purge-core/backups/<stamp>/next/Xsdsh-purge/` | 每次 apply 前的整包备份 |
| `.dsh/.agent-presets/{redteam,reverse}/` | 两套 agent 预设（`preset.yml` + `agent.cordis.yml`） |
| `.dsh/redteam/`、`.dsh/reverse/` | 事实库（SQLite）与技能、角色稿 |
| `.dsh/Xsdsh-purge-core/redteam/`、`/reverse/` | 事实库实际落点（见其 `cordis.patch.yml` 的 `dshHomePath(...)`） |

## 最容易踩的三个坑

### 1. 与 Xsdsh-purge 撞 82 个同名 tool

两个包声明了同一批 tool id（`purge`、`rules`、`skills`、`rewind`、`redteam_runtime_config` 等）。
**后注册者静默覆盖前者，没有任何日志。** 两个包本该只留一个。

判别：`node_modules` 里 `Xsdsh-purge` 与 `Xsdsh-purge-next` 是否指向同一目录，或两个都装了。
修法见手册 §3.5（先确认预设里引用的是哪个名字，再删多余那个）。

### 2. 会就地改安装体 app.asar

`dshNextCompat.dirMode` = `"resources/app dir patched in place for dsh-desktop-next"`。
apply 之后 `resources/` 下会同时出现：

```
app.asar                               ← 已被 patch，不再是原版
app.asar.xsdshpurge-bak                ← 原件备份（同尺寸）
app.asar.xsdshpurge-fastpath.json
app.asar.xsdshpurge-flipped.json
```

**还原**：退出 DSH 后把 `app.asar.xsdshpurge-bak` 覆盖回 `app.asar`，并删掉两个 sidecar json。
判断是否处于已 patch 状态：看 `app.asar` 与 `app.asar.xsdshpurge-bak` 的尺寸/mtime 是否不同。

### 3. 它依赖宿主 `@deepseek-ai/dsh-tools`，而那个包只在 asar 里

`lib/redteam/tools.js` 与 `lib/reverse/tools.js` 都用
`createRequire(<候选 profile>/package.json)('@deepseek-ai/dsh-tools')` 去宿主里捞 `defineTool`。
而 `@deepseek-ai/dsh-tools` **在任何 profile 的 node_modules 里都不存在**（只在 `app.asar` 内）。

候选列表里曾经缺 `next`（只有 `web/desktop/default/headless`），导致在 NEXT 下必然解析失败。
现已补上 `next` 与 `DSH_PROFILE_DIR` 两个候选，并且**解析失败不再在模块顶层 throw**——
而是 `return null`，在 `apply` 里只打一行 warn。这是关键：顶层 throw 会让该装载行 `never started`，
进而让 `auditRows` 把**整份预设**判成 broken，模式直接从下拉消失。

> 改这两处之后**必须重启 DSH**（host 把 ESM 缓存在内存里，HMR 的 `watching []` 是空的）。

## 预设消失怎么查

症状：模式下拉里看不到「红队模式」/「逆向模式」，但 `.dsh/.agent-presets/` 下文件都在。

```powershell
# 看日志里到底是哪一行挂了（never started 前面那行就是坏行）
Select-String -Path "$env:USERPROFILE\.dsh\logs\desktop-next.log" `
  -Pattern 'never started|已声明但挂载失败' | Select-Object -Last 20
```

机制：`dsh-agent-preset-registry` 的 `auditRows()` 里任一装载行 `fiber === undefined` →
`record.broken` 被赋值 → `list()` 返回带 `broken` 的行 → **前端模式下拉只列未 broken 的**。
所以一行坏引用 = 整个模式消失，不是少一个工具。

常见坏行原因：
- 引用了不存在的 `exports` 子路径（如 `@deepseek-ai/dsh-tool-subagent-control/list-agents`）
- 引用了旧包名 `Xsdsh-purge/redteam/tools`（本副本应写 `Xsdsh-purge-next/redteam/tools`）
- `@deepseek-ai/dsh-workflow-worker-thread` 在 asar 里不存在（该行必须 `disabled: true`）

完整排查见 `docs/DSH-PLUGIN-FIX-MANUAL.md` §3.1 与 §3.6。

## 相关手册

`docs/MANUAL-INDEX.md` · `docs/DSH-PLUGIN-FIX-MANUAL.md`
