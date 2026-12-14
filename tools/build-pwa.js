/*!
 * 组装可部署的 PWA 目录：dist/pwa/
 * 只需把整个目录上传到任意 HTTPS 静态托管（GitHub Pages / Netlify / Vercel / Cloudflare Pages）。
 *
 * 运行：node tools/build-pwa.js
 */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "dist", "pwa");
const FILES = [
  "index.html",
  "styles.css",
  "core.js",
  "qbf.js",
  "llm-kit.js",
  "samples.js",
  "app.js",
  "manifest.webmanifest",
  "sw.js"
];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

let bytes = 0;
FILES.forEach((file) => {
  const target = path.join(OUT, file);
  fs.copyFileSync(path.join(ROOT, file), target);
  bytes += fs.statSync(target).size;
});

const iconsSource = path.join(ROOT, "icons");
const iconsTarget = path.join(OUT, "icons");
fs.mkdirSync(iconsTarget, { recursive: true });
fs.readdirSync(iconsSource).forEach((file) => {
  const target = path.join(iconsTarget, file);
  fs.copyFileSync(path.join(iconsSource, file), target);
  bytes += fs.statSync(target).size;
});

const vendorTarget = path.join(OUT, "vendor");
fs.cpSync(path.join(ROOT, "vendor"), vendorTarget, { recursive: true });
function dirSize(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).reduce((sum, entry) => {
    const target = path.join(dir, entry.name);
    return sum + (entry.isDirectory() ? dirSize(target) : fs.statSync(target).size);
  }, 0);
}
bytes += dirSize(vendorTarget);

/* Netlify / Cloudflare Pages 会读取这个文件；GitHub Pages 忽略它，无副作用 */
fs.writeFileSync(
  path.join(OUT, "_headers"),
  [
    "/sw.js",
    "  Cache-Control: public, max-age=0, must-revalidate",
    "/manifest.webmanifest",
    "  Content-Type: application/manifest+json",
    ""
  ].join("\n"),
  "utf8"
);

console.log("已生成 dist/pwa（" + (bytes / 1024).toFixed(0) + " KB）");
console.log("部署：把 dist/pwa 整个目录上传到 HTTPS 静态托管，或直接拖进 Netlify Drop。");
