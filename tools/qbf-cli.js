#!/usr/bin/env node
/*!
 * QBF 1.0 命令行工具
 *
 *   node tools/qbf-cli.js validate 题库.qbf.json [--json]
 *   node tools/qbf-cli.js convert 题库.json --to qbf|legacy [-o 输出文件]
 *   node tools/qbf-cli.js stats 题库.qbf.json
 *   node tools/qbf-cli.js pack 题库.qbf.json [-o dist/xxx.html]
 *
 * 退出码：0 通过；1 校验失败；2 用法 / 文件错误。
 */
const fs = require("node:fs");
const path = require("node:path");
const QBF = require("../qbf.js");
const Core = require("../core.js");
const Standalone = require("./standalone.js");

const USAGE = `QBF 1.0 题库工具

用法：
  qbf-cli validate <文件...> [--json]        校验 QBF 题库
  qbf-cli convert <文件> --to qbf|legacy [-o 输出]
  qbf-cli stats <文件>                       统计题型与章节
  qbf-cli pack <文件> [-o 输出.html]         打包成内嵌题库的单文件播放器

示例：
  node tools/qbf-cli.js validate standard/examples/networking.qbf.json
  node tools/qbf-cli.js convert 旧题库.json --to qbf -o 新题库.qbf.json
  node tools/qbf-cli.js pack standard/examples/networking.qbf.json -o dist/计算机网络.html`;

function fail(message, code) {
  console.error("✗ " + message);
  process.exit(code === undefined ? 2 : code);
}

function readJson(file) {
  let text;
  try {
    text = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  } catch (error) {
    fail("无法读取文件 " + file + "：" + error.message);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    fail("JSON 解析失败 " + file + "：" + error.message);
  }
}

function loadAny(file) {
  const raw = readJson(file);
  if (QBF.detect(raw)) return { kind: "qbf", qbf: raw };
  const normalized = Core.normalizeBank(raw, { title: path.basename(file, path.extname(file)) });
  return { kind: "legacy", bank: normalized.bank, warnings: normalized.warnings };
}

function printErrors(errors, limit) {
  const max = limit || 30;
  errors.slice(0, max).forEach((item) => {
    console.error("  " + (item.path || "(根)") + "  " + item.code + "  " + item.message);
  });
  if (errors.length > max) console.error("  …… 还有 " + (errors.length - max) + " 条错误");
}

function printWarnings(warnings, limit) {
  const max = limit || 10;
  warnings.slice(0, max).forEach((item) => {
    console.warn("  ! " + (item.path || "(根)") + "  " + item.code + "  " + item.message);
  });
  if (warnings.length > max) console.warn("  …… 还有 " + (warnings.length - max) + " 条警告");
}

function summaryLine(data) {
  const stats = QBF.stats(data);
  const typeText = Object.keys(stats.byType)
    .map((type) => (QBF.TYPE_LABEL[type] || type) + "×" + stats.byType[type])
    .join("  ");
  return [
    "题库：" + data.meta.title + "（" + data.id + "）",
    "题目：" + stats.questions + " 道 · 章节 " + stats.chapters.length + " 个",
    "类型：" + typeText
  ].join("\n");
}

function commandValidate(files, flags) {
  if (!files.length) fail("请提供至少一个文件\n\n" + USAGE);
  let code = 0;
  const reports = [];

  files.forEach((file) => {
    let data;
    try {
      data = readJson(file);
    } catch (error) {
      fail(error.message);
    }
    const result = QBF.validate(data);
    if (!flags.json) {
      console.log("\n" + file);
      if (result.ok) console.log(summaryLine(data));
    }
    if (result.errors.length) {
      code = 1;
      if (!flags.json) {
        console.error("✗ " + result.errors.length + " 个错误");
        printErrors(result.errors);
      }
    } else if (!flags.json) {
      console.log("✓ 通过（0 错误，" + result.warnings.length + " 警告）");
    }
    if (result.warnings.length && !flags.json) printWarnings(result.warnings);
    reports.push({
      file,
      ok: result.ok,
      errors: result.errors,
      warnings: result.warnings,
      stats: result.ok ? QBF.stats(data) : null
    });
  });

  if (flags.json) console.log(JSON.stringify(reports, null, 2));
  process.exitCode = code;
}

function toQbf(loaded, file) {
  if (loaded.kind === "qbf") {
    const result = QBF.validate(loaded.qbf);
    if (!result.ok) throw new QBF.QBFError("题库校验失败", result.errors, result.warnings);
    return loaded.qbf;
  }
  return QBF.fromBank(loaded.bank);
}

function commandConvert(file, options) {
  if (!file) fail("请提供要转换的文件\n\n" + USAGE);
  const to = options.to || "qbf";
  if (to !== "qbf" && to !== "legacy") fail("--to 只能是 qbf 或 legacy");
  const loaded = loadAny(file);
  const dir = path.dirname(file);
  const base = path.basename(file).replace(/\.(qbf\.)?json$/i, "");

  let output;
  let defaultName;
  if (to === "qbf") {
    const data = toQbf(loaded, file);
    output = data;
    defaultName = base + ".qbf.json";
  } else if (loaded.kind === "qbf") {
    const bank = QBF.toBank(loaded.qbf);
    output = {
      meta: {
        title: bank.meta.title,
        subject: bank.meta.subject,
        description: bank.meta.description,
        version: bank.meta.version,
        author: bank.meta.author
      },
      questions: bank.questions
    };
    defaultName = base + ".legacy.json";
  } else {
    output = { meta: loaded.bank.meta, questions: loaded.bank.questions };
    defaultName = base + ".legacy.json";
  }

  const outFile = options.out || path.join(dir, defaultName);
  fs.writeFileSync(outFile, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log("✓ 已写入 " + outFile);
  if (loaded.kind === "legacy" && loaded.warnings.length) {
    console.log("  旧格式导入时有 " + loaded.warnings.length + " 条提示，已尽力修复");
  }
}

function commandStats(file) {
  if (!file) fail("请提供文件\n\n" + USAGE);
  const loaded = loadAny(file);
  const data = loaded.kind === "qbf" ? loaded.qbf : QBF.fromBank(loaded.bank);
  const stats = QBF.stats(data);
  console.log(summaryLine(data));
  const difficulties = Object.keys(stats.difficulties)
    .sort()
    .map((level) => level + "★×" + stats.difficulties[level])
    .join("  ");
  if (difficulties) console.log("难度：" + difficulties);
  if (stats.chapters.length) console.log("章节：" + stats.chapters.join("、"));
  if (loaded.kind === "legacy") console.log("提示：这是旧版 JSON，可用 convert --to qbf 转为标准格式");
}

function commandPack(file, options) {
  if (!file) fail("请提供 QBF 文件\n\n" + USAGE);
  const loaded = loadAny(file);
  const bank = toQbf(loaded, file);
  const base = String(bank.meta.title || "题库").replace(/[\\/:*?"<>|]/g, "-");
  const outFile = options.out || path.join("dist", base + "-单文件版.html");
  const result = Standalone.build({ bank, outFile: path.resolve(outFile) });
  const size = (fs.statSync(result).size / 1024).toFixed(0);
  console.log("✓ 已生成 " + result + "（" + size + " KB）");
  console.log("  可以直接发给学生，或放进 WebView / Capacitor 打包成 App");
}

function main() {
  const argv = process.argv.slice(2);
  if (!argv.length || argv[0] === "-h" || argv[0] === "--help") {
    console.log(USAGE);
    process.exitCode = argv.length ? 0 : 2;
    return;
  }
  const command = argv[0];
  const flags = { json: false, to: null, out: null };
  const files = [];

  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--json") flags.json = true;
    else if (arg === "--to") flags.to = argv[++i];
    else if (arg === "-o" || arg === "--out") flags.out = argv[++i];
    else if (arg === "-h" || arg === "--help") {
      console.log(USAGE);
      return;
    } else if (arg.startsWith("-")) fail("未知参数：" + arg);
    else files.push(arg);
  }

  try {
    if (command === "validate") return commandValidate(files, flags);
    if (command === "convert") return commandConvert(files[0], flags);
    if (command === "stats") return commandStats(files[0]);
    if (command === "pack") return commandPack(files[0], flags);
    fail("未知命令：" + command + "\n\n" + USAGE);
  } catch (error) {
    if (error && error.name === "QBFError") {
      console.error("✗ " + error.message);
      printErrors(error.errors || []);
      process.exitCode = 1;
      return;
    }
    fail(error.message);
  }
}

main();
