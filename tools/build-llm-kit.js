/*!
 * 生成「题库规则一键包」：
 *   - 题库规则一键包.md   （给老师 / 大模型上传的单文件）
 *   - llm-kit.js          （内联到播放器，用于下载 / 复制 / DeepSeek 按钮）
 *   - dist/题库规则一键包.md（可直接分发）
 *
 * 内容 = 手写核心规则 + 机器可读 Schema + 最小示例，保证与 QBF 2.1 同步。
 * 运行：node tools/build-llm-kit.js
 */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const core = fs.readFileSync(path.join(ROOT, "standard", "llm-kit.md"), "utf8").trimEnd();
const schema = fs.readFileSync(path.join(ROOT, "standard", "qbf-2.1.schema.json"), "utf8").trimEnd();
const minimal = fs.readFileSync(path.join(ROOT, "standard", "examples", "minimal.qbf.json"), "utf8").trimEnd();

const appendix = [
  "",
  "---",
  "",
  "## 附录 A：机器可读 Schema",
  "",
  "```json",
  schema,
  "```",
  "",
  "## 附录 B：最小示例",
  "",
  "```json",
  minimal,
  "```",
  "",
  "---",
  "",
  "## 最终提醒（最高优先级）",
  "",
  "只输出一个 JSON 对象。",
  "",
  "第一个字符必须是 `{`，最后一个字符必须是 `}`。",
  "",
  "禁止：解释、开场白、结束语、Markdown 代码块、标题、列表、表格、注释、多个 JSON、省略号、占位符。",
  "",
  "如果出现任何非 JSON 内容，删除后重新输出；不要道歉，不要复述规则。",
  ""
].join("\n");

const text = core + "\n" + appendix;
fs.writeFileSync(path.join(ROOT, "题库规则一键包.md"), text, "utf8");

fs.mkdirSync(path.join(ROOT, "dist"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "dist", "题库规则一键包.md"), text, "utf8");

const kit = {
  version: "2.1",
  filename: "题库规则一键包.md",
  text: text
};
fs.writeFileSync(
  path.join(ROOT, "llm-kit.js"),
  "/* 由 tools/build-llm-kit.js 自动生成，请勿手改。 */\nwindow.QBF_KIT = " + JSON.stringify(kit) + ";\n",
  "utf8"
);

console.log("已生成 题库规则一键包.md / dist/题库规则一键包.md（" + (Buffer.byteLength(text) / 1024).toFixed(0) + " KB）");
console.log("已生成 llm-kit.js（" + (fs.statSync(path.join(ROOT, "llm-kit.js")).size / 1024).toFixed(0) + " KB）");
