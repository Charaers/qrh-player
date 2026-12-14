/*!
 * 组装移动端 Web 目录（Capacitor 的 webDir）。
 * 把根目录的播放器文件复制到 mobile/www，保持单一来源：只改根目录，不手改 www。
 *
 * 运行：node tools/build-mobile.js
 */
const fs = require("node:fs");
const path = require("node:path");
const QBF = require("../qbf.js");

const ROOT = path.join(__dirname, "..");
const MOBILE = path.join(ROOT, "mobile");
const WWW = path.join(MOBILE, "www");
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

const args = process.argv.slice(2);
const bankIndex = args.indexOf("--bank");
const bankFile = bankIndex >= 0 ? args[bankIndex + 1] : null;
let bank = null;
if (bankFile) {
  bank = JSON.parse(fs.readFileSync(path.resolve(bankFile), "utf8"));
  const check = QBF.validate(bank);
  if (!check.ok) {
    console.error("题库未通过 QBF 校验：");
    check.errors.slice(0, 10).forEach((item) => console.error("  " + item.path + " " + item.message));
    process.exit(1);
  }
}

fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(WWW, { recursive: true });

let bytes = 0;
FILES.forEach((file) => {
  const source = path.join(ROOT, file);
  const target = path.join(WWW, file);
  fs.copyFileSync(source, target);
  bytes += fs.statSync(target).size;
});

/* 预置题库：直接写进 index.html 的 __QBF_BANK__，打开 App 即见 */
if (bank) {
  const indexPath = path.join(WWW, "index.html");
  let html = fs.readFileSync(indexPath, "utf8");
  const embed = '<script>window.__QBF_BANK__ = ' + JSON.stringify(bank).replace(/<\/script/gi, "<\\/script") + ";</script>\n    ";
  html = html.replace('<script src="samples.js"></script>', (match) => match + "\n    " + embed);
  fs.writeFileSync(indexPath, html, "utf8");
}

const iconsSource = path.join(ROOT, "icons");
const iconsTarget = path.join(WWW, "icons");
fs.mkdirSync(iconsTarget, { recursive: true });
fs.readdirSync(iconsSource).forEach((file) => {
  fs.copyFileSync(path.join(iconsSource, file), path.join(iconsTarget, file));
  bytes += fs.statSync(path.join(iconsTarget, file)).size;
});

const vendorTarget = path.join(WWW, "vendor");
fs.cpSync(path.join(ROOT, "vendor"), vendorTarget, { recursive: true });

fs.writeFileSync(
  path.join(MOBILE, "www", "README.txt"),
  "此目录由 node tools/build-mobile.js 自动生成，请勿直接修改；改根目录的播放器文件后重新运行。\n",
  "utf8"
);

console.log("已生成 mobile/www（" + (bytes / 1024).toFixed(0) + " KB）");
console.log("下一步：cd mobile && npm install && npx cap add android（或 ios）");
