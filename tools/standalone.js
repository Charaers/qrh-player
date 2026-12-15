/*!
 * 把整个播放器 + 一个 QBF 题库打包成单个 HTML 文件。
 * 用法：
 *   node tools/standalone.js                              # 生成不带题库的离线版
 *   node tools/standalone.js 题库.qbf.json -o 输出.html    # 生成内嵌题库的单文件版
 * 也可以在代码里 require 后调用 build({ bankFile, outFile })。
 */
const fs = require("node:fs");
const path = require("node:path");
const QBF = require("../qbf.js");

const ROOT = path.join(__dirname, "..");

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), "utf8");
}

function readBinaryBase64(file) {
  return fs.readFileSync(path.join(ROOT, file)).toString("base64");
}

function inlineJs(code) {
  return "<script>\n" + String(code).replace(/<\/script/gi, "<\\/script") + "\n</script>";
}

function inlineCss(code) {
  return "<style>\n" + String(code).replace(/<\/style/gi, "<\\/style") + "\n</style>";
}

/**
 * @param {{bankFile?: string, bank?: object, outFile?: string}} options
 * @returns {string} 输出文件绝对路径
 */
function build(options) {
  const opts = options || {};
  const channel = opts.channel === "stable" ? "stable" : opts.channel === "3.2-test" ? "3.2-test" : "beta";
  let bank = opts.bank || null;
  if (!bank && opts.bankFile) {
    bank = JSON.parse(fs.readFileSync(opts.bankFile, "utf8"));
  }
  if (bank) {
    const check = QBF.validate(bank);
    if (!check.ok) {
      throw new Error("题库未通过 QBF 校验：" + check.errors.map((e) => e.path + " " + e.message).join("；"));
    }
  }

  let html = read("index.html");

  html = html.replace(/<link rel="stylesheet" href="styles\.css" \/>/, () => inlineCss(read("styles.css")));
  html = html.replace(/\s*<link rel="manifest"[^>]*\/>/, "");
  html = html.replace(/\s*<link rel="apple-touch-icon"[^>]*\/>/, "");
  html = html.replace(/<script src="core\.js"><\/script>/, () => inlineJs(read("core.js")));
  html = html.replace(/<script src="qbf\.js"><\/script>/, () => inlineJs(read("qbf.js")));
  html = html.replace(/<script src="llm-kit\.js"><\/script>/, () => inlineJs(read("llm-kit.js")));
  html = html.replace(/<script src="vendor\/katex\/katex\.min\.js"><\/script>/, () => inlineJs(read("vendor/katex/katex.min.js")));
  html = html.replace(/<script src="vendor\/pdfjs\/pdf\.min\.js"><\/script>/, () => inlineJs(read("vendor/pdfjs/pdf.min.js")));
  html = html.replace(/<script src="vendor\/fflate\/fflate\.min\.js"><\/script>/, () => inlineJs(read("vendor/fflate/fflate.min.js")));
  html = html.replace(/<script src="vendor\/7z\/7zz\.wasm\.js"><\/script>/, () => inlineJs(read("vendor/7z/7zz.wasm.js")));
  html = html.replace(/<script src="vendor\/7z\/7zz\.umd\.js"><\/script>/, () => inlineJs(read("vendor/7z/7zz.umd.js")));
  html = html.replace(/<script src="vendor\/i18n\.js"><\/script>/, () => inlineJs(read("vendor/i18n.js")));
  html = html.replace(/<script src="samples\.js"><\/script>/, () => inlineJs(read("samples.js")));
  html = html.replace(
    /<script src="app\.js"><\/script>/,
    () =>
      "<script>window.__QRH_SINGLE_FILE__ = true; window.__QRH_CHANNEL__ = \"" + channel + "\";</script>\n" +
      (bank ? "<script>window.__QBF_BANK__ = " + JSON.stringify(bank).replace(/<\/script/gi, "<\\/script") + ";</script>\n" : "") +
      inlineJs(read("app.js"))
  );

  if (bank && bank.meta && bank.meta.title) {
    const title = escapeHtml(bank.meta.title) + " · QRH";
    html = html.replace(/<title>[\s\S]*?<\/title>/, () => "<title>" + title + "</title>");
    if (bank.meta.description) {
      html = html.replace(
        /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
        () => '<meta name="description" content="' + escapeHtml(bank.meta.description) + '" />'
      );
    }
  }

  const pdfWorker = read("vendor/pdfjs/pdf.worker.min.js").replace(/<\/script/gi, "<\\/script");
  html = html.replace(
    "</body>",
    () =>
      '<script id="pdfWorkerSource" type="text/plain">' +
      pdfWorker +
      "</script>\n" +
      '<div class="footer" style="border:0;padding-top:0">单文件离线版 · 题库格式 QBF 1.1 · 数据保存在本机</div>\n</body>'
  );

  const base = bank && bank.meta && bank.meta.title ? String(bank.meta.title).replace(/[\\/:*?"<>|]/g, "-") : "QRH";
  const outFile = path.resolve(opts.outFile || path.join(ROOT, "dist", base + "-单文件版.html"));
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html, "utf8");
  return outFile;
}

module.exports = { build };

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes("-h") || args.includes("--help")) {
    console.log("用法：node tools/standalone.js [题库.qbf.json] [-o 输出.html]");
    process.exit(0);
  }
  const outIndex = args.indexOf("-o");
  const outFile = outIndex >= 0 ? args[outIndex + 1] : undefined;
  const channelIndex = args.indexOf("--channel");
  const channel = channelIndex >= 0 ? args[channelIndex + 1] : "beta";
  const bankFile = args.find((arg, index) => !arg.startsWith("-") && index !== outIndex + 1 && (channelIndex < 0 || index !== channelIndex + 1));
  try {
    const file = build({ bankFile, outFile, channel });
    const size = (fs.statSync(file).size / 1024).toFixed(0);
    console.log("已生成：" + file + "（" + size + " KB）");
  } catch (error) {
    console.error("生成失败：" + error.message);
    process.exitCode = 1;
  }
}
