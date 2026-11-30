/**
 * 路由对齐：客户端请求的接口必须真在宿主注册表里。
 *
 * 为什么要有这一条：1.0.2 发布后清洗页整片报「补丁目录读取失败：404」——
 * 根因不是后端坏了，而是 src/ui/** 那套界面还写着旧前缀 `/Xsdsh-purge/`（宿主早已
 * 全部改成 `/Xsdsh-purge-next/*`），产物里带着 10 处旧前缀，请求落到 fallback。
 * 单元测试全绿、门禁全绿、宿主日志只有一条 404，谁都没拦住它。
 *
 * 这里的断言只吃「字面量」：客户端用 `"/Xsdsh-purge-next/" + route` 拼的路径，
 * 靠 test-client-bundle 那条「请求了正确服务」兜；本文件管三件事：
 *   1. 产物里不许再出现旧前缀 `/Xsdsh-purge/`；
 *   2. 源码里不许再出现旧前缀；
 *   3. 客户端字面量请求的路径，宿主必须有同名注册（allowlist 显式列出历史欠账）。
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const failures = [];
const ok = (name, cond, extra = "") => {
  if (cond) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    failures.push(name);
    console.log(`FAIL ${name}${extra ? " :: " + extra : ""}`);
  }
};

/** 历史欠账：客户端在打、宿主确实没有的接口。新增一项都要写清为什么。 */
const KNOWN_MISSING = new Set([
  // rewind 的「继续」按钮：lib/ui/rewind/95-install.js 里那段注册是注释掉的，
  // 70-rewind.js 仍留着调用点。按钮不出现，调用不会触发，1.0.x 一直如此。
  "/Xsdsh-purge-next/continue",
  // 猫猫页的本地壁纸：1.0.3 曾给它补过宿主路由，被判定为「多加功能」后撤销。
  // 客户端只有 src/ui/features/cat/runtime.ts 一处按需调用，宿主没有这条路由时
  // 就是 404 —— 与 1.0.2 及更早版本行为一致，不新增能力。
  "/Xsdsh-purge-next/wallpaper-local",
]);

const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

// ── 1. 产物不许带旧前缀 ─────────────────────────────────────────────
const bundle = read("client.js");
const legacyInBundle = (bundle.match(/\/Xsdsh-purge\//g) || []).length;
ok("client.js 不含旧前缀 /Xsdsh-purge/", legacyInBundle === 0, `命中 ${legacyInBundle} 处`);

// ── 2. 源码不许带旧前缀 ─────────────────────────────────────────────
const legacySources = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".backups" || name === "docs") continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full);
      continue;
    }
    if (!/\.(tsx?|jsx?)$/.test(name) || full.endsWith(join("", "client.js"))) continue;
    const text = readFileSync(full, "utf8");
    const n = (text.match(/\/Xsdsh-purge\//g) || []).length;
    if (n) legacySources.push(`${relative(ROOT, full)}:${n}`);
  }
};
walk(join(ROOT, "src"));
walk(join(ROOT, "lib"));
ok("src/ 与 lib/ 的源码不含旧前缀", legacySources.length === 0, legacySources.join(", "));

// ── 3. 客户端字面量 ⊆ 宿主注册表 ∪ allowlist ─────────────────────────
const hostRoutes = new Set();
const collectRoutes = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      collectRoutes(full);
      continue;
    }
    if (!name.endsWith(".js")) continue;
    for (const m of readFileSync(full, "utf8").matchAll(/path:\s*"(\/Xsdsh-purge-next\/[a-zA-Z0-9_\-/]*)"/g)) {
      hostRoutes.add(m[1]);
    }
  }
};
collectRoutes(join(ROOT, "lib"));
ok("宿主注册表非空", hostRoutes.size >= 15, `只有 ${hostRoutes.size} 条`);

const clientRoutes = [...new Set((bundle.match(/\/Xsdsh-purge-next\/[a-zA-Z0-9_\-\/]+/g) || []))]
  // 去掉把路由名当后缀拼的半截路径（例如 "/Xsdsh-purge-next/" 自身）
  .filter((r) => !r.endsWith("/"))
  .map((r) => r.replace(/[?#].*$/, ""));
const missing = clientRoutes.filter((r) => !hostRoutes.has(r) && !KNOWN_MISSING.has(r));
ok("客户端请求的接口都在宿主里", missing.length === 0, missing.join(", "));

// ── 4. allowlist 不许烂在表里 ────────────────────────────────────────
const staleAllow = [...KNOWN_MISSING].filter((r) => hostRoutes.has(r));
ok("allowlist 里没有已实现却仍豁免的接口", staleAllow.length === 0, staleAllow.join(", "));

console.log("");
console.log(`结果: ${pass} PASS / ${failures.length} FAIL`);
if (failures.length) for (const f of failures) console.log(`  - ${f}`);
process.exit(failures.length ? 1 : 0);
