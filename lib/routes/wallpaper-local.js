/**
 * /Xsdsh-purge-next/* 路由：本机壁纸（猫猫页「叼进来」挑的那个文件）。
 *
 * 客户端契约在 src/ui/features/cat/runtime.ts：
 *   GET            → 读当前记录；没记录时 exists:false
 *   POST  {path}   → 校验路径后写入
 *   DELETE         → 清除记录
 * 返回体一律与 LocalWallpaper 对齐：{ ok, path, name, kind, exists, ext?, mtime?, error? }。
 *
 * 记录落在 $DSH_HOME/Xsdsh-purge-core/cat-wallpaper.json，只存路径字符串，不碰被引用的文件。
 * 读盘失败（文件被移走/无权限）不是异常：exists:false 就是答案，客户端据此清掉预览。
 */
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, extname, isAbsolute, join } from "node:path";
import * as core from "../core.js";
import { readJsonBody, sendJson } from "./http.js";

const VIDEO_EXT = new Set([".mp4", ".webm", ".mov", ".m4v"]);
const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".avif"]);

function storePaths() {
  const dir = join(core.findDshHome(), "Xsdsh-purge-core");
  return { dir, file: join(dir, "cat-wallpaper.json") };
}

/** 读出记录的路径字符串；文件不存在、内容坏掉都返回空串（不是错误）。 */
function readStoredPath() {
  try {
    const { file } = storePaths();
    if (!existsSync(file)) return "";
    const data = JSON.parse(readFileSync(file, "utf8"));
    return typeof data?.path === "string" ? data.path : "";
  } catch {
    // 记录坏掉等价于没记录：下一次 POST 会重写，不需要在这里抛。
    return "";
  }
}

/** 把路径变成客户端要的形状。文件不在了 → exists:false 但 path/name 仍回传，用户能看见选的是哪个。 */
function describe(filePath) {
  if (!filePath) return { ok: true, path: "", name: "", kind: "", exists: false };
  const ext = extname(filePath).toLowerCase();
  const kind = VIDEO_EXT.has(ext) ? "video" : IMAGE_EXT.has(ext) ? "image" : "";
  const base = { ok: true, path: filePath, name: basename(filePath), kind, exists: false, ext };
  try {
    const stat = statSync(filePath);
    if (!stat.isFile()) return base;
    return { ...base, exists: true, mtime: Math.floor(stat.mtimeMs) };
  } catch {
    // 文件被移走、盘符不在、权限不足：都属于「这条记录暂时用不了」，交给客户端降级。
    return base;
  }
}

function validatePath(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return { error: "路径不能为空" };
  if (!isAbsolute(text)) return { error: "需要绝对路径" };
  if (!existsSync(text)) return { error: "文件不存在" };
  const ext = extname(text).toLowerCase();
  if (!VIDEO_EXT.has(ext) && !IMAGE_EXT.has(ext)) return { error: `不支持的格式：${ext || "(无扩展名)"}` };
  return { path: text };
}

export function registerWallpaperLocal(register) {
  register({
    kind: "exact",
    path: "/Xsdsh-purge-next/wallpaper-local",
    handler: async (request, response) => {
      if (request.method === "GET") {
        sendJson(response, 200, describe(readStoredPath()));
        return;
      }
      if (request.method === "POST") {
        try {
          const body = await readJsonBody(request);
          const checked = validatePath(body?.path);
          if (checked.error) {
            sendJson(response, 400, { ok: false, error: checked.error });
            return;
          }
          const { dir, file } = storePaths();
          mkdirSync(dir, { recursive: true });
          writeFileSync(file, JSON.stringify({ path: checked.path }, null, 2), "utf8");
          sendJson(response, 200, describe(checked.path));
        } catch (e) {
          sendJson(response, 500, { ok: false, error: String(e && e.message ? e.message : e) });
        }
        return;
      }
      if (request.method === "DELETE") {
        try {
          const { file } = storePaths();
          rmSync(file, { force: true });
          sendJson(response, 200, describe(""));
        } catch (e) {
          sendJson(response, 500, { ok: false, error: String(e && e.message ? e.message : e) });
        }
        return;
      }
      response.writeHead(405, { allow: "GET, POST, DELETE" });
      response.end();
    },
  }, "Xsdsh-purge-next: wallpaper-local");
}
