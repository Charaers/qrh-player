/*!
 * 生成演示用资源：
 *   1. samples.js —— 把 示例题库/*.json 归一化后内联，供 file:// 直接打开时使用
 *   2. 题库模板.csv —— 带 BOM 的 CSV 模板，Excel 打开不乱码
 *
 * 运行：node tools/build-samples.js
 */
const fs = require("node:fs");
const path = require("node:path");
const core = require("../core.js");
const QBF = require("../qbf.js");

const root = path.join(__dirname, "..");
const sampleDir = path.join(root, "示例题库");
const exampleDir = path.join(root, "standard", "examples");
const ORDER = ["计算机网络基础.json", "生活常识判断.json"];

const EXAMPLES = {
  "计算机网络基础.json": { file: "networking.qbf.json", id: "bank.networking.basics", prefix: "q" },
  "生活常识判断.json": { file: "general-knowledge.qbf.json", id: "bank.general-knowledge.truefalse", prefix: "q" }
};

const files = ORDER.filter((f) => fs.existsSync(path.join(sampleDir, f))).concat(
  fs.readdirSync(sampleDir).filter((f) => f.endsWith(".json") && ORDER.indexOf(f) < 0)
);

const banks = [];
let warnings = 0;

for (const file of files) {
  const data = JSON.parse(fs.readFileSync(path.join(sampleDir, file), "utf8"));
  const result = core.normalizeBank(data, { title: path.basename(file, ".json") });
  result.warnings.forEach((w) => {
    warnings += 1;
    console.warn(`  ! ${file}: ${w}`);
  });
  const bank = result.bank;
  bank.source = file;
  banks.push(bank);
  const chapters = new Set(bank.questions.map((q) => q.chapter || "未分章"));
  const types = new Set(bank.questions.map((q) => q.type));
  console.log(`  ok ${file} → ${bank.questions.length} 题 / ${chapters.size} 章 / ${[...types].join(",")}`);

  /* 同步生成 QBF 1.0 示例：题目 ID 改为 q001 形式的顺序编号 */
  const example = EXAMPLES[file];
  if (example) {
    const copy = JSON.parse(JSON.stringify(bank));
    copy.questions.forEach((q, index) => {
      q.id = example.prefix + String(index + 1).padStart(3, "0");
    });
    const qbf = QBF.fromBank(copy);
    qbf.id = example.id;
    const check = QBF.validate(qbf);
    if (!check.ok) {
      warnings += 1;
      console.error(`  ! ${example.file}:`, check.errors);
    } else {
      fs.mkdirSync(exampleDir, { recursive: true });
      fs.writeFileSync(path.join(exampleDir, example.file), JSON.stringify(qbf, null, 2) + "\n", "utf8");
      console.log(`  ok standard/examples/${example.file}（QBF 1.0）`);
    }
  }
}

const banner = "/* 由 tools/build-samples.js 自动生成，请勿直接修改；改题库请编辑 示例题库/*.json 后重新生成。 */\n";
fs.writeFileSync(path.join(root, "samples.js"), banner + "window.DEMO_BANKS = " + JSON.stringify(banks, null, 2) + ";\n", "utf8");
console.log(`  ok samples.js（${banks.length} 个题库）`);

/* ---------------------------- CSV 模板 ---------------------------- */
const header = ["题型", "题干", "选项A", "选项B", "选项C", "选项D", "答案", "解析", "章节", "标签", "难度", "关键词", "重点"];
const rows = [
  header,
  [
    "单选",
    "TCP 协议在 OSI 模型中属于哪一层？",
    "应用层",
    "传输层",
    "网络层",
    "数据链路层",
    "B",
    "TCP 是传输层协议，提供面向连接的可靠字节流服务。",
    "传输层",
    "TCP|OSI",
    "1",
    "",
    ""
  ],
  [
    "多选",
    "下列属于网络层功能的有？",
    "路由选择",
    "IP 分片",
    "差错报告",
    "端到端重传",
    "ABC",
    "网络层负责路由选择、IP 分片与 ICMP 差错报告；可靠传输由传输层负责。",
    "网络层",
    "IP|ICMP",
    "2",
    "",
    "是"
  ],
  ["判断", "UDP 提供可靠传输。", "", "", "", "", "错", "UDP 无连接、不可靠，只做尽最大努力交付。", "传输层", "UDP", "1", "", ""],
  ["填空", "子网掩码 255.255.255.0 对应的前缀长度是 ____ 位。", "", "", "", "", "24", "24 位即 /24。", "网络层", "子网掩码", "2", "", ""],
  [
    "简答",
    "简述 TCP 三次握手的过程。",
    "",
    "",
    "",
    "",
    "SYN；SYN+ACK；ACK。用于同步序号并确认双方的收发能力。",
    "答出三个报文段及其目的即可。",
    "传输层",
    "TCP|三次握手",
    "3",
    "SYN|ACK|序号",
    "是"
  ]
];

function csvField(value) {
  const s = String(value === undefined || value === null ? "" : value);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

const csv = "\uFEFF" + rows.map((row) => row.map(csvField).join(",")).join("\r\n") + "\r\n";
fs.writeFileSync(path.join(root, "题库模板.csv"), csv, "utf8");

const templateCheck = core.csvToBank(csv, { title: "题库模板" });
const templateImportant = templateCheck.bank.questions.filter((q) => q.important).length;
if (templateCheck.bank.questions.length !== 5 || templateImportant !== 2 || templateCheck.warnings.length) {
  warnings += 1;
  console.error("  ! 题库模板校验失败：", templateCheck.warnings, "重点题=" + templateImportant);
} else {
  console.log(`  ok 题库模板.csv（${templateCheck.bank.questions.length} 题，其中重点 ${templateImportant} 题，校验通过）`);
}

if (warnings) {
  console.error(`\n生成过程中有 ${warnings} 条题库警告，请检查。`);
  process.exitCode = 1;
} else {
  console.log("\n全部生成完成。");
}
