/*!
 * QBF 1.0 标准与参考实现的单元测试
 * 运行：node tests/qbf.test.js
 */
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const QBF = require("../qbf.js");
const C = require("../core.js");

const ROOT = path.join(__dirname, "..");
const CLI = path.join(ROOT, "tools", "qbf-cli.js");

let passed = 0;
let failed = 0;

function group(name) {
  console.log("\n" + name);
}
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log("  ok  " + name);
  } catch (err) {
    failed += 1;
    console.error("  FAIL " + name + "\n       " + (err && err.message));
  }
}

const base = () => ({
  format: "qbf",
  version: "1.0",
  id: "bank.test.unit",
  meta: { title: "测试题库" },
  questions: [{ id: "q001", type: "single", stem: "1 + 1 = ?", options: ["1", "2", "3"], answer: "B" }]
});
const clone = () => JSON.parse(JSON.stringify(base()));
const codes = (result) => result.errors.map((e) => e.code);
const warnings = (result) => result.warnings.map((e) => e.code);

/* ------------------------------ 顶层结构 ------------------------------ */
group("顶层结构");
test("最小合法题库通过", () => {
  const result = QBF.validate(base());
  assert.strictEqual(result.ok, true, JSON.stringify(result.errors));
  assert.strictEqual(result.errors.length, 0);
});
test("识别 QBF 文件", () => {
  assert.strictEqual(QBF.detect(base()), true);
  assert.strictEqual(QBF.detect({ questions: [] }), false);
  assert.strictEqual(QBF.detect(null), false);
});
test("format 错误", () => {
  const data = clone();
  data.format = "quiz";
  assert.ok(codes(QBF.validate(data)).includes("QBF002"));
});
test("版本不支持", () => {
  const data = clone();
  data.version = "3.0";
  assert.ok(codes(QBF.validate(data)).includes("QBF003"));
});
test("题库 id 缺失", () => {
  const data = clone();
  delete data.id;
  assert.ok(codes(QBF.validate(data)).includes("QBF004"));
});
test("meta.title 缺失", () => {
  const data = clone();
  data.meta = {};
  assert.ok(codes(QBF.validate(data)).includes("QBF006"));
});
test("空题库", () => {
  const data = clone();
  data.questions = [];
  assert.ok(codes(QBF.validate(data)).includes("QBF007"));
});
test("未知顶层字段只警告", () => {
  const data = clone();
  data.author = "某老师";
  const result = QBF.validate(data);
  assert.strictEqual(result.ok, true);
  assert.ok(warnings(result).includes("QBF020"));
});

/* ------------------------------ 题目结构 ------------------------------ */
group("题目结构");
test("题目 id 重复", () => {
  const data = clone();
  data.questions.push({ id: "q001", type: "judge", stem: "地球是圆的", answer: true });
  assert.ok(codes(QBF.validate(data)).includes("QBF010"));
});
test("未知题型", () => {
  const data = clone();
  data.questions[0].type = "essay";
  assert.ok(codes(QBF.validate(data)).includes("QBF011"));
});
test("题干为空", () => {
  const data = clone();
  data.questions[0].stem = "   ";
  assert.ok(codes(QBF.validate(data)).includes("QBF012"));
});
test("选项数量不足", () => {
  const data = clone();
  data.questions[0].options = ["只有一个"];
  assert.ok(codes(QBF.validate(data)).includes("QBF013"));
});
test("选项重复", () => {
  const data = clone();
  data.questions[0].options = ["对", "对", "错"];
  assert.ok(codes(QBF.validate(data)).includes("QBF014"));
});
test("单选题答案超出选项范围", () => {
  const data = clone();
  data.questions[0].answer = "E";
  assert.ok(codes(QBF.validate(data)).includes("QBF016"));
});
test("单选题答案小写不合法", () => {
  const data = clone();
  data.questions[0].answer = "b";
  assert.ok(codes(QBF.validate(data)).includes("QBF015"));
});
test("多选题答案重复", () => {
  const data = clone();
  data.questions[0] = { id: "q001", type: "multiple", stem: "偶数有？", options: ["1", "2", "4"], answer: ["B", "B"] };
  assert.ok(codes(QBF.validate(data)).includes("QBF017"));
});
test("多选题答案乱序只警告", () => {
  const data = clone();
  data.questions[0] = { id: "q001", type: "multiple", stem: "偶数有？", options: ["1", "2", "4"], answer: ["C", "B"] };
  const result = QBF.validate(data);
  assert.strictEqual(result.ok, true);
  assert.ok(warnings(result).includes("QBF023"));
});
test("判断题答案必须是布尔值", () => {
  const data = clone();
  data.questions[0] = { id: "q001", type: "judge", stem: "地球是圆的", answer: "对" };
  assert.ok(codes(QBF.validate(data)).includes("QBF018"));
});
test("填空题答案为空", () => {
  const data = clone();
  data.questions[0] = { id: "q001", type: "fill", stem: "水的化学式是 ____", answer: [] };
  assert.ok(codes(QBF.validate(data)).includes("QBF019"));
});
test("多空填空可校验并往返", () => {
  const data = clone();
  data.questions[0] = {
    id: "q001",
    type: "fill",
    stem: "1+1={{1}}，2+2={{2}}",
    blanks: [{ answers: ["2"] }, { answers: ["4", "四"] }]
  };
  const checked = QBF.validate(data);
  assert.ok(checked.ok, JSON.stringify(checked.errors));
  const bank = QBF.toBank(data);
  assert.strictEqual(bank.questions[0].blanks.length, 2);
  const back = QBF.fromBank(bank);
  assert.deepStrictEqual(back.questions[0].blanks[1].answers, ["4", "四"]);
});
test("多空填空缺答案", () => {
  const data = clone();
  data.questions[0] = {
    id: "q001",
    type: "fill",
    stem: "1+1={{1}}",
    blanks: [{ answers: [] }]
  };
  assert.ok(codes(QBF.validate(data)).includes("QBF031"));
});
test("QBF 1.1 插图可校验并往返", () => {
  const data = clone();
  data.version = "1.1";
  data.questions[0] = {
    id: "q001",
    type: "single",
    stem: "如图所示，选择正确答案",
    options: ["A", "B"],
    answer: "A",
    images: [{ url: "https://example.com/a.png", alt: "拓扑图", caption: "图 1" }]
  };
  const checked = QBF.validate(data);
  assert.ok(checked.ok, JSON.stringify(checked.errors));
  const bank = QBF.toBank(data);
  assert.strictEqual(bank.questions[0].images[0].caption, "图 1");
  const back = QBF.fromBank(bank);
  assert.strictEqual(back.questions[0].images[0].url, "https://example.com/a.png");
});
test("QBF 插图拒绝危险协议", () => {
  const data = clone();
  data.version = "1.1";
  data.questions[0].images = [{ url: "javascript:alert(1)" }];
  assert.ok(codes(QBF.validate(data)).includes("QBF032"));
});
test("QBF 2.1 统一 media 指令", () => {
  const data = clone();
  data.version = "2.1";
  data.questions[0].stem =
    "先听 {{media:audio|https://example.com/listen.mp3|听力}}，再看 {{media:video|https://example.com/watch.mp4|视频}}，最后选择。";
  data.questions[0].explanation = "![图](https://example.com/a.png)";
  const checked = QBF.validate(data);
  assert.ok(checked.ok, JSON.stringify(checked.errors));
});
test("QBF 2.1 拒绝危险媒体协议", () => {
  const data = clone();
  data.version = "2.1";
  data.questions[0].stem = "{{media:audio|javascript:alert(1)|坏}}";
  assert.ok(codes(QBF.validate(data)).includes("QBF033"));
});
test("QBF 2.1 拒绝旧媒体语法", () => {
  const data = clone();
  data.version = "2.1";
  data.questions[0].stem = "{{audio:https://example.com/a.mp3|旧写法}}";
  assert.ok(codes(QBF.validate(data)).includes("QBF034"));
});
test("简答题缺参考答案", () => {
  const data = clone();
  data.questions[0] = { id: "q001", type: "short", stem: "简述……" };
  assert.ok(codes(QBF.validate(data)).includes("QBF015"));
});
test("难度越界", () => {
  const data = clone();
  data.questions[0].difficulty = 9;
  assert.ok(codes(QBF.validate(data)).includes("QBF021"));
});
test("重点题标记必须是布尔值", () => {
  const data = clone();
  data.questions[0].important = "是";
  assert.ok(codes(QBF.validate(data)).includes("QBF028"));
});
test("子题库分组结构错误", () => {
  const data = clone();
  data.meta.groups = [{ title: "基础" }];
  assert.ok(codes(QBF.validate(data)).includes("QBF029"));
});
test("子题库分组合法结构通过", () => {
  const data = clone();
  data.meta.groups = [{ title: "基础", chapters: ["概述"] }];
  const result = QBF.validate(data);
  assert.strictEqual(result.ok, true, JSON.stringify(result.errors));
});
test("危险图片协议", () => {
  const data = clone();
  data.questions[0].image = "javascript:alert(1)";
  assert.ok(codes(QBF.validate(data)).includes("QBF025"));
});
test("题干重复只警告", () => {
  const data = clone();
  data.questions.push({ id: "q002", type: "judge", stem: "1 + 1  =  ?", answer: true });
  const result = QBF.validate(data);
  assert.strictEqual(result.ok, true);
  assert.ok(warnings(result).includes("QBF024"));
});
test("题目未知字段只警告", () => {
  const data = clone();
  data.questions[0].answerText = "2";
  const result = QBF.validate(data);
  assert.strictEqual(result.ok, true);
  assert.ok(warnings(result).includes("QBF020"));
});

/* ------------------------------ 转换 ------------------------------ */
group("QBF → 播放器模型");
test("五种题型映射正确", () => {
  const data = {
    format: "qbf",
    version: "1.0",
    id: "bank.mapping.test",
    meta: { title: "映射测试", subject: "测试", language: "zh-CN" },
    questions: [
      { id: "q1", type: "single", stem: "单选", options: ["甲", "乙"], answer: "B", chapter: "测试章", tags: ["标签A"], important: true },
      { id: "q2", type: "multiple", stem: "多选", options: ["甲", "乙", "丙"], answer: ["C", "A"] },
      { id: "q3", type: "judge", stem: "判断", answer: false },
      { id: "q4", type: "fill", stem: "填空 ____", answer: ["24", "24 位"] },
      { id: "q5", type: "short", stem: "简答", answer: "参考答案", keywords: ["要点"] }
    ]
  };
  const bank = QBF.toBank(data);
  assert.strictEqual(bank.id, "qbf:bank.mapping.test");
  assert.strictEqual(bank.questions.length, 5);
  assert.deepStrictEqual(bank.questions[0].answer, ["B"]);
  assert.strictEqual(bank.questions[0].important, true);
  assert.strictEqual(bank.questions[1].important, false);
  assert.deepStrictEqual(bank.questions[1].answer, ["A", "C"]);
  assert.deepStrictEqual(bank.questions[2].options, ["正确", "错误"]);
  assert.deepStrictEqual(bank.questions[2].answer, ["B"]);
  assert.deepStrictEqual(bank.questions[3].answer, ["24", "24 位"]);
  assert.deepStrictEqual(bank.questions[4].keywords, ["要点"]);
  assert.strictEqual(bank.questions[4].answer[0], "参考答案");
});
test("非法题库抛错并带诊断", () => {
  const data = clone();
  data.questions[0].answer = "D";
  assert.throws(
    () => QBF.toBank(data),
    (err) => err.name === "QBFError" && err.errors.some((e) => e.code === "QBF016")
  );
});

group("播放器模型 → QBF");
test("内部题库转换为合法 QBF 并保持答案", () => {
  const internal = C.normalizeBank({
    meta: {
      title: "往返测试",
      subject: "单元测试",
      groups: [{ title: "基础", chapters: ["单元测试"] }]
    },
    questions: [
      { type: "single", stem: "1+1=?", options: ["1", "2"], answer: "B", important: true, chapter: "单元测试" },
      { type: "multiple", stem: "偶数", options: ["1", "2"], answer: "B" },
      { type: "judge", stem: "地球是圆的", answer: "对" },
      { type: "fill", stem: "水的化学式 ____", answer: ["H2O", "水"] },
      { type: "short", stem: "简述", answer: "参考答案", keywords: ["要点"] }
    ]
  }).bank;
  const qbf = QBF.fromBank(internal);
  const check = QBF.validate(qbf);
  assert.strictEqual(check.ok, true, JSON.stringify(check.errors));
  assert.strictEqual(qbf.version, "2.1");
  assert.deepStrictEqual(qbf.meta.groups, [{ title: "基础", chapters: ["单元测试"] }]);
  assert.strictEqual(qbf.questions.length, 5);
  assert.strictEqual(qbf.questions[0].important, true);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(qbf.questions[1], "important"), false);
  assert.strictEqual(qbf.questions[2].answer, true);
  assert.deepStrictEqual(qbf.questions[3].answer, ["H2O", "水"]);
  const back = QBF.toBank(qbf);
  assert.deepStrictEqual(back.meta.groups, [{ title: "基础", chapters: ["单元测试"] }]);
  assert.deepStrictEqual(back.questions[0].answer, ["B"]);
  assert.strictEqual(back.questions[0].important, true);
  assert.deepStrictEqual(back.questions[2].answer, ["A"]);
});
test("导出再导入题目 ID 稳定", () => {
  const internal = C.normalizeBank({
    meta: { title: "ID 稳定测试" },
    questions: [{ type: "fill", stem: "a ____", answer: "1" }]
  }).bank;
  const qbf = QBF.fromBank(internal);
  const back = QBF.toBank(qbf);
  assert.strictEqual(back.questions[0].id, internal.questions[0].id);
});
test("示例题库可转换为 QBF", () => {
  const file = path.join(__dirname, "..", "示例题库", "计算机网络基础.json");
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const internal = C.normalizeBank(raw).bank;
  const qbf = QBF.fromBank(internal);
  const check = QBF.validate(qbf);
  assert.strictEqual(check.ok, true, JSON.stringify(check.errors));
  assert.strictEqual(qbf.questions.length, 27);
  assert.deepStrictEqual(
    Array.from(new Set(qbf.questions.map((q) => q.type))).sort(),
    ["fill", "judge", "multiple", "short", "single"]
  );
});

/* ------------------------------ 归一化 / 统计 ------------------------------ */
group("归一化与统计");
test("归一化与播放器一致", () => {
  const samples = [" ＴＣＰ ", "TCP。", "24 位", "２４位", "H2O", "（正确）", "A、B"];
  samples.forEach((sample) => {
    assert.strictEqual(QBF.normalizeText(sample), C.normalizeText(sample), sample);
  });
});
test("统计题型与章节", () => {
  const data = {
    format: "qbf",
    version: "1.0",
    id: "bank.stats.test",
    meta: { title: "统计" },
    questions: [
      { id: "q1", type: "single", stem: "a", options: ["1", "2"], answer: "A", chapter: "甲" },
      { id: "q2", type: "judge", stem: "b", answer: true, chapter: "乙" }
    ]
  };
  const s = QBF.stats(data);
  assert.strictEqual(s.questions, 2);
  assert.strictEqual(s.byType.single, 1);
  assert.strictEqual(s.byType.judge, 1);
  assert.deepStrictEqual(s.chapters.sort(), ["乙", "甲"]);
});
test("JSON Schema 覆盖五种题型与 important", () => {
  const schema = JSON.parse(fs.readFileSync(path.join(ROOT, "standard", "qbf-1.0.schema.json"), "utf8"));
  ["singleQuestion", "multipleQuestion", "judgeQuestion", "fillQuestion", "shortQuestion"].forEach((key) => {
    assert.ok(schema.$defs[key], key + " 缺失");
    assert.ok(schema.$defs[key].properties.important, key + " 缺少 important");
  });
  assert.strictEqual(schema.$defs.judgeQuestion.properties.answer.type, "boolean");
  assert.ok(schema.$defs.meta.properties.groups, "meta.groups 缺失");
});

/* ------------------------------ CLI ------------------------------ */
group("命令行");

function runCli(args) {
  return spawnSync(process.execPath, [CLI].concat(args), { encoding: "utf8" });
}

test("validate 通过时退出码 0", () => {
  const result = runCli(["validate", path.join(ROOT, "standard", "examples", "minimal.qbf.json")]);
  assert.strictEqual(result.status, 0, result.stderr);
  assert.ok(result.stdout.indexOf("✓ 通过") >= 0, result.stdout);
});
test("validate 失败时退出码 1", () => {
  const file = path.join(os.tmpdir(), "qbf-bad-" + Date.now() + ".json");
  fs.writeFileSync(file, JSON.stringify({ format: "qbf", version: "1.0", id: "bad", meta: {}, questions: [] }), "utf8");
  const result = runCli(["validate", file]);
  assert.strictEqual(result.status, 1);
  assert.ok(result.stderr.indexOf("QBF") >= 0, result.stderr);
  fs.unlinkSync(file);
});
test("convert 旧格式 → QBF", () => {
  const out = path.join(os.tmpdir(), "qbf-convert-" + Date.now() + ".json");
  const result = runCli(["convert", path.join(ROOT, "示例题库", "生活常识判断.json"), "--to", "qbf", "-o", out]);
  assert.strictEqual(result.status, 0, result.stderr);
  const data = JSON.parse(fs.readFileSync(out, "utf8"));
  assert.strictEqual(data.format, "qbf");
  assert.strictEqual(data.questions.length, 12);
  assert.strictEqual(QBF.validate(data).ok, true);
  fs.unlinkSync(out);
});
test("pack 生成内嵌题库的单文件", () => {
  const out = path.join(os.tmpdir(), "qbf-pack-" + Date.now() + ".html");
  const result = runCli(["pack", path.join(ROOT, "standard", "examples", "minimal.qbf.json"), "-o", out]);
  assert.strictEqual(result.status, 0, result.stderr);
  const html = fs.readFileSync(out, "utf8");
  assert.ok(html.indexOf("window.__QBF_BANK__") >= 0);
  assert.ok(html.indexOf("<style>") >= 0);
  fs.unlinkSync(out);
});

console.log("\n" + (failed ? "FAILED" : "PASSED") + ": " + passed + " passed, " + failed + " failed\n");
if (failed) process.exitCode = 1;
