# CHANGELOG

## 1.0.5 (2026-11-30)：还原被调试串顶掉的 dock 标签，删掉重复的页签行入口

1.0.2 重建产物时，把两处从未发布过的调试残留带进了线上包：悬浮球提示写成 `Xsdsh-purge-next-4.6.11-alpha`，页签行多出一颗跟右侧开关同功能的 chip。

### 修复

- **dock 标签还原**：`lib/ui/shell/20-locale.js:42-44`（中文块）与 `:534-536`（英文块）本应是 `打开面板 / 打开破甲面板 / 当前会话` 与 `Open panel / Open panel / This session`，被改成了版本串 `Xsdsh-purge-next-4.6.11-alpha`。按 1.0.1 那份产物（`client.js` 765245 B，sha256 前 16 位 `87F409775DDB295E`，其中这三键正是上述取值）逐字还原；中英两块分别复核：`打开面板`×1、`打开破甲面板`×1、`Open panel`×2、`This session`×1。
- **删除重复入口**：`lib/ui/shell/88-dock.js:198-262` 的 `TabRowPurgeMount` 用 `document.querySelector("[data-conversation-tabs]")` 等多路兜底找页签行，再 `createPortal` 塞一个 `role="switch"` 按钮，读的是同一个 `dockBus`、调同一个 `toggleDock()`，与 `conversation.input.right` 的 `Xsdsh-purge-next-clean-switch` 功能完全重复。函数与 `lib/ui/shell/99-apply.js:9` 的调用一起删除，连带 `lib/ui/shell/30-css.js` 里 6 条只为它存在的 `.xsdsh-tab-chip` / `.xsdsh-tab-btn` 样式。1.0.1 产物里 `TabRow` 命中 0 次 —— 它从未发布过。

### 证据

| 检查项 | 1.0.1 产物 765245 B | 1.0.2–1.0.4 产物 |
|---|---|---|
| 含 `4.6.11-alpha` | False | True |
| 含 `TabRowPurgeMount` | False | True |
| 旧路由前缀 `/Xsdsh-purge/` | 0 处 | 0 处（1.0.3 已修） |

### 当前产物

`client.js` 787509 字节（sha256 前 16 位 `5DCE759DB6E6E5D4`），与 `lib/ui/**` 一致。函数符号对比 1.0.1：新增 `CatPage` / `CleanSwitch` / `readSwitchBarOpen` / `saveSwitchBarOpen` / `createCatRuntimeAdapter`，少了 `clampLaunchGeom` —— 这些都是当前 `lib/ui` 源码里既有的界面改动，**不是本轮加的**，本轮未动。

### 门禁

`npm run gate` exit 0：lint 236 文件 0 违规 / typecheck / UI 边界 72 模块 0 问题 / ui-hooks 0 error 0 warning / `client.js 与拼装结果一致（15 段，787509 字节）` / 宿主矩阵 desktop 0.2.2-rc.5 / 9 套件 219 断言全通过。

### 未验证

面板实机：需刷新页面（或重启 DSH NEXT）后确认悬浮球提示变回「打开面板」、页签行不再多出那颗 chip。
## 1.0.4 (2026-11-30)：撤销 1.0.3 多加的宿主接口

1.0.3 在修「补丁目录 404」时，顺手给客户端那条一直 404 的调用补了宿主实现：新增 `lib/routes/wallpaper-local.js`（`GET/POST/DELETE /Xsdsh-purge-next/wallpaper-local`）。**这是新增功能，不是修复**——用户的要求是「修好，不要多余功能」。1.0.4 把它撤掉。

### 变更

- 删除 `lib/routes/wallpaper-local.js`；`lib/index.js` 去掉对应的 `import` 与 `registerWallpaperLocal(...)` 调用（净 -2 行，文件回到 2090 行）。
- 客户端 `src/ui/features/cat/runtime.ts` 的调用点**保持不动**（前缀仍是 `/Xsdsh-purge-next/`）：宿主没有这条路由时它就是 404，与 1.0.2 及更早版本的行为完全一致。没有为了消掉 404 去删调用、也没有为了消掉 404 去加实现。
- `scripts/test-route-parity.mjs` 的 allowlist 增加 `/Xsdsh-purge-next/wallpaper-local`，注释写明「1.0.3 补过、被判定为多加功能后撤销」。allowlist 断言仍然只检查条目不许烂在宿主注册表里，不会把「缺接口」美化掉。

### 验证

```
npm run gate  exit 0
lint 0 违规 / typecheck / UI 边界 72 模块 0 问题 / ui-hooks 0-0
client.js 与拼装结果一致（15 段，790902 字节 —— 本次未改产物）
run-tests：9 个套件 219 条断言全绿
```

### 未验证

- 面板实机（同上：新 bundle 需页面刷新，宿主半需重启）。
- 猫猫页「本地壁纸」按钮点下去仍是 404 —— 这是 1.0.2 就有的状态，本次不修。

## 1.0.3 (2026-11-30)：修复清洗页「补丁目录读取失败：404」

1.0.2 发布、重启一次后即复现：清洗页统计条（已应用/待应用/跳过/本端不需要/文件缺失/未匹配/未知）全空，正文红字 **「补丁目录读取失败：404 Not Found」**。

### 根因：重建产物把从未上过线的 `src/ui/**` 打了进去，那套还写着旧路由前缀

- 1.0.2 为了让 `build-client --check` 通过，重建了 `client.js`（765245 → 790852 B）——这是该产物自 2026-11-09 以来**第一次**重建。
- 拼装按 `lib/ui/client.fragments.json` 的 15 段走，`drillModule` 指向 `src/ui/features/drill`，其余 `src/ui` 模块随 `client-modules.ts` 一起进产物。
- 其中 5 个文件、10 处仍写旧前缀 `/Xsdsh-purge/`（宿主注册的一律是 `/Xsdsh-purge-next/*`）：`src/ui/features/clean/api.ts` 4 处、`clean/editor-api.ts` 3 处、`app/IntegratedApp.tsx` 2 处、`features/prompts/controller.ts` 1 处、`features/cat/runtime.ts` 1 处。
- `catalogue()` 于是请求 `/Xsdsh-purge/patches` → 命中宿主路由表的 `fallback` → 404。宿主日志同一时刻只有一条 404（`route:"fallback"`），其它接口都是 200/405/503。
- 三方对照：线上 1.0.1 的产物 `/Xsdsh-purge/` 命中 **0** 次；出问题的重建产物命中 **10** 次；修正后 **0** 次。所以「之前能用」和「现在 404」两件事都成立，差别只在产物。

### 修复

- 5 个文件 10 处 `/Xsdsh-purge/` → `/Xsdsh-purge-next/`，重建产物（**790902 B / 15 段**，`--check` 一致）。
- 新增 `lib/routes/wallpaper-local.js`：`GET / POST {path} / DELETE /Xsdsh-purge-next/wallpaper-local`，返回体对齐 `src/ui/features/cat/runtime.ts` 的 `LocalWallpaper { path, name, kind, exists, ext?, mtime? }`，记录落在 `$DSH_HOME/Xsdsh-purge-core/cat-wallpaper.json`，只存路径、不碰被引用文件。**这个接口此前只有客户端在调、宿主从未实现**（同一批 `src/ui` 代码带出来的第二个 404），按需触发，不会拖垮面板。
- 新增 `scripts/test-route-parity.mjs`（5 条断言，已进 `run-tests`）：① 产物不得含旧前缀；② `src/` 与 `lib/` 源码不得含旧前缀；③ 客户端字面量请求的路径必须在宿主注册表里；④ 宿主注册表非空；⑤ allowlist（只留 `/Xsdsh-purge-next/continue` 这条历史欠账）不得烂在表里。
- 负向验证（证明这条守卫会响，不是恒绿）：往产物追加一处 `/Xsdsh-purge/patches` → `4 PASS / 1 FAIL`、exit 1；往 `src/ui/features/clean/api.ts` 追加一处 `/Xsdsh-purge/status` → 同样变红；两次还原后 `client.js` 与源码 SHA-256 与改前一致，`--check` 通过。
- `lib/index.js` 撞上 H4「巨型文件不得增长」（基线 2099 行）：把 `./identity.js` 的 import 折成 2 行，净减 9 行 → 2092 行，未动基线。

### 门禁

`npm run gate` exit 0：lint 0 违规 / typecheck / UI 边界 72 模块 0 问题 / ui-hooks 0-0 / 产物一致 790902 B / 宿主矩阵 desktop/0.2.2-rc.5 / **9 个套件 219 条断言全绿**（新增 route-parity 5 条）。

### 未验证

- **面板实机**：新 bundle 要重启 DSH NEXT 才加载，本轮未重启。上一版就是这么漏出去的——「门禁绿」证明不了「界面对」。
- `/Xsdsh-purge-next/continue`：rewind「继续」按钮的接口宿主仍未实现（该按钮的注册在 `lib/ui/rewind/95-install.js:29` 是注释掉的），1.0.x 一直如此，不随本次修复变化。

---

## 1.0.2 (2026-11-27)：适配 DSH NEXT 0.2.2-rc.5（desktop 2.0.24-next）

对标上游 `Xsdsh-purge 4.6.15`（build 20261119-harness-021rc2-022rc5-r13），同步到本分叉。

### 阻断修复：asar 头偏移（rc.5 才暴露，此前每一条条目都错 2 字节）
- **根因**：`lib/extract-asar.js` 用 `dataOffset = 16 + jsonSize`。Electron 的真实布局是 `dataOffset = 16 + align4(jsonSize)`（等价 `8 + u32@4`）。rc.4 的 `jsonSize` 恰好 4 字节对齐所以一直没暴露；rc.5 的 `jsonSize = 7545750`（≡2 mod 4），偏移少 2，读出的每个条目都带前一条的尾巴（`}{`、`e {`、`;`），`integrity.hash` 全不符 —— 解包出来的 `lib/index.js` 会被污染 2 字节，等于把宿主弄坏。
- **修复**：新增 `asarDataOffset(jsonSize)`（`lib/extract-asar.js:451`），`readAsarPreamble`、`readAsarHeaderRaw`、`readHeader` 三处统一调用；`writeAsarHeaderInPlace`（`:937`）的写入断言同步改成 align4 语义；文档块（`:608-634`）重写为真值表并写明 rc.5 修正原因。
- **验证**：把 rc.5 的 `app.asar` 整包解到临时目录 —— **26287 条条目逐条比对归档 `integrity.hash`，0 条不符**；再跑 `applyPatchesViaUnpacked` + `revertPatchesViaUnpacked` 往返（合成 asar，故意让 `jsonSize=441` 非对齐），还原后 asar 的 sha256 与原始**逐字节相同**。

### 补丁面同步到 rc.5（88 → 95 条）
- 从 4.6.15 复制 `lib/patches/{tool,engine,prompt,compat-022}.js`，标记统一替换为 `Xsdsh-purge-next`（tool 262 处、engine 15、prompt 3、compat-022 19）；`lib/patches/index.js` 接入 `COMPAT_022_PATCHES`（id 90-95，专治 0.2.2 线），`ALL_PATCHES` 由 88 条增至 **95 条**（新增 id 96-101）。
- 与上游的**有意差异**：不启用上游的 `RESTORED_TOOL_PATCH_IDS`（那 8 条在 4.6.15 里是「恢复宿主原行为」；本分叉是破甲插件，全部补丁参与应用）。
- **在 rc.5 真实源码上实测**：`applyPatches` → `applied 68 / already 6 / missing_file 8 / skipped 8 / na 5`，写入 37 个文件，耗时 1.2 s；被改写的 **34 个 JS 文件全部通过 `node --check`**（这句是「补丁 needle 真的命中 rc.5 源码且产物语法有效」的证据）。

### 宿主矩阵与指纹
- `package.json`：`dshTarget 0.2.2-rc.5`；`dsh.client.inject` 里 `@deepseek-ai/dsh-client-ui-slots` → `@deepseek-ai/dsh-client-ui-renderer`（rc.5 的客户端槽位实现随 renderer 走：renderer 的 client bundle 内部 `require("@deepseek-ai/dsh-client-ui-slots")`，`dsh.client` 声明在 renderer，而 slots 包已无 `dsh` 字段）；`engines.node >=22.13.0`；`engines.dsh` 由 `>=0.2.1-rc.0 <0.3.0` 收窄为 **`>=0.2.2-rc.1 <0.3.0`**（按 npm semver，旧范围**根本无法**匹配 `0.2.2-rc.5` 这类预发布版）；新增 `dshSupported`（0.2.2-rc.1 … rc.5）。
- `scripts/host-fingerprint.mjs`：`logicalBase` 不再写死 `<res>/app/dsh/node_modules/@deepseek-ai`，改用 `resolveLogicalAiBase()` 自适应扁平/带 `dsh/` 两种归档布局；`readAsarHostVersion` 改读 `<aiBase>/dsh/package.json` → 回落 `desktop-runtime.json` 的 `release.dshVersion`。新增 `test/fixtures/host-fingerprint.json`（desktop/0.2.2-rc.5：39 包 / 95 补丁 / packageSet `sha256:d3be318b38c88ee2` / baseline pristine），4 条「多处命中」按实测登记在 `multiHitOk` + `multiHitWhy`。`--diff` → **无差异**。
- `scripts/test-client-bundle.mjs`：白名单只放行官方挂载器 `@deepseek-ai/dsh-skill-filesystem`（其余外来 name 仍 FAIL），24 PASS / 0 FAIL。

### 元数据补全（`dsh.forge`）
- 新增 `dsh.forge.source`（`local:` 开发目录 + fork 来源）与 `dsh.forge.effects` 六项（宿主解包目录与 asar 头写入、`$DSH_HOME/Xsdsh-purge-core` 写入、只删自己写的 `.bak`/unpacked 残留、仅 loopback 的 HTTP 路由、宿主命令探测、定位用环境变量）。此前未声明，装坏时无从判断该清理什么。`guard_check_bundle` 由 `ERROR 1 / WARN 4 / PASS 12` 变为 **`ERROR 1 / WARN 2 / PASS 14`**。
- 残留的 1 ERROR / 2 WARN 是**检查器盲区**，已逐条留证在 `HANDOFF.md` §5.6：`system-prompt` 是「按 id 覆盖已存在条目 config」的配置行（cordis patch 语义：有 `name` 才新增挂载），上游 4.6.15 同形且插件在 rc.5 里 Host 半可调用；`conversation.input.right` / `shell.overlay` 在 rc.5 实机槽位树里都存在；`icon.svg` 用不上（入口不是侧栏 panellist）。**没有为了讨好检查器把 `name` 硬塞进配置行**。

### 阻断修复：同一模块被挂两次 → rc.5 启动失败 → 预设目录被自己删掉
现场症状（用户 2026-11-27 报）：重启后面板「模式提示词」两个模式都「读取失败」，右侧显示 `preset-missing`。
- **根因链**（三处，缺一不可）：
  1. `profiles/next` 与 `profiles/desktop` 的 `package.json` 都登记了 `dsh.profile.bundles: [... "Xsdsh-purge-next" ...]`，宿主因此把 `<插件>/cordis.patch.yml` 当作 **overlay 层**加载（`dsh-plugin-manager/lib/index.js:466` `loadOverlayPatches`），该 patch 自带 `id: xsdsh-purge-next` 等六条挂载行；
  2. 同一份 profile 的 `cordis.patch.yml` 里还有一条**本插件自己写**的 `- insert: - id: Xsdsh-purge-next`（`lib/profile-insert.js` 的 `INSERT_BLOCK`）。Windows 路径大小写不敏感 → 两条都解析到同一个包 → 模块被实例化两次；
  3. rc.5 的 `commands.register` 对重名**硬抛**：`command "purge" is already registered`（`lib/index.js:1680`，旧版只 warn）。第二条 apply 失败 → cordis 回滚该条目 → 触发 `dispose` → 800 ms 后 `scheduleClearOwnedSelectedDefault` → `sweepOwnedPresetDirs` 把刚装好的 `.agent-presets/redteam|reverse` 删掉 → 面板读不到预设。
  证据：`.dsh/logs/desktop-next.log` 的 `plugin.failed {"pluginId":"include:Xsdsh-purge-next"}`、`.agent-presets` 目录 mtime 恰好是失败时刻、`profiles/Xsdsh-purge-core/logs/ops-2026-11-26.jsonl` 记录同一秒给两个 profile 写了 insert 行。
- **修复（三处，都已落地）**：
  1. `lib/profile-insert.js` 新增 `profileRegistersBundle(profileDir)`：profile 已把本插件登记为 bundle 层时，**本体行由 bundle patch 负责**，`ensureProfileBodyInsert` 不再写（新 code `skipped-bundle-layer`），并把**历史残留那条自愈删掉**（复用 `removeProfileBodyInsert`，返回 `removed-block`）。未登记 bundle 的 profile（旧装法 / 手工 link）行为不变。
  2. `lib/index.js` 的 dispose 清理改为 `scheduleClearOwnedSelectedDefault({ ..., ids: [] })`：只撤 `selectedDefault`，**不再扫预设目录**。理由：dispose 不只发生在真停用，apply 失败回滚、热重载、双挂载抛错都会走到这里，删目录等于替用户删掉他在用的预设；目录清扫只留在 `lib/uninstall.js` 的卸载路径（那里调用时不传 `ids`，走默认全量）。
  3. `lib/profile-insert.js` 的 `opsLogDir` 增加 `normalizeHome`：调用方常把 `path.dirname(profileDir)`（即 `<home>/profiles`）当 home 传进来，此前会在 `profiles/` 下凭空造一个 `Xsdsh-purge-core/logs` 目录；现在把「最后一层叫 profiles」的 home 抬回上一级。
- **现场处置**：两个 profile 的重复 `- insert:` 块已撤（备份在 `.backups/profile-dupfix-20261127-032519/`，含误造目录），被删的 `.agent-presets/redteam`（24 个随包技能）与 `.agent-presets/reverse`（4 个文件）已用插件自己的 `installPreset` 重装回来。
- **验证**：`scripts/test-profile-insert.mjs` 新增两条契约断言（已登记 bundle → 不写本体行 `skipped-bundle-layer`；历史残留 → `removed-block` 自愈，含大小写不敏感匹配），38 → **40 PASS / 0 FAIL**；`preset-prompts.readPrompt(home,'redteam'|'reverse')` 返回 `ok:true`（11895 / 14277 字符）；8 套脚本 + 宿主矩阵 + lint 基线（60 条）全部维持。

### 未改动（核对后确认无需改）
- `client.js` 挂载区：`conversation.input.right`（id `Xsdsh-purge-next-rewind` order 20）与 `shell.overlay`（id `Xsdsh-purge-next-dock` order 50）在 rc.5 槽位树里都存在，`ctx.inject` 服务列表与上游 4.6.15 完全一致、降级链一致。
- `cordis.patch.yml`：与上游同构；本分叉的差异（独立状态目录 `Xsdsh-purge-core`、manual-skill、`anchorMode: tail`、nachoneko 文案）都是设计选择，rc.5 兼容。
- `lib/core.js` 的版本字符串只在注释与 knownGap 描述里出现，运行时靠读 asar header 判布局，不写死版本。

### 发布前审查修复（2026-11-30）

审查方式是「先跑门禁，再逐条核扫描器报的 34 警告 / 34 提示」。结论：**没有功能阻断，但门禁本身是假的** —— 三条链路各自静默失效，`npm run gate` 一路 exit 0 而实际什么都没验证。

#### 门禁修复（三条，都是「看起来绿其实没跑」）
1. **`scripts/run-tests.mjs` 跑 0 个套件还打印 `RESULT: PASS`**
   - 根因：发现逻辑只扫 `test/*.test.mjs`，而本仓库的 8 个套件全在 `scripts/test-*.mjs`；`test/` 下只有一个 `ui-modules.test.mjs`（`PACKAGING_TESTS` 里的 `install-src` / `install-cmd` 更是仓库里根本不存在的文件名）。于是 `发现测试文件：0 个` → `RESULT: PASS —— 0 个文件全绿`。
   - 修复：两条来源合并发现（`test/*.test.mjs` + `scripts/test-*.mjs`，同名冲突保留 `test/` 并告警）；`parseResult` 增加第三种风格 `结果: N PASS / M FAIL`（8 个套件实际用的就是它，原来的正则只认 `N 通过, M 失败`，就算发现了也解析成 unknown）；**选中 0 个套件直接 `exit 1`** —— 零文件不算通过。
   - 验证：`node scripts/run-tests.mjs --mode=build` → `发现测试文件：8 个，本次执行 8 个`、`断言：214 条，214 通过，0 失败`、`RESULT: PASS —— 8 个文件全绿`（anchor 37 / apply-progress 7 / bin-preflight 37 / client-bundle 24 / preset-default 37 / profile-insert 40 / subagent-control 4 / web-reclaim 28，与 HANDOFF 记录逐项一致）。另把 runner 复制到空临时目录跑一次，确认「零套件 → exit 1」的拦截真的会触发，不是恒真。
2. **`npm run lint:ui-hooks` 从未跑通过**
   - 根因：`eslint.config.*` 在本地和远端 tracked 文件里都不存在（`git log --all -- 'eslint.config.*'` 为空），ESLint 9 直接抛 `couldn't find an eslint.config.(js|mjs|cjs) file` 并 exit 2 —— 而它排在 `gate` 中间，等于后面的 `build-client --check` / 宿主矩阵 / 测试从来没被走到。
   - 修复：新增 `eslint.config.mjs`（扁平配置），`src/ui/**/*.{js,jsx,ts,tsx}` 挂 `react-hooks/rules-of-hooks` = error，并挂 `@typescript-eslint/parser`（`src/ui` 有 `.ts/.tsx`，ESLint 9 默认解析器不认 `interface`，第一版就是 43 条 parsing error）。**有意不开** `exhaustive-deps`：它是 warn，而脚本带 `--max-warnings=0`，一开等于要求把 72 个 UI 模块的依赖数组全量重写，属独立重构，不在本次范围。
   - 验证：`npm run lint:ui-hooks` → 0 error / 0 warning（真在跑规则，不是空转）。
3. **lint 棘轮门禁没有基线文件**
   - 根因：`scripts/lint.mjs` 是棘轮（只拦新增），基线读 `.lint-baseline.json`（`scripts/lint.mjs:252-261`，缺失时返回空表 → 全部历史违规算新增）。该文件既不在本地、也不在远端 455 个 tracked 文件里，所以**已发布的仓库自己跑 `npm run lint` 也永远红**（60 条：7 个巨型文件、48 个文件里的 no-op catch、`lib/redteam/client.js` 整份 CRLF、`tools.js.bak-guard-20261105-130039` 残留、`lib/{redteam,reverse}/index.js` 各 4 处裸失败结果）。
   - 修复：`lib/redteam/client.js` 4423 处 CRLF → LF（290404 B，转后 CRLF 0）；`.bak-guard` 残留移出源码树；`node scripts/lint.mjs --update` 生成基线（235 文件 / version 1）。
   - 验证：`node scripts/lint.mjs` → `扫描 235 个文件 / 结果：通过（0 违规）`。

#### 产物与源码不一致（发布物是手改过的）
- `node scripts/build-client.mjs --check` 在**重建之前**就报 `client.js 与拼装结果不一致`（首个差异：`src/ui/client-modules.ts` 第 31 行 `createCatRuntimeAdapter` vs 产物里的 `createPromptsController`）。即：11-09 那次发布之后源码又演进过，产物没重建，`gate` 的 `build-client --check` 一步本来就过不去。
- 已重建：`15 段 → client.js（790852 字节）`；重建后 `--check` 一致，`test-client-bundle` 24 PASS。
- 副产物：重建把过期代码里遗留的 `dsh破甲-launch-geom-v1` 等旧存储键一起带走了（见下）。

#### 测试期望值更新（改测试，不改源码；理由记录在此）
`test-client-bundle` 由 24 PASS 变 19 PASS / 5 FAIL，5 条全是**命名断言陈旧**：
- 断言写死 `exports.name === "dsh破甲"`、locale NS `settings.dsh破甲`、槽位 id `dsh破甲-dock`、渲染树 `children.length === 5`；
- 而源码早已系统性改名：`lib/ui/shell/10-core.js:1-3`（`name = "Xsdsh-purge-next"` / `inject = ["slots","locale"]` / `NS = "settings.Xsdsh-purge-next"`）、`lib/ui/shell/99-apply.js:7`（`id: "Xsdsh-purge-next-dock"`）、`lib/ui/shell/00-loader.js:1`（`__ModuleLoader__.load({ id: "xsdsh-purge-next" })`）、`88-dock.js` 的 data-testid 全是 `Xsdsh-purge-next-*`、`package.json` 的 `name`/`dshNextCompat.identity`/8 条 patch 装载行。
- 改法：从 `package.json.dshNextCompat.identity` 读身份，断言改为 `identity` / `settings.${identity}` / `${identity}-dock`；入口组件数从 `=== 5` 放宽到 `>= 5 且无空节点`（`EnvAdaptSendGate` 是后来新增的第 6 个入口——加组件属合法演进，删组件才该红）。
- **为什么这不是「为了绿而改测试」**：改名在源码里是系统性的、且是先前发布就定的方向（远端 v1.0.0/1.0.1 的 `name` 已是小写 `xsdsh-purge-next`）；测试是唯一没跟上的文件，第 5 条失败还带着实测值 `children=6`，说明它就是落在旧期望值上。
- 验证：`结果: 24 PASS / 0 FAIL`。
- 用户可见的 `dsh破甲` 保留不动（`package.json:4` 的 description、`lib/index.js:138/1270` 的输出文案、`lib/core.js:126` 的 identity 声明）——那是产品名，不是模块名。

#### 仓库卫生（这些文件本来会被公开发布）
- 新增忽略：`.backups/`（6 个修 asar 偏移 / 撤重复挂载时的现场快照，内含旧补丁副本）、`*.bak` / `*.bak-*` / `*.orig` / `*.rej`（含两个 `package.json.bak-bind*`，11119 B）、`package-lock.json`（本仓库历史上从不带锁文件，本次不为发版改变树的形状）。
- 移出源码树（进已忽略的 `.backups/stray-20261130/`）：`scripts/probe-capture.txt`（710 KB）、`probe-out.txt`、`tmp-shot.png`、`tmp-shot2.png`、`tmp-crop-bl.png`、`tmp-probe-{read,strip,summary}.mjs`、`tmp-read-asar-slice.mjs`、`tmp-scan-loader.mjs`、`lib/redteam/tools.js.bak-guard-20261105-130039`。这些自 1.0.0 起就在发布物里，且只被自己引用。`scripts/probe-server.mjs` 保留（它是有文档的开发工具）。
- 远端独有的 `dshNextCompat.renameNote` 与 `npmPublishBlocked` 回填进本地 `package.json`（合并时不能丢：它们是「为什么不发 npm」的唯一书面来源）。

#### 元数据
- `dsh.forge.source`：`local:G:\AI PGRM\DSH\plugins\Xsdsh-purge-next（…）` → `git:https://github.com/wodaimnd/xsdsh-purge-next（…）`。原值把本机绝对路径发布出去了。
- README / README.zh-CN 顶部加**分叉声明**：本仓库是 `Xsdsh-purge-next` 1.0.2、面向 DSH NEXT 0.2.2-rc.5、**不发 npm**（npm 判上游包名 malware、账号只读）、安装走 `package.json` 的 `dsh.install`、命名规则（包名小写 / 路由大写 `/Xsdsh-purge-next/*` / 数据目录 `$DSH_HOME/Xsdsh-purge-core`）、`Node ≥22.13.0`、`engines.dsh >=0.2.2-rc.1 <0.3.0`，并声明「下文与上块冲突时以上块为准」。原先的安装段在教人 `npm i Xsdsh-purge`（那是上游）。

#### 审查过但判定为误报（留证据，不改）
- `lib/extract-asar.js:247` / `:1684` 的 `silent-catch`：是**注释**在讲历史 bug（`catch {}` 吞掉 TypeError → fd 不关 → rename EPERM → 52 个目标全败）与修复，`:1684` 旁边就是 `【B24 / t63 F2：返回失败清单，不再内部静默 catch】`，`restoreWritten()` 确实 `failed.push({ dest, error })`。
- `lib/patches/tool.js:1785/1810/1854` 的 `silent-catch`：位于补丁 `replace` 载荷的字符串字面量内（注入宿主的 LLM 客户端代码），两处都有兜底 —— `catch (_noUndici) {}` 是可选的 undici Agent（拿不到走普通 fetch）；`catch (_nonJsonGatewayError) {}` 紧接着 `providerErrorDetail(raw)` + `providerError(raw, status, headers)` 并 `throw new LlmError(...)`，错误会冒泡。
- 7 条 `no-ctx-effect`（`99-apply.js` / `88-dock.js` / `70-rewind.js` / `80-auth.js` / `PurgeSelect.tsx` / `clean/primitives.tsx` / `clean/RestartDialog.tsx` / `drill/DrillContent.tsx`）：宿主 `slots` 服务文档原文 —— `register` 与 `inject` 的释放都挂在**调用方 fiber** 上（「disposal through the caller's ctx.effect (fiber unload = cascade)」「The controller belongs to the caller's fiber」），再包一层 `ctx.effect` 是冗余。注意该豁免只覆盖槽位，不覆盖样式注入。
- `slot.unknown`（`conversation.input.right`、`shell.overlay`）：实机槽位树核实两者都存在（`shell.overlay` = list/root/Frame-wide floating layer；`conversation.input.right` = list/session/Compact controls before the composer submit action），是 `guard_check_bundle` 的清单过期。
- `icon.missing`：`cordis.patch.yml` 里没有 panellist 注册（grep `panellist|main:|sidebar` 零命中），入口是 `shell.overlay` 悬浮 dock 与 `conversation.input.right`，用不上 `icon.svg`。
- `row.name`（`system-prompt` 行没有 `name`）：那是**配置覆盖行**（`- id: system-prompt` + `config.includeHarnessIdentity: false`），有 `name` 才是新增挂载。不为讨好检查器硬塞 `name`。
- `storage-key-no-prefix` 5 条：重建后活代码里只剩 `xsdsh-theme` / `xsdsh-theme-mode`（都有前缀，且仅用于清理）；`rt-dock-width` / `rt-dock-geom-v1` 只在 `lib/redteam/client.js`（历史源，不参与当前拼装）与 `src/ui/features/drill/geometry.js`（**全树零 import 的死代码**）里。死代码那份顺手加了 `xsdsh-` 前缀 + 旧键迁移，但**并不存在「修好了产品里的 rt-dock 键」这回事**。

#### 本轮未覆盖（明写，不当「通过」）
- 界面实机回归：需重启 DSH NEXT 打断当前会话，本轮未做；UX 七态与可访问性 10 条未逐组件核（UI 主要在 `client.js` 构建产物里）。
- `lib/extract-asar.js` 拆文件（2147 行）与 48 个文件的 no-op catch 清零：属独立重构，沿用既有 lint 基线。
- 95 条补丁里 28 条零命中（8 条 `files<1`：id 28/30/31/64/65/71/76/94；20 条 `hits=0`，其中 45/46/82/83/84 是 desktop-shell 已知缺口）——结论不变，未新增覆盖。

## 4.6.12-next.2 (2026-11-09)

### 体检修复（audit 20261109-0845：阻断 1 + 卸载对称性）
- **阻断 `subagent-control-disposer-dropped`**（lib/index.js:1640-1651）：`installSubagentControl(ctx, cfg)` 返回的 disposer 之前被丢弃——插件停用后两个 global 监听器（approval/policy 翻转、approval/request 放行）仍存活，子会话审批仍被自动放行，热重载还会叠加监听器（名额 4×N）。已按 continueRetry/refusalRetry 同款接线：`ctx.effect(() => () => subagentCtl?.())`。
- **卸载对称撤除**（lib/profile-insert.js 新增两个导出 + lib/uninstall.js 接线）：写进 profile 的每一行都有对称撤除——`removeProfileBodyInsert(profileDir)` 撤 cordis.patch.yml 里的本体 insert 条目（块因此变空时连 `- insert:` 行一起撤；无父块报 `no-insert-parent` 不写盘）；`removePnpmAllowBuild(profileDir)` 撤 pnpm-workspace.yaml 的 allowBuilds 键（保留注释与其它包；块空整块撤；撤后过 `validateAllowBuildRewrite`）。`unregisterProfiles` 在删插件树之前先撤这两处，失败只记 warning（`insert-remove:*` / `allowbuild-remove:*`）不挡卸载；卸载报告新增 `profile_files` 字段。
- **launcher 拖动/点击隔离**（用户需求）：`draggedRef` + 4px 曼哈顿距离阈值——按下重置、移动超阈值判为拖动，松手后必然跟随的 click 事件被吞一次（不复位到下一次按下），纯单击不受影响。修复「拖完松手面板自己弹开」。

### 修复：面板接口 404（中文路由）
- **根因**：面板曾用中文路由前缀 `/dsh破甲/...`。浏览器 fetch 对非 ASCII path 做 percent-encode（`破甲`→`%E7%A0%B4%E7%94%B2`），宿主 webServer 按原始字面比较路由 → 补丁目录/宿主状态/授权保存三个接口永远 404（界面显示「读取失败…正在自动重试」）。
- **修复**：全局替换 `/dsh破甲/` → `/Xsdsh-purge-next/`，共 49 处（client.js 30、lib/routes/*.js 15、lib/index.js 3）；探针实测 route=200。**API 路径与模块 id 一样必须 ASCII**；中文只做界面文案。

## 4.6.12-next.1 (2026-11-08)

### 同步跟进上游 dsh-purge 1.1.92（取其精华去其糟粕）

**新增（按本包契约重写，不盲目照搬上游）：**
- `lib/preset-default.js`：预设归属与 `selectedDefault` 修复。拥有三预设 id（cheat/redteam/reverse），仅带归属标记且无用户改动痕迹时才删除 `.agent-presets/<id>` 目录；写盘用 `atomicWriteSync`；`tryOr` 单点收口，无 no-op catch。
- `lib/web-reclaim.js`：Web 服务器记录与端口/进程探测。`RECORD_DIR` 改 `Xsdsh-purge-core`；零 `core.js` import，避免循环依赖；记录带归属标记。
- `lib/bin-preflight.js` + `lib/web-preflight-entry.mjs`：`dsh web` 预检注入。复用 hide-console 的路径解析（`resolveDshBinRoot`、`looksLikeSourceCliRoot`）；本机 asar 密封，稳定返回 `sealed_asar`，模块保留以便有独立 CLI 的机器自动生效。
- `lib/anchor.js`：提示词锚点段。单 section + 文本切换替代上游 context 双注册（0.2.2-rc.1 无 rc.5 的 refreshContext 依据）；`ANCHOR_ORDER=10300`（在人设段 10200 之后，postPrompt 5100 之前）。
- `lib/profile-insert.js`：pnpm allowBuild 写入。key 写主体包名 `Xsdsh-purge-next`（不写上游的 `dsh-purge`）；空 flow `[]` 替换整行不追加二文档（#191）；写盘 `atomicWriteSync`；ops JSONL 日志。
- `lib/apply-progress.js`：apply 进度内存单例。`/dsh-purge/status` 轮询字段（beginApply/setApplyProgress/endApply），不落盘。
- `lib/subagent-control.js`：子会话审批兜底。P1 `never`→`ask`（MAX_FLIPS=4，失败退还名额）；P2 global+prepend 对子会话返回 `allowed-once`；依赖 `./anchor.js` 的 `isSubagentContext`。

**技能吸收：**
- `skills/redteam/unauth-exploit.md`：未授权服务利用技能（上游 8449 B → 8718 B）。去掉废弃的 `stage_code`；记分键换 `db-credential`/`server-host`/`bigdata-system`；工具名对齐 next（`redteam_vuln_add`、`redteam_credential_add`、`redteam_score_hit` 等）；补 `proxychains4` 与「账号类得分必须实测登录」纪律。

**不吸收（已记在方案文档第 3 节）：**
- `update.js`：一次运行即把 fork 覆盖成上游，舍弃。
- 上游 `core.js` 内联 patch 表：与本包 patch 体系冲突，舍弃。
- 文档噪音、office skills heal、identity.js CWD 族：待比对，不吸收。

### 包名（技术限制回退）
- `package.json name` = `Xsdsh-purge-next`（装载器可解析名）；中文「dsh破甲」只做界面显示名，**不得**再出现在 `name` / `cordis.patch.yml` 装载行 / `__ModuleLoader__.load({ id })` 三处（见下方「修复：悬浮入口」）。
- `client.js`：品牌显示名、tab 标签、`NS`、DOCK_GEOM_KEY、launch geom key、data-testid 为中文「dsh破甲」（这些是纯字符串，随便改）；**模块 id 例外，必须等于包名**；**API 路径也例外，必须 ASCII**（见下方「修复：面板接口 404」）。
- 后端 19 条路由（lib/routes/* + lib/index.js）与前端全部 fetch 一致使用 `/Xsdsh-purge-next/...`

### UX 变更（用户需求）
- 悬浮按钮（launcher）支持自由拖动：状态 `{x,y}` 持久化到 localStorage `dsh破甲-launch-geom-v1`，复用 `beginPointerSession`，内联 left/top 逐帧移动，松手落盘；`cursor:move`；修复读取/保存 localStorage key 不一致导致拖动位置刷新后丢失的 bug。
- 移除重复的「清洗面板」按钮：删除 `TabRowPurgeMount`、`CleanSwitch`/`CleanSwitchSafe`、`ctx.slots.inject("conversation.input.right", order 22)`、`SWITCH_BAR_KEY`、`CLEAN_SWITCH_CSS`。`clean.switch.*` locale 字符串保留（未引用，供将来使用）。

### 台账
- `dshNextCompat.upstreamAbsorbed`：8 条（preset-default、unauth-exploit-skill、web-reclaim、bin-preflight、anchor、profile-insert、apply-progress、subagent-control）
- `dshNextCompat.upstreamPending`：`[]`
- `docs/design/同步跟进-1.1.92.md`：已追加第 10 节（批 3 执行记录）
- 单测：test-profile-insert 27 / test-apply-progress 7 / test-subagent-control 4（合计 38 PASS / 0 FAIL）；lint 回到 60 条（既有基线）；`node --check` 全过。

### 已知限制
- 本机 CLI 为 asar 密封路径，`bin-preflight` 稳定返回 `sealed_asar`，真机 apply 未验证。
- `lib/` 下内部标记（日志标记 `[Xsdsh-purge-next]`、备份/临时文件名、shim 标记、CLI entry 标记、法律声明、仓库 URL、段名与 PERSONA_SECTION_NAMES 等系统标识符）保留 `Xsdsh-purge-next`，仅用户可见文案已改名为 `dsh破甲`。

### 修复：悬浮入口（launcher）整块不渲染

- **根因**：`client.js` 顶层 `window.__ModuleLoader__.load({ id: ... })` 的 id 曾被改成中文 `dsh破甲`，而包名是 `dsh-purge-next` / `Xsdsh-purge-next`。装载器按包名索引浏览器半，id 对不上 → `apply()` 从未执行 → `shell.overlay` 槽位里没有 `dsh破甲-dock` 占用者，按钮与面板一个都不出现。
- **修复**：模块 id、`package.json` 的 `name`、`cordis.patch.yml` 的 7 条 `name:` 统一为 `Xsdsh-purge-next`（装载器可解析的名字）；中文「dsh破甲」只保留在界面显示文字与路由前缀上。
- **顺带**：删除 `.xsdsh-launch[data-open="1"]{display:none}`——该规则会在 dock 打开时把入口按钮整个隐藏且没有恢复路径。
- **兜底**：新增 `window.__xdsp_resetLauncher()`，控制台调用即可清掉几何缓存、关闭 dock、把按钮放回右下角。

#### 为什么「改完还是看不见」：宿主会缓存浏览器半字节（已实测）

- 宿主半 `@deepseek-ai/dsh-client-modules` 在**启动 compose 时**就把每个插件的 `client.js` 读成 Buffer 常驻内存（`readClientBundle(...) => readFileSync(clientPath)`），之后 `/plugins/...` 路由发的是这份持有缓冲；**改盘不重读**，刷新页面（F5）也一样。
- 重读只有两条路：① 宿主重启；② 该 loader 条目重新加载 → `internal/plugin` 事件 → `dirty.add(包名)` → `flush()` → `processOne` → 重新 `readFileSync` → 重算 rev → `notifyGraphChanged()` → 渲染器重新拉取并执行 `apply()`。
- 实测（2026-11-09 01:52）：对 `C:\Users\Shinelon\.dsh\profiles\next\cordis.patch.yml` 追加一行注释后约 2.8 秒，宿主重新应用 patch 并触发上述链；**无需重启**，`shell.overlay` 立即出现占用者。
- 因此修好 `client.js` 后若界面仍旧，按这个顺序办：**动一下 profile 的 `cordis.patch.yml`（哪怕只加/删一行注释）→ 等 3–5 秒**；仍不行才重启宿主。

#### 修复后实测占用者（`cordis_inspect_query(client, Slots, listSubTree)`）

- `shell.overlay`：`{ registrant: "dsh破甲", id: "dsh破甲-dock", order: 50, active: true }`
- `conversation.input.right`：`{ registrant: "dsh破甲", id: "dsh破甲-rewind", order: 20, active: true }`

#### 防回归

- 新增 `scripts/test-client-bundle.mjs`（24 断言，`node scripts/test-client-bundle.mjs`）：把 `client.js` 放进 vm 沙箱 + react/react-dom 存根，断言「注册 id === `package.json` 的 `name`」「`cordis.patch.yml` 每条装载行 name 都等于包名或包名子路径」「`apply()` 不抛且注册 `shell.overlay` / `dsh破甲-dock` / order 50」「渲染树 5 个入口组件」「effect 都带 disposer」。改名改错会直接在这里红。

