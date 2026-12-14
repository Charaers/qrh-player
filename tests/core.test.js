/*!
 * QRH · Quick Review Helper · 核心逻辑单元测试
 * 运行：node tests/core.test.js
 */
const assert = require("node:assert");
const C = require("../core.js");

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

/* ------------------------------ 文本归一化 ------------------------------ */
group("文本归一化");
test("全角转半角、忽略大小写与空白", () => {
  assert.strictEqual(C.normalizeText(" ＴＣＰ "), "tcp");
  assert.strictEqual(C.normalizeText("TCP。"), "tcp");
  assert.strictEqual(C.normalizeText("传输 控制\t协议"), "传输控制协议");
  assert.strictEqual(C.normalizeText(null), "");
});

/* ------------------------------ JSON 题库 ------------------------------ */
group("JSON 题库解析");
const jsonBank = C.normalizeBank({
  meta: { title: "测试卷", subject: "单元测试" },
  questions: [
    { type: "single", stem: "1+1=?", options: ["1", "2", "3"], answer: "B" },
    { stem: "2+2=?", options: { A: "3", B: "4" }, answer: "B" },
    { type: "multiple", stem: "偶数有？", options: ["1", "2", "4"], answer: "BC" },
    { type: "judge", stem: "地球是圆的", answer: "对" },
    { type: "fill", stem: "水的化学式是 ____", answer: ["H2O", "h2o"] },
    { type: "short", stem: "简述加法交换律", answer: "a+b=b+a", keywords: ["交换", "顺序"] },
    { type: "single", stem: "缺答案的题", options: ["A", "B"] },
    { stem: "" }
  ]
});

test("跳过无效题目并给出警告", () => {
  assert.strictEqual(jsonBank.bank.questions.length, 6);
  assert.strictEqual(jsonBank.warnings.length, 2);
});
test("宽松解析纯 JSON", () => {
  const result = C.parseJsonLoose('{"a":1}');
  assert.deepStrictEqual(result, { value: { a: 1 }, extracted: false });
});
test("宽松解析代码块包裹的 JSON", () => {
  const result = C.parseJsonLoose('下面是题库：\n```json\n{"format":"qbf"}\n```\n请查收');
  assert.strictEqual(result.extracted, true);
  assert.strictEqual(result.value.format, "qbf");
});
test("宽松解析前后说明文字", () => {
  const result = C.parseJsonLoose('生成结果：\n{"title":"测试"}\n以上。');
  assert.strictEqual(result.extracted, true);
  assert.strictEqual(result.value.title, "测试");
});
test("没有 JSON 时宽松解析报错", () => {
  assert.throws(() => C.parseJsonLoose("这里是纯文字，没有题库"), /JSON/);
});
test("五种题型都能识别", () => {
  assert.deepStrictEqual(
    jsonBank.bank.questions.map((q) => q.type),
    ["single", "single", "multiple", "judge", "fill", "short"]
  );
});
test("多选题答案字母归一", () => {
  assert.deepStrictEqual(jsonBank.bank.questions[2].answer, ["B", "C"]);
});
test("判断题自动补齐「正确 / 错误」选项", () => {
  const q = jsonBank.bank.questions[3];
  assert.deepStrictEqual(q.options, ["正确", "错误"]);
  assert.deepStrictEqual(q.answer, ["A"]);
});
test("填空题保留多个可接受答案", () => {
  assert.deepStrictEqual(jsonBank.bank.questions[4].answer, ["H2O", "h2o"]);
  assert.strictEqual(jsonBank.bank.questions[4].options, null);
});
test("题库 ID 由标题 + 学科决定", () => {
  const again = C.normalizeBank({
    meta: { title: "测试卷", subject: "单元测试" },
    questions: [{ type: "fill", stem: "x ____", answer: "1" }]
  });
  assert.strictEqual(again.bank.id, jsonBank.bank.id);
});
test("未写 id 时按题干生成稳定 ID", () => {
  const a = C.normalizeBank({ questions: [{ type: "fill", stem: "甲 ____", answer: "1" }] });
  const b = C.normalizeBank({
    questions: [
      { type: "fill", stem: "乙 ____", answer: "2" },
      { type: "fill", stem: "甲 ____", answer: "1" }
    ]
  });
  assert.strictEqual(a.bank.questions[0].id, b.bank.questions[1].id);
});
test("空题库 / 错误结构会抛错", () => {
  assert.throws(() => C.normalizeBank({ questions: [] }), /没有任何题目/);
  assert.throws(() => C.normalizeBank({ foo: 1 }), /找不到题目数组/);
});
test("危险图片协议会被丢弃", () => {
  const bank = C.normalizeBank({
    meta: { title: "图片测试" },
    questions: [
      { type: "single", stem: "带图", options: ["A", "B"], answer: "A", image: "javascript:alert(1)" },
      { type: "single", stem: "正常图", options: ["A", "B"], answer: "A", image: "https://example.com/a.png" }
    ]
  }).bank;
  assert.strictEqual(bank.questions[0].image, "");
  assert.strictEqual(bank.questions[1].image, "https://example.com/a.png");
});
test("重点题标记：默认 false，支持布尔与「是」", () => {
  const bank = C.normalizeBank({
    meta: { title: "重点题测试" },
    questions: [
      { type: "judge", stem: "重点题一", answer: "对", important: true },
      { type: "judge", stem: "重点题二", answer: "对", important: "是" },
      { type: "judge", stem: "普通题", answer: "对" }
    ]
  }).bank;
  assert.strictEqual(bank.questions[0].important, true);
  assert.strictEqual(bank.questions[1].important, true);
  assert.strictEqual(bank.questions[2].important, false);
});

/* ------------------------------ CSV 题库 ------------------------------ */
group("CSV 题库解析");
const csvText = [
  "\uFEFF题型,题干,选项A,选项B,选项C,选项D,答案,解析,章节,标签,难度,关键词",
  '单选,"1+1=?（题干里有逗号，也有引号）",1,2,3,4,B,基本运算,第一章,算术|基础,1,',
  '多选,哪些是偶数,1,2,4,5,"B,C",偶数定义,第一章,算术,2,',
  "判断,地球是圆的,,,,,对,常识,第二章,常识,1,",
  "填空,水的化学式是 ____,,,,,H2O|水,化学,第二章,化学,2,",
  "简答,简述加法交换律,,,,,a+b=b+a,交换律,第一章,算术,3,交换|顺序"
].join("\r\n");
const csvBank = C.csvToBank(csvText, { title: "CSV 测试" });

test("解析出 5 道题", () => {
  assert.strictEqual(csvBank.bank.questions.length, 5);
  assert.strictEqual(csvBank.warnings.length, 0);
});
test("带逗号的引号字段不被打断", () => {
  assert.ok(csvBank.bank.questions[0].stem.indexOf("逗号") >= 0);
});
test("多选答案 B,C 正确拆分", () => {
  assert.deepStrictEqual(csvBank.bank.questions[1].answer, ["B", "C"]);
});
test("判断答案 对 → A", () => {
  assert.deepStrictEqual(csvBank.bank.questions[2].answer, ["A"]);
});
test("填空多个答案", () => {
  assert.deepStrictEqual(csvBank.bank.questions[3].answer, ["H2O", "水"]);
});
test("简答题关键词", () => {
  assert.deepStrictEqual(csvBank.bank.questions[4].keywords, ["交换", "顺序"]);
});
test("CSV 重点列：是/否 → 布尔值", () => {
  const text = "题型,题干,答案,重点\n判断,重点题,对,是\n判断,普通题,错,否";
  const result = C.csvToBank(text, { title: "重点列" });
  assert.strictEqual(result.bank.questions[0].important, true);
  assert.strictEqual(result.bank.questions[1].important, false);
});
test("选项字母不连续时跳过该行并告警", () => {
  const bad = "题型,题干,选项A,选项B,选项C,答案\n单选,断层题,甲,,丙,A\n";
  assert.throws(() => C.csvToBank(bad, { title: "断层" }), /没有可用的题目/);
});
test("字段数多于表头时跳过该行并告警", () => {
  const text = ["题型,题干,选项A,选项B,答案", "单选,正常题,1,2,B", "单选,多逗号题,1,2,B,多余"].join("\n");
  const r = C.csvToBank(text, { title: "错位" });
  assert.strictEqual(r.bank.questions.length, 1);
  assert.ok(r.warnings.some((w) => w.indexOf("字段数多于表头") >= 0));
});
test("TSV（Excel 直接粘贴）也能识别", () => {
  const tsv = "题型\t题干\t选项A\t选项B\t答案\n单选\t1+1=?\t1\t2\tB";
  const r = C.csvToBank(tsv, { title: "TSV" });
  assert.strictEqual(r.bank.questions.length, 1);
  assert.deepStrictEqual(r.bank.questions[0].answer, ["B"]);
});
test("字段内换行被保留", () => {
  const rows = C.parseCSV('a,b\n"第一行\n第二行",c');
  assert.strictEqual(rows[1][0], "第一行\n第二行");
});
test("空行被忽略", () => {
  const rows = C.parseCSV("a,b\n\n1,2\n\n");
  assert.strictEqual(rows.length, 2);
});

/* ------------------------------ 判题 ------------------------------ */
group("判题");
const singleQ = { type: "single", options: ["1", "2", "3"], answer: ["B"] };
const multiQ = { type: "multiple", options: ["1", "2", "4", "5"], answer: ["B", "C"] };
const judgeQ = { type: "judge", options: ["正确", "错误"], answer: ["B"] };
const fillQ = { type: "fill", options: null, answer: ["TCP", "传输控制协议"] };
const shortQ = { type: "short", options: null, answer: ["参考"], keywords: ["要点一", "要点二"] };

test("单选", () => {
  assert.strictEqual(C.grade(singleQ, { letters: ["B"] }).correct, true);
  assert.strictEqual(C.grade(singleQ, { letters: ["A"] }).correct, false);
  assert.strictEqual(C.grade(singleQ, { letters: [] }).correct, false);
});
test("多选必须完全一致", () => {
  assert.strictEqual(C.grade(multiQ, { letters: ["B", "C"] }).correct, true);
  assert.strictEqual(C.grade(multiQ, { letters: ["C", "B"] }).correct, true);
  assert.strictEqual(C.grade(multiQ, { letters: ["B"] }).correct, false);
  assert.strictEqual(C.grade(multiQ, { letters: ["B", "C", "D"] }).correct, false);
});
test("判断题", () => {
  assert.strictEqual(C.grade(judgeQ, { letters: ["B"] }).correct, true);
  assert.strictEqual(C.grade(judgeQ, { letters: ["A"] }).correct, false);
});
test("填空宽松匹配（大小写/空格/全角）", () => {
  assert.strictEqual(C.grade(fillQ, { text: " tcp " }).correct, true);
  assert.strictEqual(C.grade(fillQ, { text: "传输控制协议" }).correct, true);
  assert.strictEqual(C.grade(fillQ, { text: "ＵＤＰ" }).correct, false);
  assert.strictEqual(C.grade(fillQ, { text: "   " }).correct, false);
});
test("简答题返回待自评与关键词命中", () => {
  const r = C.grade(shortQ, { text: "我写了要点一" });
  assert.strictEqual(r.correct, null);
  assert.deepStrictEqual(r.keywordsHit, ["要点一"]);
  assert.deepStrictEqual(r.keywordsMissed, ["要点二"]);
});

/* ------------------------------ 记忆曲线 ------------------------------ */
group("记忆曲线");
const t0 = new Date(2026, 0, 10, 9, 0, 0).getTime();

test("首次答对：间隔 1 天、连续 1 次", () => {
  const s = C.scheduleNext(C.emptyState(), true, t0);
  assert.strictEqual(s.interval, 1);
  assert.strictEqual(s.streak, 1);
  assert.strictEqual(s.correct, 1);
  assert.strictEqual(s.seen, true);
});
test("连续答对：1 → 3 → 递增", () => {
  let s = C.emptyState();
  s = C.scheduleNext(s, true, t0);
  s = C.scheduleNext(s, true, t0);
  assert.strictEqual(s.interval, 3);
  s = C.scheduleNext(s, true, t0);
  assert.ok(s.interval >= 7, "第三次答对后间隔应明显拉长，实际 " + s.interval);
  assert.ok(s.ease <= 2.8);
});
test("答错：清零、进错题本、当天到期", () => {
  let s = C.emptyState();
  s = C.scheduleNext(s, true, t0);
  s = C.scheduleNext(s, false, t0);
  assert.strictEqual(s.streak, 0);
  assert.strictEqual(s.interval, 0);
  assert.strictEqual(s.inWrongBook, true);
  assert.ok(C.isDue(s, t0));
});
test("连续答对两次自动移出错题本", () => {
  let s = C.emptyState();
  s = C.scheduleNext(s, false, t0);
  s = C.scheduleNext(s, true, t0);
  assert.strictEqual(s.inWrongBook, true);
  s = C.scheduleNext(s, true, t0);
  assert.strictEqual(s.inWrongBook, false);
});
test("ease 有上下限", () => {
  let up = C.emptyState();
  for (let i = 0; i < 40; i++) up = C.scheduleNext(up, true, t0);
  assert.ok(up.ease <= 2.8);
  let down = C.emptyState();
  for (let i = 0; i < 40; i++) down = C.scheduleNext(down, false, t0);
  assert.ok(down.ease >= 1.3);
});
test("未做过的题不算到期", () => {
  assert.strictEqual(C.isDue(C.emptyState(), t0), false);
  const tomorrow = t0 + C.DAY;
  const s = C.scheduleNext(C.emptyState(), true, t0);
  assert.strictEqual(C.isDue(s, t0), false);
  assert.strictEqual(C.isDue(s, tomorrow), true);
});
test("收藏状态在复习时保留", () => {
  const s = C.scheduleNext({ seen: true, bookmarked: true }, true, t0);
  assert.strictEqual(s.bookmarked, true);
});

/* ------------------------------ 统计 ------------------------------ */
group("统计");
const statsBank = C.normalizeBank({
  meta: { title: "统计卷" },
  questions: [
    { type: "fill", stem: "a ____", answer: "1", chapter: "甲", tags: ["x"] },
    { type: "fill", stem: "b ____", answer: "2", chapter: "甲", tags: ["x"] },
    { type: "fill", stem: "c ____", answer: "3", chapter: "乙", tags: ["y"] }
  ]
}).bank;
const prog = {};
prog[statsBank.questions[0].id] = C.scheduleNext(C.emptyState(), true, t0);
prog[statsBank.questions[1].id] = C.scheduleNext(C.emptyState(), false, t0);
const st = C.computeStats(statsBank, prog);

test("整体正确率与未做数量", () => {
  assert.strictEqual(st.total, 3);
  assert.strictEqual(st.answered, 2);
  assert.strictEqual(st.unseen, 1);
  assert.strictEqual(st.accuracy, 0.5);
  assert.strictEqual(st.wrongBook, 1);
});
test("按章节统计", () => {
  const a = st.byChapter.find((r) => r.chapter === "甲");
  assert.strictEqual(a.total, 2);
  assert.strictEqual(a.accuracy, 0.5);
  const b = st.byChapter.find((r) => r.chapter === "乙");
  assert.strictEqual(b.accuracy, null);
});
test("薄弱标签排序", () => {
  assert.strictEqual(st.weakTags.length, 1);
  assert.strictEqual(st.weakTags[0].tag, "x");
  assert.strictEqual(st.weakTags[0].wrong, 1);
});
test("空进度不报错", () => {
  const empty = C.computeStats(statsBank, {});
  assert.strictEqual(empty.accuracy, null);
  assert.strictEqual(empty.unseen, 3);
});

/* ------------------------------ 掌握度 / 智能选题 ------------------------------ */
group("掌握度");
test("生题：从未作答", () => {
  assert.strictEqual(C.masteryOf(C.emptyState()).level, "new");
  assert.strictEqual(C.masteryOf(C.emptyState()).score, 0);
});
test("一次答对 → 学习中", () => {
  const s = C.scheduleNext(C.emptyState(), true, t0);
  assert.strictEqual(C.masteryOf(s).level, "learning");
});
test("连续两次答对 → 熟题", () => {
  let s = C.scheduleNext(C.emptyState(), true, t0);
  s = C.scheduleNext(s, true, t0);
  assert.strictEqual(C.masteryOf(s).level, "familiar");
});
test("连续四次答对 → 掌握", () => {
  let s = C.emptyState();
  for (let i = 0; i < 4; i++) s = C.scheduleNext(s, true, t0);
  assert.strictEqual(C.masteryOf(s).level, "mastered");
  assert.ok(C.masteryOf(s).score >= 80);
});
test("答错 → 薄弱并进入错题本", () => {
  const s = C.scheduleNext(C.emptyState(), false, t0);
  assert.strictEqual(C.masteryOf(s).level, "weak");
  assert.strictEqual(s.inWrongBook, true);
});
test("错题连续答对三次 → 熟题，四次 → 掌握", () => {
  let s = C.scheduleNext(C.emptyState(), false, t0);
  for (let i = 0; i < 2; i++) s = C.scheduleNext(s, true, t0);
  assert.strictEqual(C.masteryOf(s).level, "learning");
  s = C.scheduleNext(s, true, t0);
  assert.strictEqual(C.masteryOf(s).level, "familiar");
  s = C.scheduleNext(s, true, t0);
  assert.strictEqual(C.masteryOf(s).level, "mastered");
});
test("手动标记掌握优先于答题次数", () => {
  const state = C.emptyState();
  state.manualMastered = true;
  assert.strictEqual(C.masteryOf(state).level, "mastered");
});
test("重新作答会清除手动掌握标记", () => {
  const state = C.emptyState();
  state.manualMastered = true;
  const next = C.scheduleNext(state, false, t0);
  assert.strictEqual(next.manualMastered, false);
  assert.strictEqual(C.masteryOf(next).level, "weak");
});

group("智能选题");
const smartBank = C.normalizeBank({
  meta: { title: "智能选题测试" },
  questions: [
    { type: "judge", stem: "新题", answer: "对" },
    { type: "judge", stem: "错题", answer: "对" },
    { type: "judge", stem: "到期题", answer: "对" },
    { type: "judge", stem: "熟题", answer: "对" },
    { type: "judge", stem: "另一道新题", answer: "对" }
  ]
}).bank;

test("优先级：错题 > 到期 > 生题 > 熟题", () => {
  const q = smartBank.questions;
  const progress = {};
  progress[q[1].id] = C.scheduleNext(C.emptyState(), false, t0);
  const due = C.scheduleNext(C.emptyState(), true, t0);
  due.dueAt = t0 - C.DAY;
  progress[q[2].id] = due;
  let familiar = C.scheduleNext(C.emptyState(), true, t0);
  familiar = C.scheduleNext(familiar, true, t0);
  familiar.dueAt = t0 + 30 * C.DAY;
  progress[q[3].id] = familiar;

  const ordered = C.prioritizeQuestions([q[0], q[1], q[2], q[3], q[4]], progress, { now: t0 });
  assert.deepStrictEqual(
    ordered.map((item) => item.id),
    [q[1].id, q[2].id, q[0].id, q[4].id, q[3].id]
  );
});
test("智能选题支持 limit", () => {
  const q = smartBank.questions;
  const progress = {};
  progress[q[1].id] = C.scheduleNext(C.emptyState(), false, t0);
  const ordered = C.prioritizeQuestions(q, progress, { now: t0, limit: 2 });
  assert.strictEqual(ordered.length, 2);
  assert.strictEqual(ordered[0].id, q[1].id);
});
test("未作答与新题参与推荐", () => {
  const ordered = C.prioritizeQuestions(smartBank.questions, {}, { now: t0 });
  assert.strictEqual(ordered.length, 5);
  assert.ok(ordered.every((q) => q.id));
});
test("统计包含掌握度分布", () => {
  const bank = C.normalizeBank({
    meta: { title: "掌握度统计" },
    questions: [
      { type: "judge", stem: "a", answer: "对" },
      { type: "judge", stem: "b", answer: "对" },
      { type: "judge", stem: "c", answer: "对" },
      { type: "judge", stem: "d", answer: "对" },
      { type: "judge", stem: "e", answer: "对" }
    ]
  }).bank;
  const progress = {};
  const q = bank.questions;
  let familiar = C.scheduleNext(C.emptyState(), true, t0);
  familiar = C.scheduleNext(familiar, true, t0);
  progress[q[1].id] = familiar;
  progress[q[2].id] = C.scheduleNext(C.emptyState(), false, t0);
  let mastered = C.emptyState();
  for (let i = 0; i < 4; i++) mastered = C.scheduleNext(mastered, true, t0);
  progress[q[3].id] = mastered;
  progress[q[4].id] = C.scheduleNext(C.emptyState(), true, t0);

  const stats = C.computeStats(bank, progress);
  assert.deepStrictEqual(stats.mastery, { new: 1, weak: 1, learning: 1, familiar: 1, mastered: 1 });
});
test("薄弱知识点按题数统计而不是按错误次数", () => {
  const bank = C.normalizeBank({
    meta: { title: "薄弱标签测试" },
    questions: [
      {
        type: "multiple",
        stem: "分组交换的特点包括？",
        options: ["存储转发", "统计复用", "独占线路", "面向连接"],
        answer: ["A", "B"],
        tags: ["分组交换", "交换方式"]
      }
    ]
  }).bank;
  let state = C.emptyState();
  for (let i = 0; i < 3; i++) state = C.scheduleNext(state, false, t0);
  const stats = C.computeStats(bank, { [bank.questions[0].id]: state });
  const tag = stats.weakTags.find((item) => item.tag === "分组交换");
  assert.strictEqual(tag.wrong, 1);
  assert.strictEqual(tag.wrongAttempts, 3);
});

test("自动检测题量：共 N 题", () => {
  assert.strictEqual(C.detectQuestionCount("本试卷共 12 道题，满分 100 分"), 12);
  assert.strictEqual(C.detectQuestionCount("Questions: 8"), 8);
});

test("自动检测题量：编号题目", () => {
  const text = ["1. 第一题", "2. 第二题", "（3）第三题", "Q4 第四题"].join("\n");
  assert.strictEqual(C.detectQuestionCount(text), 4);
});

test("自动检测题量：JSON 题库", () => {
  const text = JSON.stringify({
    format: "qbf",
    version: "1.0",
    id: "bank.count.test",
    meta: { title: "题量检测" },
    questions: [
      { id: "q001", type: "judge", stem: "甲", answer: true },
      { id: "q002", type: "judge", stem: "乙", answer: false }
    ]
  });
  assert.strictEqual(C.detectQuestionCount(text), 2);
});
test("多空填空逐空判题", () => {
  const bank = C.normalizeBank({
    meta: { title: "多空测试" },
    questions: [
      {
        type: "fill",
        stem: "1+1={{1}}，2+2={{2}}",
        blanks: [{ answers: ["2"] }, { answers: ["4", "四"] }]
      }
    ]
  }).bank;
  const q = bank.questions[0];
  assert.strictEqual(q.blanks.length, 2);
  assert.strictEqual(C.grade(q, { blanks: ["2", "四"] }).correct, true);
  assert.strictEqual(C.grade(q, { blanks: ["2", "5"] }).correct, false);
  assert.strictEqual(C.grade(q, { blanks: ["2", ""] }).correct, false);
});

/* ------------------------------ 子题库 ------------------------------ */
group("子题库");

const chapterBank = C.normalizeBank({
  meta: { title: "子题库测试" },
  questions: [
    { type: "judge", stem: "甲一", answer: "对", chapter: "甲" },
    { type: "judge", stem: "甲二", answer: "对", chapter: "甲" },
    { type: "judge", stem: "乙一", answer: "对", chapter: "乙" },
    { type: "judge", stem: "无章", answer: "对" }
  ]
}).bank;

test("没有 groups 时按章节自动分组", () => {
  const subs = C.subBanks(chapterBank);
  assert.deepStrictEqual(
    subs.map((item) => [item.title, item.questions.length]),
    [["甲", 2], ["乙", 1], ["未分章", 1]]
  );
});

const groupedBank = C.normalizeBank({
  meta: {
    title: "显式分组测试",
    groups: [
      { title: "基础篇", chapters: ["甲", "乙"] },
      { title: "进阶篇", chapters: ["丙"] }
    ]
  },
  questions: [
    { type: "judge", stem: "a1", answer: "对", chapter: "甲" },
    { type: "judge", stem: "b1", answer: "对", chapter: "乙" },
    { type: "judge", stem: "c1", answer: "对", chapter: "丙" },
    { type: "judge", stem: "d1", answer: "对", chapter: "丁" }
  ]
}).bank;

test("meta.groups 可以跨章节合并", () => {
  const subs = C.subBanks(groupedBank);
  assert.deepStrictEqual(
    subs.map((item) => [item.title, item.questions.length]),
    [["基础篇", 2], ["进阶篇", 1], ["其他", 1]]
  );
});
test("legacy JSON 会保留 meta.groups", () => {
  assert.strictEqual(groupedBank.meta.groups.length, 2);
  assert.deepStrictEqual(groupedBank.meta.groups[0], { title: "基础篇", chapters: ["甲", "乙"] });
});
test("分组为空时回退到章节", () => {
  const bank = C.normalizeBank({
    meta: { title: "空分组", groups: [] },
    questions: [{ type: "judge", stem: "x", answer: "对", chapter: "甲" }]
  }).bank;
  assert.strictEqual(C.subBanks(bank)[0].title, "甲");
});
test("练习题池按子题库收窄", () => {
  const subs = C.subBanks(chapterBank);
  assert.strictEqual(subs[0].questions.length, 2);
  assert.strictEqual(subs[2].title, "未分章");
});

/* ------------------------------ 打卡 ------------------------------ */
group("打卡");
test("连续三天", () => {
  const daily = { "2026-01-08": 1, "2026-01-09": 2, "2026-01-10": 3 };
  assert.strictEqual(C.streakDays(daily, new Date(2026, 0, 10, 20).getTime()), 3);
  assert.strictEqual(C.streakDays(daily, new Date(2026, 0, 11, 8).getTime()), 3);
  assert.strictEqual(C.streakDays({}, Date.now()), 0);
  assert.strictEqual(C.todayCount(daily, new Date(2026, 0, 10, 20).getTime()), 3);
});

/* ------------------------------ 汇总 ------------------------------ */
console.log("\n" + (failed ? "FAILED" : "PASSED") + ": " + passed + " passed, " + failed + " failed\n");
if (failed) process.exitCode = 1;
