/**
 * ESLint 9 扁平配置 —— 只服务 `npm run lint:ui-hooks`。
 *
 * 背景（2026-11-30）：`package.json` 里 `lint:ui-hooks` 写的是
 *   eslint src/ui --max-warnings=0 --no-inline-config
 * `eslint-plugin-react-hooks@5.2.0` 也一直在 devDependencies 里，
 * 但这棵树（以及远端 4 个提交的完整历史）**从来没有 eslint.config.* 文件**，
 * 于是 ESLint 9 直接报「couldn't find an eslint.config.js」退出 2，
 * `gate` 与 `gate:fast` 卡在这一步，等于这两个门禁从未真正跑通过。
 *
 * 这里只启用这条脚本名字所指的那件事：hooks 调用规则。
 *   - rules-of-hooks  → error。条件分支里调 hook 是运行时崩溃级的真 bug。
 *   - 不启用 exhaustive-deps：它是 warn，而脚本带 --max-warnings=0，
 *     一开就等于要求全量重写依赖数组，属独立重构，不在本条修复范围内。
 *
 * 不引入 @eslint/js 的 recommended（它不是声明的直接依赖，靠传递安装拿到，
 * 不该被隐式依赖）。
 */
import tsParser from "@typescript-eslint/parser";
import reactHooks from "eslint-plugin-react-hooks";

export default [
  {
    ignores: [
      "client.js",
      "node_modules/**",
      "lib/**",
      "docs/**",
      "dist/**",
      "tools/**",
      "test/**",
    ],
  },
  {
    files: ["src/ui/**/*.{js,jsx,ts,tsx}"],
    languageOptions: {
      /* src/ui 里有 .ts/.tsx（interface / type / as）—— ESLint 9 默认解析器
         只认纯 JS，不挂 TS 解析器会得到一堆 "The keyword 'interface' is reserved"。
         @typescript-eslint/parser 同样是既有 devDependency。 */
      parser: tsParser,
      parserOptions: { ecmaVersion: "latest", sourceType: "module", ecmaFeatures: { jsx: true } },
    },
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
    },
  },
];
