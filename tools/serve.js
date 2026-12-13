/*!
 * 零依赖静态服务器 —— 本地预览 / PWA 安装 / 手机同局域网访问。
 *
 *   node tools/serve.js             # http://127.0.0.1:8080
 *   node tools/serve.js 8123        # 指定端口
 *   node tools/serve.js 8080 --lan  # 绑定 0.0.0.0，手机可通过局域网 IP 打开
 *   node tools/serve.js 8080 --dir dist/pwa   # 只把 PWA 目录作为站点根
 *
 * 注意：PWA 的 Service Worker 只在 http(s) 下生效，file:// 打开时不会注册。
 */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const args = process.argv.slice(2);
const dirIndex = args.indexOf("--dir");
const ROOT = dirIndex >= 0 && args[dirIndex + 1] ? path.resolve(args[dirIndex + 1]) : path.join(__dirname, "..");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".md": "text/markdown; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".txt": "text/plain; charset=utf-8"
};

const portArg = args.find(
  (arg, index) => /^\d+$/.test(arg) && !(dirIndex >= 0 && index === dirIndex + 1)
);
const port = Number(portArg || 8080);
const lan = args.includes("--lan");

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch (error) {
    res.writeHead(400);
    res.end("Bad Request");
    return;
  }

  let filePath = path.normalize(path.join(ROOT, pathname));
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, "index.html");
  }
  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("404 Not Found: " + pathname);
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": "no-cache"
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, lan ? "0.0.0.0" : "127.0.0.1", () => {
  console.log("QRH 已启动：");
  console.log("  本机：http://127.0.0.1:" + port + "/");
  if (lan) {
    Object.values(os.networkInterfaces())
      .flat()
      .filter((item) => item && item.family === "IPv4" && !item.internal)
      .forEach((item) => console.log("  局域网：" + "http://" + item.address + ":" + port + "/"));
  }
  console.log("按 Ctrl+C 停止。PWA 安装需要 https 或 localhost。");
});
