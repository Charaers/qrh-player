/*!
 * QRH · Quick Review Helper · 界面冒烟测试（需要本机安装 Chrome / Edge）
 *
 * 用 Chrome DevTools Protocol 打开页面、模拟点击与键盘操作，检查：
 *   - 首页 / 练习页 / 答题反馈 / 统计 是否正常渲染
 *   - 键盘选答与提交
 *   - 粘贴导入 CSV
 *   - 移动端宽度下是否横向溢出
 * 同时把关键界面截图保存到 _preview/。
 *
 * 运行：node tests/ui-smoke.js
 */
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const Standalone = require("../tools/standalone.js");

const CHROME =
  process.env.CHROME_PATH ||
  [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
  ].find((p) => fs.existsSync(p));

const root = path.join(__dirname, "..");
const previewDir = path.join(root, "_preview");
const url = "file:///" + path.join(root, "index.html").replace(/\\/g, "/") + "?demo=1";
const plainUrl = "file:///" + path.join(root, "index.html").replace(/\\/g, "/");
const VIDEO_B64 = fs.readFileSync(path.join(root, "tests", "fixtures", "sample.mp4")).toString("base64");
const PORT = 9200 + Math.floor(Math.random() * 300);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "qf-cdp-"));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let passed = 0;
let failed = 0;
let server = null;
let apiServer = null;
const consoleErrors = [];

function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    console.log("  ok  " + name);
  } else {
    failed += 1;
    console.error("  FAIL " + name + (detail ? "\n       " + detail : ""));
  }
}

async function waitFor(fn, label, timeout = 10000) {
  const start = Date.now();
  let lastError = null;
  while (Date.now() - start < timeout) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await sleep(120);
  }
  throw new Error("等待超时：" + label + (lastError ? "（" + lastError.message + "）" : ""));
}

async function openPageTarget() {
  return waitFor(async () => {
    const response = await fetch(`http://127.0.0.1:${PORT}/json/list`);
    const targets = await response.json();
    return targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
  }, "DevTools 页面目标");
}

function connect(ws) {
  let seq = 0;
  const pending = new Map();
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const task = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) task.reject(new Error(message.error.message));
      else task.resolve(message.result);
      return;
    }
    if (message.method === "Runtime.exceptionThrown") {
      const detail = message.params.exceptionDetails || {};
      consoleErrors.push("未捕获异常：" + (detail.exception ? detail.exception.description : detail.text));
    }
    if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
      consoleErrors.push(
        "console.error：" +
          (message.params.args || [])
            .map((a) => a.value || a.description || "")
            .join(" ")
      );
    }
  });
  return function send(method, params) {
    const id = ++seq;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params: params || {} }));
    });
  };
}

(async function main() {
  if (!CHROME) {
    console.error("找不到 Chrome / Edge，可通过 CHROME_PATH 环境变量指定。");
    process.exitCode = 1;
    return;
  }
  fs.mkdirSync(previewDir, { recursive: true });

  const apiBank = {
    format: "qbf",
    version: "1.0",
    id: "bank.api.demo",
    meta: { title: "API 导入测试", subject: "测试", language: "zh-CN" },
    questions: [
      { id: "q001", type: "judge", stem: "API 自动导入成功", answer: true }
    ]
  };
  let aiRequests = 0;
  let aiSawImage = false;
  apiServer = http.createServer(function (req, res) {
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization"
      });
      res.end();
      return;
    }
    if (req.method === "POST" && (req.url === "/files" || req.url === "/v1/files")) {
      let uploadBody = "";
      req.on("data", function (chunk) { uploadBody += chunk; });
      req.on("end", function () {
        aiCloudUploads += 1;
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" });
        res.end(JSON.stringify({ id: "file-api-mock-" + aiCloudUploads, object: "file", filename: "mock", purpose: "user_data" }));
      });
      return;
    }
    if (req.method === "POST" && req.url === "/v1/chat/completions") {
      let body = "";
      req.on("data", function (chunk) {
        body += chunk;
      });
      req.on("end", function () {
        aiRequests += 1;
        if (body.indexOf("image_url") >= 0) aiSawImage = true;
        if (body.indexOf('\\"type\\":\\"file\\"') >= 0 || body.indexOf('"type":"file"') >= 0) aiSawFile = true;
        let payload;
        let tutorContent = "";
        if (body.indexOf("ai_tutor") >= 0) {
          tutorContent =
            "这道题的关键是先看题干条件，再逐步代入验证。你的思路方向是对的。\n\n" +
            Array.from({ length: 80 }, function (_, i) {
              return "补充说明 " + (i + 1) + "：先看题干条件，再逐步代入验证，最后检查结果。";
            }).join("\n");
          payload = null;
        } else if (body.indexOf("ai_coach") >= 0) {
          payload = {
            summary: "最近的计算题需要再巩固。",
            weakConcepts: [
              { name: "基础计算", questionIds: ["q001"], confidence: 0.8, advice: "先慢下来，逐项检查。" }
            ],
            errorPatterns: [{ type: "careless", count: 2, advice: "计算后回代检查。" }],
            plan: {
              title: "AI 练习计划",
              minutes: 10,
              advice: "先做一题计算，再复述步骤。",
              items: [{ questionId: "q001", reason: "最近错过同类计算题。" }]
            }
          };
        } else if (body.indexOf("章节分类器") >= 0) {
          var assignmentIds = [];
          var idPattern = /\\"id\\":\\"(q\d+)\\"/g;
          var idMatch;
          while ((idMatch = idPattern.exec(body))) {
            if (assignmentIds.indexOf(idMatch[1]) < 0) assignmentIds.push(idMatch[1]);
          }
          payload = {
            chapters: ["AI 整理章节"],
            assignments: assignmentIds.map(function (id) {
              return { id: id, chapter: "AI 整理章节" };
            })
          };
        } else {
          var rangeMatch = body.match(/只生成第 (\d+)–(\d+) 题/);
          var batchStart = rangeMatch ? Number(rangeMatch[1]) : 1;
          var batchEnd = rangeMatch ? Number(rangeMatch[2]) : 1;
          var batchQuestions = [];
          for (var questionNumber = batchStart; questionNumber <= batchEnd; questionNumber += 1) {
            batchQuestions.push({
              id: "q" + String(questionNumber).padStart(3, "0"),
              type: "judge",
              stem: "第 " + questionNumber + " 题：当 $x=1$ 时，$x^2$ 等于 1",
              chapter: "第 " + Math.ceil(questionNumber / 20) + " 章",
              answer: true
            });
          }
          var chapterTest = body.indexOf("第一章 基础") >= 0;
          payload = {
            format: "qbf",
            version: "1.0",
            id: chapterTest ? "bank.ai.chapters" : "bank.ai.generated",
            meta: { title: chapterTest ? "章节测试" : "AI 生成测试", subject: "测试", language: "zh-CN" },
            questions: batchQuestions
          };
        }
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "no-store"
        });
        res.end(JSON.stringify({ choices: [{ message: { content: tutorContent || JSON.stringify(payload) } }] }));
      });
      return;
    }
    if (req.url && req.url.indexOf("/bank") === 0) {
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store"
      });
      res.end(JSON.stringify(apiBank));
      return;
    }
    res.writeHead(404, { "Access-Control-Allow-Origin": "*" });
    res.end("not found");
  });
  await new Promise(function (resolve) {
    apiServer.listen(0, "127.0.0.1", resolve);
  });
  const apiPort = apiServer.address().port;

  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--hide-scrollbars",
      "--remote-debugging-port=" + PORT,
      "--user-data-dir=" + profile,
      "--window-size=1280,1000",
      "about:blank"
    ],
    { stdio: "ignore" }
  );

  try {
    const target = await openPageTarget();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve);
      ws.addEventListener("error", reject);
    });
    const send = connect(ws);

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Log.enable");

    const evaluate = async (expression) => {
      const result = await send("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
        userGesture: true
      });
      if (result.exceptionDetails) {
        throw new Error("页面脚本报错：" + (result.exceptionDetails.exception || {}).description);
      }
      return result.result.value;
    };

    const screenshot = async (name) => {
      const shot = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(path.join(previewDir, name + ".png"), Buffer.from(shot.data, "base64"));
    };

    const go = async (targetUrl) => {
      await send("Page.navigate", { url: targetUrl });
      await waitFor(() => evaluate('document.readyState === "complete"'), "页面加载");
      await sleep(350);
    };

    const click = async (selector) => {
      const ok = await evaluate(
        "(function(){var el=document.querySelector(" + JSON.stringify(selector) + "); if(!el) return false; if(el.focus) el.focus(); el.click(); return true;})()"
      );
      if (!ok) throw new Error("找不到元素：" + selector);
      await sleep(180);
    };

    const backHome = async () => {
      await click('[data-act="back-home"]');
      if (await evaluate('!!document.querySelector("#dlgExit[open]")')) {
        await click('[data-act="exit-save"]');
      }
      await sleep(160);
    };

    console.log("\n首页");
    await go(url);
    check("标题渲染", (await evaluate("document.querySelector('.hero h1') && document.querySelector('.hero h1').textContent")).indexOf("计算机网络基础") >= 0);
    check("六种练习方式", (await evaluate("document.querySelectorAll('.mode-card').length")) === 6);
    check("题库下拉已填充", (await evaluate("document.querySelectorAll('#bankSelect option').length")) === 2);
    check("章节筛选已填充", (await evaluate("document.querySelectorAll('.chapter-chip').length")) === 6);
    check("没有横向溢出", (await evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")) === true);
    await screenshot("home");
    check(
      "页脚显示版本",
      (await evaluate("document.querySelector('#footerVersion').textContent")).indexOf("QRH 3.1 Beta · PWA / Web") >= 0
    );
    await click('[data-act="settings-open"]');
    check("设置页可打开", (await evaluate("document.querySelector('#dlgSettings').open")) === true);
    check("设置页语言按钮", (await evaluate("document.querySelector('#setLangZh').classList.contains('active')")) === true);
    check("设置页包含高级智能", (await evaluate("document.querySelector('#settingsAdvanced').hidden")) === false);
    check("设置页有单选自动下一题开关", (await evaluate("!!document.querySelector('#setAutoNext')")) === true);
    check("设置页有多选自动下一题开关", (await evaluate("!!document.querySelector('#setAutoNextMultiple')")) === true);
    check("设置页有判断题自动提交跳转开关", (await evaluate("!!document.querySelector('#setAutoNextJudge')")) === true);
    check("判断题自动提交默认开启", (await evaluate("document.querySelector('#setAutoNextJudge').checked")) === true);
    await evaluate(
      "(function(){var c=document.querySelector('#setAutoNextMultiple');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(200);
    check(
      "多选自动跳转开关已保存",
      (await evaluate("localStorage.getItem('qrh.state.v1') || ''")).indexOf('"autoNextMultiple":true') >= 0
    );
    await evaluate(
      "(function(){var c=document.querySelector('#setAutoNextMultiple');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await evaluate(
      "(function(){var c=document.querySelector('#setAutoNextJudge');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(200);
    check(
      "判断自动跳转开关已保存",
      (await evaluate("localStorage.getItem('qrh.state.v1') || ''")).indexOf('"autoNextJudge":false') >= 0
    );
    await evaluate(
      "(function(){var c=document.querySelector('#setAutoNextJudge');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await evaluate(
      "(function(){var c=document.querySelector('#setAutoNext');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(260);
    check(
      "自动下一题开关已保存",
      (await evaluate("localStorage.getItem('qrh.state.v1') || ''")).indexOf('"autoNextSingle":true') >= 0
    );
    await evaluate(
      "(function(){var c=document.querySelector('#setAutoNext');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await screenshot("settings");
    await click('[data-act="settings-close"]');

    console.log("\n教程与 API 帮助");
    await click('[data-act="help"][data-topic="home"]');
    check("首页教程打开", (await evaluate('document.querySelector("#dlgTutorial").open')) === true);
    check(
      "教程包含新手步骤",
      (await evaluate("document.querySelector('#tutorialBody').textContent")).indexOf("第一次使用") >= 0
    );
    await screenshot("tutorial-home");
    await click('[data-act="tutorial-close"]');
    await click('[data-act="import-open"]');
    await click('[data-act="ai-open"]');
    await click('#dlgAi [data-act="help"][data-topic="ai"]');
    check(
      "AI 教程包含 Key 创建",
      (await evaluate("document.querySelector('#tutorialBody').textContent")).indexOf("API Key 怎么创建") >= 0
    );
    await click('#tutorialBody [data-act="help"][data-topic="ai-key"]');
    check(
      "API Key 教程包含服务商",
      (await evaluate("document.querySelector('#tutorialBody').textContent")).indexOf("DeepSeek") >= 0
    );
    await screenshot("tutorial-api-key");
    await click('[data-act="tutorial-close"]');
    await click('[data-act="ai-close"]');
    await click('[data-act="close-import"]');

    console.log("\n多题库切换");
    await evaluate(
      "(function(){var s=document.querySelector('#bankSelect'); s.value=s.options[1].value; s.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(220);
    check("切换到判断题题库", (await evaluate("document.querySelector('.hero h1').textContent")) === "生活常识·判断题");
    check("题量显示 12 题", (await evaluate("document.querySelector('.hero-sub').textContent")).indexOf("12 道题") >= 0);
    await click('[data-act="mode"][data-mode="all"]');
    check("判断题只有两个选项", (await evaluate("document.querySelectorAll('.option').length")) === 2);
    check(
      "判断题选项为正确 / 错误",
      (await evaluate("document.querySelectorAll('.option .opt-text')[0].textContent")) === "正确" &&
        (await evaluate("document.querySelectorAll('.option .opt-text')[1].textContent")) === "错误"
    );
    await backHome();
    await evaluate(
      "(function(){var s=document.querySelector('#bankSelect'); s.value=s.options[0].value; s.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(220);
    check("切回网络题库", (await evaluate("document.querySelector('.hero h1').textContent")) === "计算机网络基础");

    console.log("\n总题库 / 子题库切换");
    check("范围切换面板出现", (await evaluate("!!document.querySelector('.scope-panel')")) === true);
    check("默认是总题库", (await evaluate("document.querySelector('.segmented button.active').textContent")) === "总题库");
    check("总题库模式没有子题库标签", (await evaluate("document.querySelectorAll('.subbank-tab').length")) === 0);
    await click('[data-act="scope-mode"][data-mode="sub"]');
    check("切换到子题库模式", (await evaluate("document.querySelectorAll('.subbank-tab').length")) === 5);
    check("子题库模式隐藏章节筛选", (await evaluate("!!document.querySelector('.chapter-picker')")) === false);
    await click(".subbank-tab:nth-child(4)");
    check("子题库可多选", (await evaluate("document.querySelectorAll('.subbank-tab.active').length")) === 2);
    await click(".subbank-tab:nth-child(1)");
    check("取消概述后只剩传输层", (await evaluate("document.querySelectorAll('.subbank-tab.active').length")) === 1);
    check("选中传输层子题库", (await evaluate("document.querySelector('.hero h1').textContent")).indexOf("传输层") >= 0);
    check("子题库题量收窄", (await evaluate("document.querySelector('.hero-sub').textContent")).indexOf("5 道题") >= 0);
    check("子题库模式卡片同步", (await evaluate("document.querySelector('.mode-card .mode-count').textContent")) === "5");
    check("子题库智能推荐同步", (await evaluate("document.querySelector('.smart-side b').textContent")).indexOf("推荐 5 题") >= 0);
    await click(".subbank-tab:nth-child(3)");
    check("子题库多选数量正确", (await evaluate("document.querySelectorAll('.subbank-tab.active').length")) === 2);
    check("多选子题库题量为并集", (await evaluate("document.querySelector('.hero-sub').textContent")).indexOf("12 道题") >= 0);
    check(
      "多选子题库提示",
      (await evaluate("document.querySelector('.scope-hint').textContent")).indexOf("已选 2 / 5") >= 0
    );
    await screenshot("sub-bank-multi");
    await click(".subbank-tab:nth-child(3)");
    await click(".subbank-tab:nth-child(4)");
    await sleep(100);
    check(
      "至少保留一个子题库提示",
      (await evaluate("document.getElementById('toasts').textContent")).indexOf("至少保留一个子题库") >= 0
    );
    await screenshot("sub-bank");
    await click('[data-act="scope-mode"][data-mode="all"]');
    check("切回总题库", (await evaluate("document.querySelector('.hero-sub').textContent")).indexOf("27 道题") >= 0);
    check("总题库恢复章节筛选", (await evaluate("!!document.querySelector('.chapter-picker')")) === true);
    check("章节标签共 6 个", (await evaluate("document.querySelectorAll('.chapter-chip').length")) === 6);

    console.log("\n章节多选");
    check("默认全部章节", (await evaluate("document.querySelector('.chapter-chip[data-act=\"all-chapters\"]').classList.contains('active')")) === true);
    await click('.chapter-chip[data-act="toggle-chapter"][data-chapter="传输层"]');
    check(
      "选中传输层章节",
      Number(await evaluate("document.querySelector('.filter-note b').textContent")) === 5
    );
    check("章节可多选前状态", (await evaluate("document.querySelectorAll('.chapter-chip.active').length")) === 1);
    await click('.chapter-chip[data-act="toggle-chapter"][data-chapter="网络层"]');
    check(
      "多选章节题量为并集",
      Number(await evaluate("document.querySelector('.filter-note b').textContent")) === 12
    );
    check("两个章节同时激活", (await evaluate("document.querySelectorAll('.chapter-chip.active').length")) === 2);
    check("多选章节模式卡片同步", (await evaluate("document.querySelector('.mode-card .mode-count').textContent")) === "12");
    await evaluate("document.getElementById('toasts').innerHTML=''");
    await screenshot("chapter-multi");
    await click('.chapter-chip[data-act="toggle-chapter"][data-chapter="网络层"]');
    await click('.chapter-chip[data-act="toggle-chapter"][data-chapter="传输层"]');
    await sleep(100);
    check(
      "至少保留一个章节提示",
      (await evaluate("document.getElementById('toasts').textContent")).indexOf("至少保留一个章节") >= 0
    );
    await click('[data-act="all-chapters"]');
    check(
      "全部章节恢复 27 题",
      Number(await evaluate("document.querySelector('.filter-note b').textContent")) === 27
    );

    console.log("\n题型选择");
    check("默认选中全部 5 种题型", (await evaluate("document.querySelectorAll('.type-chip.active').length")) === 5);
    check("题型按钮共 5 个", (await evaluate("document.querySelectorAll('.type-chip').length")) === 5);
    await click('.type-chip[data-type="single"]');
    check("取消单选后剩 4 种", (await evaluate("document.querySelectorAll('.type-chip.active').length")) === 4);
    check(
      "取消单选后题量减少",
      Number(await evaluate("document.querySelector('.filter-note b').textContent")) < 27
    );
    await click('.type-chip[data-type="multiple"]');
    await click('.type-chip[data-type="fill"]');
    await click('.type-chip[data-type="short"]');
    check("只保留判断题型", (await evaluate("document.querySelectorAll('.type-chip.active').length")) === 1);
    check(
      "判断题标签仍激活",
      (await evaluate("document.querySelector('.type-chip[data-type=\"judge\"]').classList.contains('active')")) === true
    );
    const judgeCount = Number(
      await evaluate("document.querySelector('.type-chip[data-type=\"judge\"] .type-count').textContent")
    );
    check(
      "题量等于判断题数量",
      Number(await evaluate("document.querySelector('.filter-note b').textContent")) === judgeCount,
      "judge=" + judgeCount
    );
    const noteCounts = await evaluate(
      "Array.prototype.map.call(document.querySelectorAll('.filter-note b'), function(b){return Number(b.textContent);})"
    );
    check("重点计数不超过筛选题量", noteCounts.length < 2 || noteCounts[1] <= noteCounts[0], JSON.stringify(noteCounts));
    await click('.type-chip[data-type="judge"]');
    await sleep(100);
    check(
      "至少保留一种题型提示",
      (await evaluate("document.getElementById('toasts').textContent")).indexOf("至少保留一种题型") >= 0
    );
    check("最后一种题型不能取消", (await evaluate("document.querySelectorAll('.type-chip.active').length")) === 1);
    await screenshot("type-filter");
    await click('[data-act="mode"][data-mode="all"]');
    check("只练判断题进入练习", (await evaluate("document.querySelector('.badge-brand').textContent")) === "判断题");
    check(
      "判断题模式题量正确",
      (await evaluate("document.querySelector('.practice-title span').textContent")).indexOf("1 / " + judgeCount) >= 0
    );
    await backHome();
    await click('[data-act="all-types"]');
    check("全选恢复 5 种题型", (await evaluate("document.querySelectorAll('.type-chip.active').length")) === 5);
    check(
      "全选题量恢复 27",
      Number(await evaluate("document.querySelector('.filter-note b').textContent")) === 27
    );

    console.log("\n练习与判题");
    await click('[data-act="mode"][data-mode="all"]');
    check("进入练习页", (await evaluate("!!document.querySelector('.practice')")) === true);
    check("第一题是单选题", (await evaluate("document.querySelector('.badge-brand').textContent")) === "单选题");
    check("进度显示 1 / 27", (await evaluate("document.querySelector('.practice-title span').textContent")).indexOf("1 / 27") >= 0);
    check(
      "单选显示点击即作答提示",
      (await evaluate("document.querySelector('.answer-tip') && document.querySelector('.answer-tip').textContent")).indexOf("点击选项即作答") >= 0
    );
    const firstStem = await evaluate("document.querySelector('.q-stem').textContent");

    await evaluate(
      "document.dispatchEvent(new KeyboardEvent('keydown',{key:'b',bubbles:true,cancelable:true}))"
    );
    await sleep(200);
    check("单选点击/按键即提交", (await evaluate("!!document.querySelector('.feedback')")) === true);
    check("单选不再显示提交按钮", (await evaluate("!!document.querySelector('[data-act=\"submit\"]')")) === false);
    check("反馈为答对样式", (await evaluate("document.querySelector('.feedback').className")).indexOf("ok") >= 0);
    check("展示了解析", (await evaluate("document.querySelector('.fb-exp') && document.querySelector('.fb-exp').textContent.length > 10")) === true);
    check("答题卡记录 1 题", (await evaluate("document.querySelectorAll('.qmap .correct').length")) === 1);
    check(
      "答题卡当前题高亮不被裁切",
      (await evaluate(
        "(function(){var m=document.querySelector('.qmap');var b=document.querySelector('.qmap button.current');return getComputedStyle(m).paddingTop==='6px' && getComputedStyle(b).boxShadow.indexOf('inset')>=0;})()"
      )) === true
    );
    await screenshot("answered");

    await click('[data-act="next"]');
    check("下一题题干已变化", (await evaluate("document.querySelector('.q-stem').textContent")) !== firstStem);
    check("进度显示 2 / 27", (await evaluate("document.querySelector('.practice-title span').textContent")).indexOf("2 / 27") >= 0);

    await backHome();
    check("返回首页", (await evaluate("!!document.querySelector('.hero h1')")) === true);
    check(
      "统计已更新",
      (await evaluate("document.querySelector('.accuracy-text').textContent")).indexOf("累计作答 1 次") >= 0
    );
    check("正确率 100%", (await evaluate("document.querySelector('.ring strong').textContent")) === "100%");
    check("错题本为空", (await evaluate("document.querySelector('.mini-stat b').textContent")) === "0");

    console.log("\n五种题型");
    await click('[data-act="mode"][data-mode="all"]');
    await click('[data-act="jump"][data-idx="4"]');
    check("填空题渲染输入框", (await evaluate("!!document.querySelector('#answerInput.text-input')")) === true);
    await evaluate(
      "(function(){var el=document.querySelector('#answerInput'); el.value='bps'; el.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('[data-act=\"submit\"]').click();})()"
    );
    await sleep(220);
    check("填空判题通过", (await evaluate("document.querySelector('.feedback').className")).indexOf("ok") >= 0);

    await click('[data-act="jump"][data-idx="5"]');
    check("简答题渲染文本域", (await evaluate("!!document.querySelector('textarea#answerInput')")) === true);
    await evaluate(
      "(function(){var el=document.querySelector('#answerInput'); el.focus(); el.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));})()"
    );
    check(
      "输入答案时方向键不会切换题目",
      (await evaluate("document.querySelector('.practice-title span').textContent")).indexOf("6 / 27") >= 0
    );
    await evaluate(
      "(function(){var el=document.querySelector('#answerInput'); el.value='需要建立连接并独占线路，分组交换采用存储转发和统计复用。'; el.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('[data-act=\"submit\"]').click();})()"
    );
    await sleep(220);
    check("简答进入自评", (await evaluate("!!document.querySelector('[data-act=\"self-correct\"]')")) === true);
    check(
      "显示参考答案",
      (await evaluate("document.querySelector('.fb-answer') && document.querySelector('.fb-answer').textContent.length > 10")) === true
    );
    await screenshot("short-self");
    await click('[data-act="self-correct"]');
    check("自评后记录答对", (await evaluate("document.querySelector('.feedback').className")).indexOf("ok") >= 0);

    await click('[data-act="jump"][data-idx="2"]');
    await click(".option");
    check("判断题也点击即提交", (await evaluate("!!document.querySelector('.feedback')")) === true);
    check("判断题答错反馈", (await evaluate("document.querySelector('.feedback').className")).indexOf("bad") >= 0);
    check(
      "错题显示「你的选择」",
      (await evaluate("document.querySelector('.feedback').textContent")).indexOf("你的选择") >= 0
    );
    check(
      "错题提供本章重练",
      (await evaluate("!!document.querySelector('[data-act=\"practice-chapter-wrong\"]')")) === true
    );
    check(
      "错题可标记掌握",
      (await evaluate("!!document.querySelector('[data-act=\"mark-mastered\"]')")) === true
    );
    await screenshot("judge-wrong");

    await click('[data-act="jump"][data-idx="3"]');
    await click(".option");
    check("多选题不会自动提交", (await evaluate("!!document.querySelector('.feedback')")) === false);
    check(
      "多选题仍显示提交按钮",
      (await evaluate("!!document.querySelector('[data-act=\"submit\"]')")) === true
    );

    await backHome();
    await click('[data-act="mode"][data-mode="wrong"]');
    await sleep(150);
    await backHome();
    check(
      "顺序练习卡片显示继续",
      (await evaluate("document.querySelector('[data-act=\"mode\"][data-mode=\"all\"]').textContent")).indexOf("继续顺序练习") >= 0
    );
    await click('[data-act="mode"][data-mode="all"]');
    check(
      "顺序练习记忆保留",
      (await evaluate("document.querySelector('.practice-title span').textContent")).indexOf("4 / 27") >= 0
    );
    await backHome();
    check("错题本计数 1", (await evaluate("document.querySelectorAll('.mini-stat b')[0].textContent")) === "1");
    check(
      "统计累计 4 次作答",
      (await evaluate("document.querySelector('.accuracy-text').textContent")).indexOf("累计作答 4 次") >= 0
    );
    check("薄弱知识点可点击", (await evaluate("document.querySelectorAll('.chip-action').length")) >= 1);
    await click(".chip-action");
    check(
      "点击薄弱知识点查看错题",
      (await evaluate("document.querySelector('#dlgBrowseTitle').textContent")).indexOf("薄弱知识点") >= 0
    );
    check(
      "薄弱知识点错题列表",
      (await evaluate("document.querySelectorAll('.browse-item').length")) >= 1
    );
    check(
      "错题列表可只练这些",
      (await evaluate("!document.querySelector('#browsePractice').hidden")) === true
    );
    await click('[data-act="browse-close"]');
    await click('.mini-stat[data-status="wrong"]');
    check(
      "题量卡片跳转错题本",
      (await evaluate("document.querySelector('#dlgBrowseTitle').textContent")) === "错题本"
    );
    await click('[data-act="browse-close"]');

    console.log("\n粘贴导入 CSV");
    await click('[data-act="import-open"]');
    check("导入弹窗打开", (await evaluate('document.querySelector("#dlgImport").open')) === true);
    check(
      "弹窗打开后焦点进入",
      (await evaluate("!!document.activeElement.closest('#dlgImport')")) === true
    );
    check("AI 生成区已加入", (await evaluate("!!document.querySelector('.ai-box')")) === true);
    const kit = await evaluate(
      "(function(){var k=window.QBF_KIT||{};return {len:(k.text||'').length, file:k.filename, qbf:(k.text||'').indexOf('QBF 2.1')>=0};})()"
    );
    check("规则包已加载", kit.len > 5000 && kit.qbf === true && kit.file === "题库规则一键包.md", JSON.stringify(kit));
    await click('[data-act="copy-kit"]');
    await sleep(300);
    const copyToast = await evaluate("document.getElementById('toasts').textContent");
    check("复制规则包有反馈", copyToast.indexOf("复制") >= 0, copyToast);
    await click('[data-act="download-kit"]');
    await sleep(200);
    check(
      "下载规则包有反馈",
      (await evaluate("document.getElementById('toasts').textContent")).indexOf("已下载") >= 0
    );
    await screenshot("import-dialog");
    const csv = [
      "题型,题干,选项A,选项B,答案,解析,章节",
      "单选,UI 测试题：1+1=？,1,2,B,测试解析,测试章",
      "判断,UI 测试题：地球是圆的,,,对,测试解析,测试章"
    ].join("\n");
    await evaluate(
      "(function(){var a=document.querySelector('#pasteArea'); a.value=" +
        JSON.stringify(csv) +
        "; a.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('[data-act=\"import-paste\"]').click();})()"
    );
    await sleep(400);
    check("题库数量变为 3", (await evaluate("document.querySelectorAll('#bankSelect option').length")) === 3);
    check("新题库成为当前题库", (await evaluate("document.querySelector('.hero h1').textContent")) === "粘贴导入");
    check("弹窗已关闭", (await evaluate('document.querySelector("#dlgImport").open')) === false);
    check(
      "关闭后焦点归位",
      (await evaluate("document.activeElement && document.activeElement.dataset.act === 'import-open'")) === true
    );

    console.log("\n本轮小结");
    await click('[data-act="mode"][data-mode="all"]');
    check("新题库共 2 题", (await evaluate("document.querySelector('.practice-title span').textContent")).indexOf("1 / 2") >= 0);
    await click(".option:nth-child(2)");
    await click('[data-act="next"]');
    await click(".option");
    await click('[data-act="next"]');
    check("出现本轮小结", (await evaluate("!!document.querySelector('.summary')")) === true);
    check("小结统计 2 题", (await evaluate("document.querySelector('.summary-sub').textContent")).indexOf("共 2 题") >= 0);
    check("小结展示答题卡", (await evaluate("document.querySelectorAll('.summary .qmap button').length")) === 2);
    await screenshot("summary");
    await backHome();

    console.log("\nQBF 2.1 导入与导出");
    await click('[data-act="import-open"]');
    const qbfBank = JSON.stringify({
      format: "qbf",
      version: "1.0",
      id: "bank.ui.qbf",
      meta: { title: "QBF 测试题库", subject: "UI 测试", language: "zh-CN" },
      questions: [
        {
          id: "q001",
          type: "single",
          stem: "QBF 题 1：1+1=？",
          options: ["1", "2"],
          answer: "B",
          chapter: "UI 测试章",
          tags: ["标签演示", "重点知识"],
          important: true
        },
        {
          id: "q002",
          type: "judge",
          stem: "QBF 题 2：地球是圆的。",
          answer: true,
          chapter: "UI 测试章",
          tags: ["标签演示"]
        }
      ]
    });
    const qbfWrapped = "下面是生成好的题库，请查收：\n\n```json\n" + qbfBank + "\n```\n\n以上。";
    await evaluate(
      "(function(){var a=document.querySelector('#pasteArea'); a.value=" +
        JSON.stringify(qbfWrapped) +
        "; a.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('[data-act=\"import-paste\"]').click();})()"
    );
    await sleep(450);
    if (await evaluate('!!document.querySelector("#dlgPreview[open]")')) {
      await click('[data-act="preview-confirm"]');
      await sleep(350);
    }
    check("QBF 题库导入成功", (await evaluate("document.querySelectorAll('#bankSelect option').length")) === 4);
    check("代码块包裹的题库也能导入", (await evaluate("document.querySelector('.hero h1').textContent")) === "QBF 测试题库");
    check("QBF 题库标题正确", (await evaluate("document.querySelector('.hero h1').textContent")) === "QBF 测试题库");
    check("QBF 题库题量正确", (await evaluate("document.querySelector('.hero-sub').textContent")).indexOf("2 道题") >= 0);
    check(
      "管理卡片标注 QBF 标准",
      /QBF 1\.[01]/.test(await evaluate("document.querySelector('.manage-meta').textContent"))
    );
    const exported = await evaluate(
      "(function(){var s=JSON.parse(localStorage.getItem('qrh.state.v1'));var b=s.banks[s.activeId];var d=window.QBF.fromBank(b);var r=window.QBF.validate(d);return {ok:r.ok, title:d.meta.title, count:d.questions.length, format:d.format};})()"
    );
    check("播放器能导出合法 QBF", exported.ok === true && exported.format === "qbf" && exported.count === 2, JSON.stringify(exported));
    check("导出保留题库标题", exported.title === "QBF 测试题库", JSON.stringify(exported));
    check(
      "首页显示重点题数量",
      (await evaluate("document.querySelector('.hero-sub').textContent")).indexOf("重点 1 题") >= 0
    );

    console.log("\n智能练习与掌握度");
    check(
      "首页有智能练习卡片",
      (await evaluate("document.querySelector('.smart-card') && document.querySelector('.smart-card').textContent")).indexOf("智能练习") >= 0
    );
    check(
      "智能练习推荐题量",
      (await evaluate("document.querySelector('.smart-side b').textContent")).indexOf("推荐 2 题") >= 0
    );
    await click('[data-act="smart"]');
    check("智能练习模式标题", (await evaluate("document.querySelector('.practice-title b').textContent")) === "智能练习");
    check(
      "智能练习读取全部题目",
      (await evaluate("document.querySelector('.practice-title span').textContent")).indexOf("1 / 2") >= 0
    );
    check("新题显示「生题」", (await evaluate("document.querySelector('.mastery-pill').textContent")) === "生题");

    await click(".option:nth-child(2)");
    check("答对一次标记「学习中」", (await evaluate("document.querySelector('.mastery-pill').textContent")) === "学习中");
    await backHome();

    await click('[data-act="mode"][data-mode="all"]');
    check("再次练习显示「学习中」", (await evaluate("document.querySelector('.mastery-pill').textContent")) === "学习中");
    await click(".option:nth-child(2)");
    check("连续两次答对标记「熟题」", (await evaluate("document.querySelector('.mastery-pill').textContent")) === "熟题");
    check(
      "熟题升级提示",
      (await evaluate("document.getElementById('toasts').textContent")).indexOf("熟题") >= 0
    );
    await backHome();
    check(
      "首页掌握度分布更新",
      (await evaluate("document.querySelector('.mastery-legend').textContent")).indexOf("熟题 1") >= 0
    );

    await evaluate(
      "(function(){var s=document.querySelector('#fMastery'); s.value='new'; s.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(200);
    check(
      "按掌握度筛选生效",
      (await evaluate("document.querySelector('.filter-note').textContent")).indexOf("当前筛选 1 题") >= 0
    );
    check(
      "筛选后智能推荐同步",
      (await evaluate("document.querySelector('.smart-side b').textContent")).indexOf("推荐 1 题") >= 0
    );
    await click('[data-act="mode"][data-mode="all"]');
    check("只练生题", (await evaluate("document.querySelector('.practice-title span').textContent")).indexOf("1 / 1") >= 0);
    await backHome();
    await evaluate(
      "(function(){var s=document.querySelector('#fMastery'); s.value=''; s.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(200);

    console.log("\n三级标签与重点题");
    await click('[data-act="mode"][data-mode="all"]');
    check("一级标签显示题型", (await evaluate("document.querySelector('.badge-brand').textContent")) === "单选题");
    check(
      "二级标签显示知识点",
      (await evaluate("document.querySelectorAll('.tag-key')[1].textContent")) === "知识点"
    );
    check(
      "二级标签包含章节与知识点",
      (await evaluate("document.querySelector('.q-tags').textContent")).indexOf("UI 测试章") >= 0 &&
        (await evaluate("document.querySelector('.q-tags').textContent")).indexOf("标签演示") >= 0
    );
    check(
      "重点题显示三级标签",
      (await evaluate("document.querySelector('.badge-important').textContent")).indexOf("重点题") >= 0
    );
    await click('[data-act="skip"]');
    check("非重点题不显示重点标签", (await evaluate("!!document.querySelector('.badge-important')")) === false);
    check("第二题题型为判断题", (await evaluate("document.querySelector('.badge-brand').textContent")) === "判断题");
    await backHome();

    await click('input[data-filter="importantOnly"]');
    check(
      "只看重点题筛选生效",
      (await evaluate("document.querySelector('.filter-note').textContent")).indexOf("当前筛选 1 题") >= 0
    );
    await click('[data-act="mode"][data-mode="all"]');
    check(
      "重点题模式只练 1 题",
      (await evaluate("document.querySelector('.practice-title span').textContent")).indexOf("1 / 1") >= 0
    );
    check("筛选后仍显示重点标签", (await evaluate("!!document.querySelector('.badge-important')")) === true);
    await backHome();

    console.log("\n格式说明弹窗");
    await click('[data-act="format-help"]');
    check("格式说明打开", (await evaluate('document.querySelector("#dlgHelp").open')) === true);
    check("包含 QBF 规则表", (await evaluate("document.querySelectorAll('.spec-table tr').length")) >= 7);
    check(
      "格式说明提到 QBF",
      (await evaluate("document.querySelector('#dlgHelp').textContent")).indexOf("QBF 2.1") >= 0
    );
    await screenshot("format-help");
    await click('[data-act="close-help"]');

    console.log("\nDeepSeek 跳转");
    await click('[data-act="import-open"]');
    await evaluate(
      "window.__deepseekUrl=null; window.__origOpen=window.open; window.open=function(url){window.__deepseekUrl=url; return {opener:null};}; true"
    );
    await click('[data-act="open-deepseek"]');
    await sleep(300);
    const deepseek = await evaluate("({url:window.__deepseekUrl, toast:document.getElementById('toasts').textContent})");
    check(
      "DeepSeek 链接带预填指令",
      Boolean(deepseek.url) &&
        deepseek.url.indexOf("https://chat.deepseek.com/?q=") === 0 &&
        decodeURIComponent(deepseek.url).indexOf("QBF 2.1") >= 0,
      JSON.stringify(deepseek)
    );
    check(
      "DeepSeek 跳转有反馈",
      String(deepseek.toast).indexOf("DeepSeek") >= 0,
      JSON.stringify(deepseek)
    );
    await evaluate("window.open=window.__origOpen; true");

    console.log("\n移动端");
    await send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true
    });
    await go(url);
    await evaluate(
      "(function(){var s=document.querySelector('#bankSelect'); if(!s) return; s.value=s.options[0].value; s.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(250);
    check("移动端没有横向溢出", (await evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2")) === true);
    check("移动端显示题库标题", (await evaluate("document.querySelector('.hero h1').textContent")) === "计算机网络基础");
    check(
      "练习记录已持久化",
      (await evaluate("document.querySelector('.hero-sub').textContent")).indexOf("已练 4 题") >= 0
    );
    await screenshot("mobile-home");

    await click('[data-act="mode"][data-mode="all"]');
    check("移动端练习页无横向溢出", (await evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2")) === true);
    check(
      "移动端设置按钮可见",
      (await evaluate("getComputedStyle(document.querySelector('.settings-btn')).display")) !== "none"
    );
    await screenshot("mobile-practice");
    await evaluate("document.documentElement.classList.add('is-mobile-shell')");
    check(
      "手机版隐藏快捷键",
      (await evaluate("getComputedStyle(document.querySelector('.tips')).display")) === "none"
    );
    await evaluate("document.documentElement.classList.remove('is-mobile-shell')");

    await send("Emulation.setDeviceMetricsOverride", {
      width: 320,
      height: 640,
      deviceScaleFactor: 2,
      mobile: true
    });
    await go(url);
    check("320px 窄屏无横向溢出", (await evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2")) === true);
    check(
      "320px 设置按钮在屏内",
      (await evaluate(
        "(function(){var r=document.querySelector('.settings-btn').getBoundingClientRect();return getComputedStyle(document.querySelector('.settings-btn')).display!=='none' && r.width>0 && r.right<=window.innerWidth+1;})()"
      )) === true
    );
    await screenshot("mobile-320");

    await send("Emulation.clearDeviceMetricsOverride");

    console.log("\n空状态与深色模式");
    // 先让当前页面的 setItem 失效，避免跳转时 pagehide 的自动保存把记录写回去
    await evaluate(
      "localStorage.removeItem('qrh.state.v1'); Storage.prototype.setItem = function(){ throw new Error('blocked'); }; true"
    );
    await go(plainUrl);
    check("空状态引导页", (await evaluate("!!document.querySelector('.empty')")) === true);
    check(
      "空状态提示语",
      (await evaluate("document.querySelector('.empty h1').textContent")).indexOf("题库") >= 0
    );
    await screenshot("empty");

    await send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-color-scheme", value: "dark" }]
    });
    await go(url);
    const bodyBg = await evaluate("getComputedStyle(document.body).backgroundColor");
    check("深色模式生效", bodyBg === "rgb(14, 16, 22)", bodyBg);
    await screenshot("dark-home");
    await click('[data-act="mode"][data-mode="all"]');
    await screenshot("dark-practice");

    console.log("\n单文件离线版");
    await send("Emulation.setEmulatedMedia", { features: [] });
    const standaloneFile = Standalone.build({
      bankFile: path.join(root, "standard", "examples", "networking.qbf.json"),
      outFile: path.join(os.tmpdir(), "qf-standalone-" + Date.now() + ".html")
    });
    await go("file:///" + standaloneFile.replace(/\\/g, "/"));
    check(
      "单文件版自动加载内置题库",
      (await evaluate("document.querySelector('.hero h1').textContent")) === "计算机网络基础"
    );
    check(
      "单文件版题量正确",
      (await evaluate("document.querySelector('.hero-sub').textContent")).indexOf("27 道题") >= 0
    );
    check(
      "单文件版没有外部脚本",
      (await evaluate("Array.prototype.every.call(document.scripts, function(s){return !s.src;})")) === true
    );
    check(
      "单文件版内置规则包",
      (await evaluate("window.QBF_KIT && window.QBF_KIT.text.length > 5000")) === true
    );
    check(
      "单文件版页脚版本",
      (await evaluate("document.querySelector('#footerVersion').textContent")).indexOf("QRH 3.1 Beta · 单文件版") >= 0
    );
    const stableFile = Standalone.build({
      bankFile: path.join(root, "standard", "examples", "networking.qbf.json"),
      outFile: path.join(os.tmpdir(), "qf-standalone-stable-" + Date.now() + ".html"),
      channel: "stable"
    });
    await go("file:///" + stableFile.replace(/\\/g, "/"));
    check(
      "3.0 单文件页脚版本",
      (await evaluate("document.querySelector('#footerVersion').textContent")).indexOf("QRH 3.0 · 单文件版") >= 0
    );
    await click('[data-act="settings-open"]');
    check("3.0 隐藏高级智能", (await evaluate("document.querySelector('#settingsAdvanced').hidden")) === true);
    await click('[data-act="settings-close"]');
    const testStandaloneFile = Standalone.build({
      bankFile: path.join(root, "standard", "examples", "networking.qbf.json"),
      outFile: path.join(os.tmpdir(), "qf-standalone-test32-" + Date.now() + ".html"),
      channel: "3.2-test"
    });
    await go("file:///" + testStandaloneFile.replace(/\\/g, "/"));
    check(
      "3.2 Test 单文件页脚版本",
      (await evaluate("document.querySelector('#footerVersion').textContent")).indexOf("QRH 3.2 Test · 单文件版") >= 0
    );
    await click('[data-act="settings-open"]');
    check("3.2 Test 显示高级智能", (await evaluate("document.querySelector('#settingsAdvanced').hidden")) === false);
    await click('[data-act="settings-close"]');
    await go("file:///" + standaloneFile.replace(/\\/g, "/"));
    const standaloneUrl = await evaluate("location.href");
    await click(".brand");
    await sleep(200);
    check(
      "单文件版点击左上角不跳转",
      (await evaluate("location.href")) === standaloneUrl &&
        (await evaluate("!!document.querySelector('.hero')")) === true
    );
    const pdfBase64 = fs
      .readFileSync(path.join(root, "tests", "fixtures", "sample.pdf"))
      .toString("base64");
    const pdfText = await evaluate(
      "(async function(){var b=Uint8Array.from(atob(" +
        JSON.stringify(pdfBase64) +
        "),c=>c.charCodeAt(0));var f=new File([b],'sample.pdf',{type:'application/pdf'});return await window.QRH.extractText(f);})()"
    );
    check("单文件版 PDF 文本提取", pdfText.indexOf("QRH PDF Test") >= 0, pdfText.slice(0, 200));
    await screenshot("standalone");

    console.log("\nPWA / Service Worker（HTTP）");
    const httpPort = 9400 + Math.floor(Math.random() * 300);
    server = spawn(process.execPath, [path.join(root, "tools", "serve.js"), String(httpPort)], { stdio: "ignore" });
    await waitFor(
      async () => {
        try {
          const response = await fetch("http://127.0.0.1:" + httpPort + "/index.html");
          return response.ok;
        } catch (error) {
          return false;
        }
      },
      "静态服务器启动",
      8000
    );
    await go("http://127.0.0.1:" + httpPort + "/index.html?demo=1");
    const swUrl = await evaluate(
      "new Promise(function(resolve){var done=false;navigator.serviceWorker.ready.then(function(r){done=true;resolve(r.active?r.active.scriptURL:'');});setTimeout(function(){if(!done)resolve('TIMEOUT');},5000);})"
    );
    check("Service Worker 已注册", String(swUrl).indexOf("sw.js") >= 0, String(swUrl));
    const manifest = await evaluate("fetch('./manifest.webmanifest').then(function(r){return r.json();})");
    check("manifest 可读取", manifest && manifest.name === "QRH · Quick Review Helper", JSON.stringify(manifest));
    check("manifest 图标齐全", Boolean(manifest && manifest.icons && manifest.icons.length >= 3));
    const pwaKit = await evaluate("fetch('./llm-kit.js').then(function(r){return r.text();})");
    check("PWA 包含规则包", String(pwaKit).indexOf("QBF_KIT") >= 0);
    await screenshot("pwa-http");
    await go("http://127.0.0.1:" + httpPort + "/dist/pwa-3.0/index.html?demo=1");
    await sleep(220);
    check(
      "3.0 PWA 页脚版本",
      (await evaluate("document.querySelector('#footerVersion').textContent")).indexOf("QRH 3.0 · PWA / Web") >= 0
    );
    check("3.0 PWA 隐藏高级智能", (await evaluate("document.querySelector('#settingsAdvanced').hidden")) === true);
    await go("http://127.0.0.1:" + httpPort + "/dist/pwa-3.2-test/index.html?demo=1");
    await sleep(220);
    check(
      "3.2 Test PWA 页脚版本",
      (await evaluate("document.querySelector('#footerVersion').textContent")).indexOf("QRH 3.2 Test · PWA / Web") >= 0
    );
    check("3.2 Test PWA 显示高级智能", (await evaluate("document.querySelector('#settingsAdvanced').hidden")) === false);

    console.log("\nUX 2.0：筛选 / 统计 / 计时 / 答题卡 / 编辑器");
    await go(url);
    await click('[data-act="toggle-advanced"]');
    check("更多筛选可展开", (await evaluate("document.querySelector('.advanced-filters').hidden")) === false);
    await evaluate(
      "(function(){var s=document.querySelector('#fMastery');s.value='weak';s.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(180);
    check(
      "已选筛选摘要显示",
      (await evaluate("document.querySelector('.active-filters').textContent")).indexOf("掌握度 薄弱") >= 0
    );
    await click('[data-act="clear-filter"][data-filter="mastery"]');
    check(
      "可单独清除筛选条件",
      (await evaluate("document.querySelector('.active-filters').textContent")).indexOf("掌握度 薄弱") < 0
    );

    await click('.chapter-chip[data-act="toggle-chapter"][data-chapter="传输层"]');
    await click('[data-act="settings-open"]');
    await evaluate(
      "(function(){var c=document.querySelector('#setStatsFollow');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await click('[data-act="settings-close"]');
    await sleep(180);
    check(
      "统计跟随筛选生效",
      (await evaluate("document.querySelector('.hero-sub').textContent")).indexOf("5 道题") >= 0
    );
    await click('[data-act="settings-open"]');
    await evaluate(
      "(function(){var c=document.querySelector('#setStatsFollow');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await click('[data-act="settings-close"]');
    await click('[data-act="all-chapters"]');

    await click('[data-act="settings-open"]');
    await evaluate(
      "(function(){var c=document.querySelector('#setTimer');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await click('[data-act="settings-close"]');
    await click('[data-act="mode"][data-mode="all"]');
    check("答题计时显示", (await evaluate("!!document.querySelector('#practiceTimer')")) === true);
    await click('[data-act="back-home"]');
    check("退出练习有确认", (await evaluate('!!document.querySelector("#dlgExit[open]")')) === true);
    await click('[data-act="exit-save"]');
    await click('[data-act="settings-open"]');
    await evaluate(
      "(function(){var c=document.querySelector('#setTimer');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await click('[data-act="settings-close"]');

    await click('[data-act="mode"][data-mode="all"]');
    check("答题卡筛选工具", (await evaluate("document.querySelectorAll('.qmap-filter').length")) >= 3);
    await evaluate("history.back(); true");
    await sleep(300);
    check("浏览器返回弹出退出确认", (await evaluate('!!document.querySelector("#dlgExit[open]")')) === true);
    await click('[data-act="exit-cancel"]');
    check("取消退出仍在练习", (await evaluate("!!document.querySelector('.practice')")) === true);
    await click('[data-act="back-home"]');
    await click('[data-act="exit-save"]');
    await click('[data-act="mode"][data-mode="all"]');
    await evaluate(
      "(function(){var i=document.querySelector('#qmapJump');i.value='3';document.querySelector('[data-act=\"qmap-jump\"]').click();})()"
    );
    await sleep(180);
    check(
      "答题卡跳题",
      (await evaluate("document.querySelector('.practice-title span').textContent")).indexOf("3 / 27") >= 0
    );
    await click('[data-act="back-home"]');
    await click('[data-act="exit-save"]');

    await click('[data-act="mode"][data-mode="all"]');
    const editStem = await evaluate("document.querySelector('.q-stem').textContent");
    await click('[data-act="edit-question"]');
    check("题目编辑器打开", (await evaluate('document.querySelector("#dlgEditor").open')) === true);
    await screenshot("editor");
    await evaluate(
      "(function(){var a=document.querySelector('#editStem');a.value+='（编辑测试）';document.querySelector('[data-act=\"editor-save\"]').click();})()"
    );
    await sleep(250);
    check(
      "题目编辑保存",
      (await evaluate("document.querySelector('.q-stem').textContent")).indexOf("（编辑测试）") >= 0
    );
    check("编辑后题干变化", (await evaluate("document.querySelector('.q-stem').textContent")) !== editStem);
    await click('[data-act="back-home"]');
    await click('[data-act="exit-save"]');

    await click('[data-act="banks-open"]');
    check("题库列表打开", (await evaluate('document.querySelector("#dlgBanks").open')) === true);
    check("题库列表有内容", (await evaluate("document.querySelectorAll('.bank-item').length")) >= 2);
    await screenshot("bank-list");
    await evaluate(
      "(function(){var i=document.querySelector('#bankSearch');i.value='生活常识';i.dispatchEvent(new Event('input',{bubbles:true}));})()"
    );
    await sleep(120);
    const filteredBanks = await evaluate(
      "Array.prototype.map.call(document.querySelectorAll('.bank-item'), function(el){return el.textContent.trim();})"
    );
    check("题库搜索生效", filteredBanks.length === 1, JSON.stringify(filteredBanks));
    await click('[data-act="banks-close"]');

    await click('[data-act="report-open"]');
    check("学习报告打开", (await evaluate('document.querySelector("#dlgReport").open')) === true);
    check("学习报告有题型统计", (await evaluate("document.querySelectorAll('.report-table').length")) >= 2);
    await screenshot("report");
    await click('[data-act="report-export"]');
    await sleep(150);
    check(
      "学习报告可导出",
      (await evaluate("document.getElementById('toasts').textContent")).indexOf("学习报告已导出") >= 0
    );
    await click('[data-act="report-close"]');

    console.log("\nUX 2.0：部分导入 / 撤销删除");
    const partialBank = JSON.stringify({
      format: "qbf",
      version: "1.0",
      id: "bank.ui.partial",
      meta: { title: "部分导入测试", subject: "UI 测试", language: "zh-CN" },
      questions: [
        { id: "q001", type: "judge", stem: "有效题目", answer: true },
        { id: "q002", type: "judge", stem: "无效题目", answer: "对" }
      ]
    });
    await click('[data-act="import-open"]');
    await evaluate(
      "(function(){var a=document.querySelector('#pasteArea');a.value=" +
        JSON.stringify(partialBank) +
        ";a.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-act=\"import-paste\"]').click();})()"
    );
    await sleep(350);
    check("部分导入预览打开", (await evaluate('!!document.querySelector("#dlgPreview[open]")')) === true);
    check(
      "提示只导入有效题",
      (await evaluate("document.querySelector('#dlgPreview [data-act=\"preview-confirm\"]').textContent")).indexOf("有效题") >= 0
    );
    await screenshot("partial-import");
    await click('[data-act="preview-confirm"]');
    await sleep(300);
    check("部分导入成功", (await evaluate("document.querySelector('.hero h1').textContent")) === "部分导入测试");
    await click('[data-act="delete-bank"]');
    await sleep(150);
    check("删除后出现撤销", (await evaluate("!!document.querySelector('.toast-action button')")) === true);
    await click(".toast-action button");
    await sleep(200);
    check("撤销删除恢复题库", (await evaluate("document.querySelector('.hero h1').textContent")) === "部分导入测试");

    await click('[data-act="import-open"]');
    await evaluate(
      "(function(){var a=document.querySelector('#pasteArea');a.value=" +
        JSON.stringify(partialBank) +
        ";a.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-act=\"import-paste\"]').click();})()"
    );
    await sleep(350);
    await click('[data-act="preview-confirm"]');
    await sleep(250);
    check(
      "同名题库显示差异预览",
      (await evaluate("document.querySelector('#dlgPreviewTitle').textContent")).indexOf("同名题库") >= 0
    );
    await click('[data-act="preview-confirm"]');
    await sleep(250);
    check("同名题库确认更新", (await evaluate("document.querySelector('.hero h1').textContent")) === "部分导入测试");
    await click('[data-act="export-scope"]');
    await sleep(150);
    check(
      "导出当前范围有反馈",
      (await evaluate("document.getElementById('toasts').textContent")).indexOf("已导出当前范围") >= 0
    );
    await click('[data-act="export-wrong"]');
    await sleep(150);
    check(
      "空错题导出有提示",
      (await evaluate("document.getElementById('toasts').textContent")).indexOf("错题本是空的") >= 0
    );

    console.log("\n笔记 / 浏览题库 / 标签组");
    check("首页工具入口齐全", (await evaluate("document.querySelectorAll('.tool-card').length")) === 4);
    await click('[data-act="browse-open"]');
    check("浏览题库打开", (await evaluate('document.querySelector("#dlgBrowse").open')) === true);
    check("浏览题库显示答案", (await evaluate("document.querySelector('.browse-answer').textContent")).indexOf("正确") >= 0);
    await screenshot("browse");
    await click('[data-act="browse-note"]');
    check("题目笔记弹窗打开", (await evaluate('document.querySelector("#dlgNote").open')) === true);
    await evaluate(
      "(function(){var t=document.querySelector('#noteText');t.value='这是测试笔记';document.querySelector('[data-act=\"note-save\"]').click();})()"
    );
    await sleep(250);
    check(
      "浏览页显示笔记",
      (await evaluate("document.querySelector('.browse-note').textContent")).indexOf("这是测试笔记") >= 0
    );
    await click('[data-act="browse-group"]');
    await evaluate(
      "(function(){var i=document.querySelector('#newGroupNameAdd');i.value='复习';document.querySelector('[data-act=\"group-create-add\"]').click();})()"
    );
    await sleep(200);
    check(
      "新建标签组并加入",
      (await evaluate("document.querySelector('.group-pick-item.active').textContent")).indexOf("复习") >= 0
    );
    await screenshot("group-pick");
    await click('[data-act="group-pick-close"]');
    check(
      "浏览页显示标签组",
      (await evaluate("document.querySelector('.browse-groups').textContent")).indexOf("复习") >= 0
    );
    await click('[data-act="browse-close"]');
    check(
      "首页笔记计数",
      (await evaluate("document.querySelectorAll('.tool-card b')[1].textContent")) === "1"
    );
    check(
      "首页标签组计数",
      (await evaluate("document.querySelectorAll('.tool-card b')[2].textContent")) === "1",
      await evaluate("Array.prototype.map.call(document.querySelectorAll('.tool-card'), function(el){return el.textContent.trim();})")
    );

    await click('[data-act="notes-open"]');
    check("笔记列表打开", (await evaluate("document.querySelectorAll('.note-item').length")) === 1);
    await screenshot("notes");
    await click('[data-act="note-open-question"]');
    check("从笔记打开题目", (await evaluate('document.querySelector("#dlgBrowse").open')) === true);
    await click('[data-act="browse-close"]');

    await click('[data-act="groups-open"]');
    check("标签组列表打开", (await evaluate("document.querySelectorAll('.group-item').length")) === 1);
    await click('[data-act="group-view"]');
    check(
      "标签组浏览过滤",
      (await evaluate("document.querySelector('#dlgBrowseTitle').textContent")).indexOf("复习") >= 0
    );
    await click('[data-act="browse-close"]');

    await click('[data-act="mode"][data-mode="all"]');
    check(
      "做题页显示标签组",
      (await evaluate("document.querySelector('.q-tags').textContent")).indexOf("复习") >= 0
    );
    check(
      "做题页可加入标签组",
      (await evaluate("!!document.querySelector('[data-act=\"group-pick\"]')")) === true
    );
    await click(".option");
    check("答题后显示笔记入口", (await evaluate("!!document.querySelector('.note-preview')")) === true);
    check(
      "答题页内联笔记直接可编辑",
      (await evaluate("document.querySelector('[data-note-input]') && document.querySelector('[data-note-input]').tagName")) === "TEXTAREA"
    );
    await screenshot("practice-note");
    await click('[data-act="note-open"]');
    check(
      "答题页笔记内容",
      (await evaluate("document.querySelector('#noteText').value")) === "这是测试笔记"
    );
    await click('[data-act="note-close"]');
    await evaluate(
      "(function(){var t=document.querySelector('[data-note-input]');t.value='直接记录的笔记内容';t.dispatchEvent(new Event('input',{bubbles:true}));})()"
    );
    await sleep(260);
    check(
      "内联笔记自动保存",
      (await evaluate("localStorage.getItem('qrh.state.v1') || ''")).indexOf("直接记录的笔记内容") >= 0
    );
    await backHome();

    console.log("\nAPI / URL 自动导入");
    await click('[data-act="import-open"]');
    await evaluate(
      "(function(){var d=document.querySelector('.api-box');if(d)d.open=true;})()"
    );
    await screenshot("api-box");
    await evaluate(
      "(function(){var i=document.querySelector('#apiUrl');i.value=" +
        JSON.stringify("http://127.0.0.1:" + apiPort + "/bank") +
        ";document.querySelector('[data-act=\"import-url\"]').click();})()"
    );
    await waitFor(async function () {
      var state = await evaluate("localStorage.getItem('qrh.state.v1') || ''");
      return state.indexOf("bank.api.demo") >= 0;
    }, "API 自动导入");
    check(
      "API URL 自动导入",
      (await evaluate("document.querySelector('.hero h1').textContent")).indexOf("API 导入测试") >= 0
    );
    check("API 导入后关闭弹窗", (await evaluate('document.querySelector("#dlgImport").open')) === false);
    await screenshot("api-import");

    console.log("\nAI API 生成");
    await click('[data-act="import-open"]');
    await click('[data-act="ai-open"]');
    check("AI 生成弹窗打开", (await evaluate('document.querySelector("#dlgAi").open')) === true);
    check(
      "默认按文件逐个读取模式",
      (await evaluate("document.querySelector('#aiMode').value")) === "files"
    );
    check(
      "默认 AI 章节分配",
      (await evaluate("document.querySelector('#aiChapterMode').value")) === "ai"
    );
    await evaluate(
      "(function(){var p=document.querySelector('#aiPreset');p.value='custom';" +
        "var b=document.querySelector('#aiBaseUrl');b.value=" +
        JSON.stringify("http://127.0.0.1:" + apiPort + "/v1") +
        ";var m=document.querySelector('#aiModel');m.value='mock-model';" +
        "var k=document.querySelector('#aiKey');k.value='test-key';" +
        "var s=document.querySelector('#aiSource');s.value='资料共 61 题';s.dispatchEvent(new Event('input',{bubbles:true}));})()"
    );
    check(
      "题量选择已移除",
      (await evaluate(
        "!document.querySelector('#aiCount') && !document.querySelector('#aiAutoCount') && !document.querySelector('.ai-count')"
      )) === true
    );
    check(
      "AI 任意文件输入",
      (await evaluate(
        "!document.querySelector('#aiFileInput').hasAttribute('accept') && document.querySelector('#aiFolderInput').hasAttribute('webkitdirectory')"
      )) === true
    );
    const pixelBase64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=";
    await evaluate(
      "(function(){var dt=new DataTransfer();" +
        "dt.items.add(new File(['任意格式资料：1+1=2'], 'notes.any', {type:'application/octet-stream'}));" +
        "dt.items.add(new File([Uint8Array.from(atob(" +
        JSON.stringify(pixelBase64) +
        "),c=>c.charCodeAt(0))], 'figure.png', {type:'image/png'}));" +
        "var input=document.querySelector('#aiFileInput');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(700);
    check(
      "任意格式文件被解析",
      (await evaluate("document.querySelector('#aiFileList').textContent")).indexOf("notes.any") >= 0
    );
    check(
      "图片进入视觉输入",
      (await evaluate("document.querySelector('#aiFileList').textContent")).indexOf("视觉输入") >= 0
    );
    await evaluate(
      "(function(){window.QRHAndroidFolder.file({name:'deep.txt',path:'my-folder/deep.txt',mime:'text/plain',data:btoa('folder text')});window.QRHAndroidFolder.done({cancelled:false,count:1,truncated:false,error:''});})()"
    );
    await sleep(500);
    check(
      "文件夹文件可进入资料列表",
      (await evaluate("document.querySelector('#aiFileList').textContent")).indexOf("my-folder/deep.txt") >= 0
    );
    await evaluate(
      "(function(){var dt=new DataTransfer();var g='UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';dt.items.add(new File([Uint8Array.from(atob(g),c=>c.charCodeAt(0))],'voice.wav',{type:'audio/wav'}));var input=document.querySelector('#aiFileInput');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(400);
    check(
      "音频进入音频资料列表",
      (await evaluate("document.querySelector('#aiFileList').textContent")).indexOf("voice.wav") >= 0 &&
        (await evaluate("document.querySelector('#aiFileList').textContent")).indexOf("音频") >= 0
    );
    await evaluate(
      "(function(){var dt=new DataTransfer();var a='N3q8ryccAAT+PX1bFwAAAAAAAABaAAAAAAAAAHOnwzoBABJoZWxsbyA3eiBleHRyYWN0aW9uAAEEBgABCRcABwsBAAEhIQEADBMACAoBQqjl8wAABQEZDAAAAAAAAAAAAAAAABEVAGgAZQBsAGwAbwAuAHQAeAB0AAAAFAoBADDc9PHEi90BFQYBACCAtoEAAA==';dt.items.add(new File([Uint8Array.from(atob(a),c=>c.charCodeAt(0))],'sample.7z',{type:'application/x-7z-compressed'}));var input=document.querySelector('#aiFileInput');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await waitFor(async function () {
      return (await evaluate("document.querySelector('#aiFileList').textContent")).indexOf("sample.7z/hello.txt") >= 0;
    }, "7z 解压", 15000);
    check(
      "7z 压缩包内容进入资料",
      (await evaluate("document.querySelector('#aiFileList').textContent")).indexOf("sample.7z/hello.txt") >= 0
    );
    await evaluate(
      "(function(){var dt=new DataTransfer();dt.items.add(new File([Uint8Array.from(atob(" +
        JSON.stringify(VIDEO_B64) +
        "),c=>c.charCodeAt(0))],'demo.mp4',{type:'video/mp4'}));var input=document.querySelector('#aiFileInput');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await waitFor(async function () {
      var list = await evaluate("document.querySelector('#aiFileList').textContent");
      return list.indexOf("demo.mp4") >= 0 && list.indexOf("视频") >= 0;
    }, "视频帧提取", 15000);
    check(
      "视频进入视频资料列表",
      (await evaluate("document.querySelector('#aiFileList').textContent")).indexOf("demo.mp4") >= 0
    );
    await screenshot("ai-dialog");
    await click('[data-act="ai-generate"]');
    await waitFor(async function () {
      var state = await evaluate("localStorage.getItem('qrh.state.v1') || ''");
      return state.indexOf("bank.ai.generated") >= 0;
    }, "AI 生成导入", 10000);
    check(
      "AI API 生成并自动导入",
      (await evaluate("document.querySelector('.hero h1').textContent")).indexOf("AI 生成测试") >= 0
    );
    check("多文件按文件逐个生成", aiRequests === 8, "requests=" + aiRequests);
    check("图片作为视觉输入发送", aiSawImage === true);
    check(
      "按文件结果全部合并",
      (await evaluate(
        "(function(){var s=JSON.parse(localStorage.getItem('qrh.state.v1'));var b=s.banks[s.activeId];return b.questions.length;})()"
      )) === 7
    );
    check(
      "AI 章节分类结果回写",
      (await evaluate(
        "(function(){var s=JSON.parse(localStorage.getItem('qrh.state.v1'));var b=s.banks[s.activeId];return b.questions.every(function(q){return q.chapter==='AI 整理章节';});})()"
      )) === true
    );
    check("AI 生成后关闭弹窗", (await evaluate('document.querySelector("#dlgAi").open')) === false);
    check(
      "AI Key 不写入状态",
      (await evaluate(
        "(function(){var s=localStorage.getItem('qrh.state.v1')||'';return s.indexOf('test-key')<0 && !localStorage.getItem('qrh.ai.key.v1');})()"
      )) === true,
      await evaluate(
        "JSON.stringify({key:localStorage.getItem('qrh.ai.key.v1'),remember:document.querySelector('#aiRemember')?document.querySelector('#aiRemember').checked:null,state:(localStorage.getItem('qrh.state.v1')||'').slice(-300)})"
      )
    );
    await screenshot("ai-generated");
    await click('[data-act="import-open"]');
    await click('[data-act="ai-open"]');
    await evaluate(
      "(function(){var p=document.querySelector('#aiPreset');p.value='custom';" +
        "var b=document.querySelector('#aiBaseUrl');b.value=" +
        JSON.stringify("http://127.0.0.1:" + apiPort + "/v1") +
        ";var m=document.querySelector('#aiModel');m.value='mock-model';" +
        "var k=document.querySelector('#aiKey');k.value='test-key';" +
        "var s=document.querySelector('#aiSource');s.value='第一章 基础\\n一、简答题\\n1. 第一题\\n第一章\\n第二章 进阶\\n2. 第二题\\n3. 第三题';s.dispatchEvent(new Event('input',{bubbles:true}));})()"
    );
    await click('[data-act="ai-generate"]');
    await waitFor(async function () {
      var state = await evaluate("localStorage.getItem('qrh.state.v1') || ''");
      return state.indexOf('第一章 基础') >= 0 && state.indexOf('第二章 进阶') >= 0;
    }, "章节按原文生成", 10000);
    check(
      "章节按原文回写",
      (await evaluate(
        "(function(){var s=JSON.parse(localStorage.getItem('qrh.state.v1'));var b=s.banks[s.activeId];return b.questions.length===3 && b.questions[0].chapter==='第一章 基础' && b.questions[2].chapter==='第二章 进阶';})()"
      )) === true
    );
    await screenshot("chapters-generated");
    await click('[data-act="import-open"]');
    await click('[data-act="ai-open"]');
    check("默认启用云端解析", (await evaluate("document.querySelector('#aiCloudFiles').checked")) === true);
    await evaluate(
      "(function(){var qs=[];for(var i=1;i<=450;i++){qs.push({id:'q'+i,type:'judge',stem:'超大 JSON 云端测试第 '+i+' 题 '+'题'.repeat(500),answer:true});}var data=JSON.stringify({format:'qbf',version:'1.0',id:'bank.big.json',meta:{title:'Big JSON'},questions:qs});var dt=new DataTransfer();dt.items.add(new File([data],'big.json',{type:'application/json'}));var input=document.querySelector('#aiFileInput');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));return data.length;})()"
    );
    await waitFor(async function () {
      var list = await evaluate("document.querySelector('#aiFileList').textContent");
      var status = await evaluate("document.querySelector('#aiStatus').textContent");
      return list.indexOf('big.json') >= 0 && status.indexOf('已解析') >= 0;
    }, "超大 JSON 云端文件添加", 30000);
    check(
      "超大 JSON 不再卡在读取中",
      (await evaluate("document.querySelector('#aiStatus').textContent")).indexOf("正在读取") < 0 &&
        (await evaluate("document.querySelector('#aiFileList').textContent")).indexOf("big.json") >= 0
    );
    await click('[data-act="ai-close"]');
    await click('[data-act="close-import"]');

    const docxBase64 =
      "UEsDBBQAAAAIAMphjl2d41zIzAAAAAoBAAARAAAAd29yZC9kb2N1bWVudC54bWyzsa/IzVEoSy0qzszPs1Uy1DNQUkjNS85PycxLt1UKDXHTtVBSKC5JzEtJzMnPS7VVqkwtVrK3sym3SslPLs1NzStRABqQV2xVbquUUVJSYKWvX5yckZqbWKyXX5CaB5RLyy/KTSwBcovS9cvzi1IKivKTU4uLgebn5ugbGRiY6ecmZuYpgYxMyk+pBNEFIKIIRJTYhQO1KDyb1v5s4eJnW7tfrJ9qow8SBpFFYLIAXcfzNWue7Op5tm6rgkpFnJEKFvX6MKv0Ed6wAwBQSwECFAAUAAAACADKYY5dneNcyMwAAAAKAQAAEQAAAAAAAAAAAAAAgAEAAAAAd29yZC9kb2N1bWVudC54bWxQSwUGAAAAAAEAAQA/AAAA+wAAAAAA";
    const docxText = await evaluate(
      "(async function(){var b=Uint8Array.from(atob(" +
        JSON.stringify(docxBase64) +
        "),c=>c.charCodeAt(0));var f=new File([b],'test.docx',{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});return await window.QRH.extractText(f);})()"
    );
    check("Word DOCX 文本提取", docxText.indexOf("Word 文档测试") >= 0, docxText);

    await click('[data-act="mode"][data-mode="all"]');
    check("LaTeX 公式渲染", (await evaluate("!!document.querySelector('.q-stem math')")) === true);
    await backHome();

    console.log("\n多空填空 / 富文本");
    const multiBank = {
      format: "qbf",
      version: "1.0",
      id: "bank.multi.blank",
      meta: { title: "多空富文本测试", subject: "测试", language: "zh-CN" },
      questions: [
        {
          id: "q001",
          type: "fill",
          stem: "**计算**：$x=1$ 时，$x+1=$ {{1}}，$x+3=$ {{2}}。",
          blanks: [{ answers: ["2"], label: "第一空" }, { answers: ["4", "四"] }],
          explanation: "**基础**运算。"
        }
      ]
    };
    await evaluate(
      "(function(){window.QRH.importBank(" +
        JSON.stringify(multiBank) +
        ",{force:true});return true;})()"
    );
    await click('[data-act="mode"][data-mode="all"]');
    check("多空填空渲染两个输入", (await evaluate("document.querySelectorAll('.fill-blank input').length")) === 2);
    check(
      "题干 Markdown 加粗",
      (await evaluate("!!document.querySelector('.q-stem strong')")) === true
    );
    await evaluate(
      "(function(){var inputs=document.querySelectorAll('.fill-blank input');" +
        "inputs[0].value='2';inputs[0].dispatchEvent(new Event('input',{bubbles:true}));" +
        "inputs[1].value='四';inputs[1].dispatchEvent(new Event('input',{bubbles:true}));" +
        "document.querySelector('[data-act=\"submit\"]').click();})()"
    );
    await sleep(200);
    check(
      "多空全部答对",
      (await evaluate("document.querySelectorAll('.fb-blank.ok').length")) === 2 &&
        (await evaluate("document.querySelector('.fb-title').textContent")).indexOf("回答正确") >= 0
    );
    await backHome();

    console.log("\n插图题型");
    const pixelPng =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=";
    const imageBank = {
      format: "qbf",
      version: "1.1",
      id: "bank.image.test",
      meta: { title: "插图题库测试", language: "zh-CN" },
      questions: [
        {
          id: "q001",
          type: "single",
          stem: "**看图**：![拓扑](" + pixelPng + ") 选择 A。",
          options: ["A", "B"],
          answer: "A",
          images: [{ url: pixelPng, alt: "拓扑图", caption: "图 1" }]
        }
      ]
    };
    await evaluate(
      "(function(){window.QRH.importBank(" + JSON.stringify(imageBank) + ",{force:true});return true;})()"
    );
    await click('[data-act="mode"][data-mode="all"]');
    check("题目级插图渲染", (await evaluate("document.querySelectorAll('.q-gallery .q-image').length")) === 1);
    check("文本内 Markdown 图片渲染", (await evaluate("document.querySelectorAll('.q-stem .rich-img').length")) === 1);
    check(
      "插图图注显示",
      (await evaluate("document.querySelector('.q-figure figcaption').textContent")) === "图 1"
    );
    await screenshot("image-question");
    await click('.option');
    await sleep(160);
    await backHome();

    console.log("\n音视频自由组合");
    const mediaBank = {
      format: "qbf",
      version: "2.1",
      id: "bank.media.test",
      meta: { title: "音视频题库测试", language: "zh-CN" },
      questions: [
        {
          id: "q001",
          type: "single",
          stem: "先听 {{media:audio|https://example.com/listen.mp3|听力材料}}，再看 {{media:video|https://example.com/watch.mp4|视频讲解}}，选择 A。",
          options: ["A", "B"],
          answer: "A",
          explanation: "本题演示文字、音频和视频自由组合。"
        }
      ]
    };
    await evaluate(
      "(function(){window.QRH.importBank(" + JSON.stringify(mediaBank) + ",{force:true});return true;})()"
    );
    await click('[data-act="mode"][data-mode="all"]');
    check("音频播放器渲染", (await evaluate("!!document.querySelector('.q-stem audio[controls]')")) === true);
    check("视频播放器渲染", (await evaluate("!!document.querySelector('.q-stem video[controls]')")) === true);
    check(
      "媒体标题显示",
      (await evaluate("document.querySelector('.q-stem').textContent")).indexOf("听力材料") >= 0
    );
    await screenshot("media-question");
    await click('.option');
    await sleep(160);
    await backHome();

    console.log("\n高级智能 Beta");
    await click('[data-act="settings-open"]');
    check("设置页有高级智能", (await evaluate("document.querySelector('#settingsAdvanced').hidden")) === false);
    check("设置页高级智能默认关闭", (await evaluate("document.querySelector('#setAdvMaster').checked")) === false);
    await screenshot("settings-beta");
    await click('[data-act="settings-advanced"]');
    check("高级智能默认关闭", (await evaluate("document.querySelector('#advMaster').checked")) === false);
    check("关闭时不显示小开关", (await evaluate("document.querySelector('#advOnPanel').hidden")) === true);
    await screenshot("advanced-off");
    await click('[data-act="advanced-ai-enable"]');
    check("开启前弹出授权页", (await evaluate("document.querySelector('#dlgAiConsent').open")) === true);
    await click('[data-act="advanced-ai-consent-cancel"]');
    check("取消授权仍关闭", (await evaluate("document.querySelector('#advMaster').checked")) === false);
    await click('[data-act="advanced-ai-enable"]');
    await evaluate(
      "(function(){var c=document.querySelector('#aiConsentAgree');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await click('[data-act="advanced-ai-consent"]');
    check("授权后开启", (await evaluate("document.querySelector('#advMaster').checked")) === true);
    check("开启后显示小开关", (await evaluate("document.querySelector('#advOnPanel').hidden")) === false);
    check(
      "解除全部调用上限默认关闭",
      (await evaluate("document.querySelector('#advUnlimited').checked")) === false
    );
    await evaluate(
      "(function(){var c=document.querySelector('#advUnlimited');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(220);
    check(
      "解除上限后禁用次数输入",
      (await evaluate("document.querySelector('#advMaxQuestions').disabled && document.querySelector('#advMaxRuns').disabled")) === true
    );
    check(
      "解除上限开关已保存",
      (await evaluate("localStorage.getItem('qrh.state.v1') || ''")).indexOf('"unlimited":true') >= 0
    );
    await evaluate(
      "(function(){var c=document.querySelector('#advUnlimited');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(220);
    await evaluate(
      "(function(){var k=document.querySelector('#advAiKey');if(k)k.value='test-key';})()"
    );
    await screenshot("advanced-on");
    await click('[data-act="advanced-ai-run"]');
    await waitFor(async function () {
      var text = await evaluate("document.querySelector('#advResult').textContent");
      return text.indexOf("基础计算") >= 0;
    }, "AI 分析结果", 10000);
    check(
      "AI 生成学习计划",
      (await evaluate("document.querySelector('#advResult').textContent")).indexOf("AI 练习计划") >= 0
    );
    await screenshot("advanced-result");
    const requestsBeforeLimit = aiRequests;
    await evaluate(
      "(function(){var m=document.querySelector('#advMaxRuns');m.value='1';m.dispatchEvent(new Event('change',{bubbles:true}));var u=document.querySelector('#advUnlimited');u.checked=false;u.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(220);
    await click('[data-act="advanced-ai-run"]');
    await sleep(350);
    check("每日调用上限默认生效", aiRequests === requestsBeforeLimit);
    await evaluate(
      "(function(){var u=document.querySelector('#advUnlimited');u.checked=true;u.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(220);
    await click('[data-act="advanced-ai-run"]');
    await waitFor(async function () {
      return aiRequests > requestsBeforeLimit;
    }, "解除上限后继续调用", 10000);
    check("解除全部上限后不阻塞调用", aiRequests > requestsBeforeLimit);
    await evaluate(
      "(function(){var u=document.querySelector('#advUnlimited');u.checked=false;u.dispatchEvent(new Event('change',{bubbles:true}));var m=document.querySelector('#advMaxRuns');m.value='3';m.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await sleep(220);
    await click('[data-act="advanced-ai-start"]');
    await sleep(220);
    check(
      "手动开始 AI 计划",
      (await evaluate("document.querySelector('.practice-title b').textContent")).indexOf("AI 计划") >= 0
    );
    await screenshot("advanced-plan");
    await click(".option");
    await sleep(180);
    check("作答后显示问问 AI", (await evaluate("!!document.querySelector('.ask-ai-btn')")) === true);
    await click('[data-act="ask-ai"]');
    await waitFor(async function () {
      var text = await evaluate(
        "document.querySelector('#dlgAskAi').open ? document.querySelector('#askAiMessages').textContent : ''"
      );
      return text.indexOf("关键是") >= 0;
    }, "AI 解答题目", 10000);
    check("问问 AI 回答显示", (await evaluate("document.querySelector('#askAiMessages').textContent")).indexOf("关键是") >= 0);
    const answerScroll = JSON.parse(
      await evaluate(
        "(function(){var b=document.querySelector('#askAiMessages');return JSON.stringify({top:b.scrollTop,max:b.scrollHeight-b.clientHeight,height:b.scrollHeight,client:b.clientHeight});})()"
      )
    );
    check("AI 回答从开头显示而非跳到底部", answerScroll.max > 40 && answerScroll.top < answerScroll.max - 20, JSON.stringify(answerScroll));
    await evaluate(
      "(function(){var dt=new DataTransfer();dt.items.add(new File(['附件里的补充说明'],'attach.txt',{type:'text/plain'}));var input=document.querySelector('#askAiFileInput');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await waitFor(async function () {
      return (await evaluate("document.querySelector('#askAiAttachments').textContent")).indexOf("attach.txt") >= 0;
    }, "问问 AI 附件", 8000);
    check(
      "问问 AI 支持添加附件",
      (await evaluate("document.querySelector('#askAiAttachments').textContent")).indexOf("attach.txt") >= 0
    );
    await screenshot("ask-ai");
    await click('[data-act="ask-ai-close"]');
    await backHome();
    await click('[data-act="settings-open"]');
    await click('[data-act="settings-advanced"]');
    await evaluate(
      "(function(){var m=document.querySelector('#advMaster');m.checked=false;m.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    check("关闭后隐藏小开关", (await evaluate("document.querySelector('#advOnPanel').hidden")) === true);
    await click('[data-act="advanced-ai-close"]');

    console.log("\n中英文切换");
    await click('[data-act="settings-open"]');
    await click('[data-act="set-lang"][data-lang="en"]');
    await click('[data-act="settings-close"]');
    check("切换到英文", (await evaluate("document.documentElement.lang")) === "en");
    check(
      "英文首页文案",
      (await evaluate("document.body.textContent")).indexOf("Learning overview") >= 0
    );
    await screenshot("home-en");
    await click('[data-act="settings-open"]');
    await click('[data-act="settings-advanced"]');
    check(
      "英文高级智能",
      (await evaluate("document.querySelector('#dlgAdvancedAiTitle').textContent")).indexOf("Advanced Intelligence") >= 0
    );
    await screenshot("advanced-en");
    await click('[data-act="advanced-ai-close"]');
    await click('[data-act="import-open"]');
    check(
      "英文导入弹窗",
      (await evaluate("document.querySelector('#dlgImportTitle').textContent")).indexOf("Import bank") >= 0
    );
    await screenshot("import-en");
    await click('[data-act="ai-open"]');
    check(
      "英文 AI 弹窗",
      (await evaluate("document.querySelector('#dlgAiTitle').textContent")).indexOf("Generate a bank") >= 0
    );
    await screenshot("ai-en");
    await click('[data-act="ai-close"]');
    await click('[data-act="close-import"]');
    await click('[data-act="mode"][data-mode="all"]');
    check(
      "英文做题页",
      (await evaluate("document.querySelector('.side-head h3').textContent")).indexOf("Answer sheet") >= 0
    );
    await screenshot("practice-en");
    await backHome();
    await click('[data-act="help"][data-topic="home"]');
    check(
      "英文教程",
      (await evaluate("document.querySelector('#tutorialBody').textContent")).indexOf("First steps") >= 0
    );
    await click('[data-act="tutorial-close"]');
    await click('[data-act="settings-open"]');
    await click('[data-act="set-lang"][data-lang="zh"]');
    await click('[data-act="settings-close"]');
    check("切回中文", (await evaluate("document.documentElement.lang")) === "zh-CN");
    check(
      "中文首页文案",
      (await evaluate("document.body.textContent")).indexOf("学习概览") >= 0
    );

    if (process.env.QRH_REAL_SAMPLE === "1") {
      const sampleDir = process.env.QRH_SAMPLE_DIR;
      const apiKey = process.env.QRH_TEST_KEY;
      if (!sampleDir || !apiKey) throw new Error("缺少 QRH_SAMPLE_DIR 或 QRH_TEST_KEY");
      const sampleFiles = [];
      const walk = (dir, rel) => {
        fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
          if (entry.name.startsWith("~$")) return;
          const full = path.join(dir, entry.name);
          const relPath = (rel ? rel + "/" : "") + entry.name;
          if (entry.isDirectory()) walk(full, relPath);
          else if (/\.docx$/i.test(entry.name)) sampleFiles.push({ path: relPath, name: entry.name, data: fs.readFileSync(full).toString("base64") });
        });
      };
      walk(sampleDir, "");
      const proxyServer = http.createServer((req, res) => {
        if (req.method === "OPTIONS") {
          res.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" });
          res.end();
          return;
        }
        const chunks = [];
        req.on("data", (chunk) => { chunks.push(Buffer.from(chunk)); });
        req.on("end", async () => {
          const body = Buffer.concat(chunks);
          try {
            const upstream = await fetch("https://api.deepseek.com" + req.url, {
              method: req.method,
              headers: {
                Authorization: req.headers.authorization || "",
                "Content-Type": req.headers["content-type"] || "application/json"
              },
              body: req.method === "POST" ? body : undefined,
              signal: AbortSignal.timeout(600000)
            });
            const text = await upstream.text();
            res.writeHead(upstream.status, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
            res.end(text);
          } catch (error) {
            res.writeHead(502, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
            res.end(JSON.stringify({ error: { message: String(error && error.message ? error.message : error) } }));
          }
        });
      });
      await new Promise((resolve) => proxyServer.listen(0, "127.0.0.1", resolve));
      const proxyPort = proxyServer.address().port;
      try {
        await evaluate("localStorage.clear(); location.reload(); true");
        await sleep(1500);
        await waitFor(async () => (await evaluate("Boolean(document.querySelector('.hero h1'))")), "真实测试页面重载", 15000);
        await click('[data-act="import-open"]');
        await click('[data-act="ai-open"]');
        await evaluate(
          "(function(files){var dt=new DataTransfer();files.forEach(function(f){var raw=atob(f.data);var bytes=new Uint8Array(raw.length);for(var i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);var file=new File([bytes],f.name,{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});file.__qrhPath=f.path;dt.items.add(file);});var input=document.querySelector('#aiFileInput');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));return files.length;})(" +
            JSON.stringify(sampleFiles) +
            ")"
        );
        await waitFor(async function () {
          return (await evaluate("document.querySelectorAll('#aiFileList [data-act=\"ai-remove-file\"]').length")) === sampleFiles.length;
        }, "真实题库文件读取", 120000);
        await evaluate(
          "(function(){var p=document.querySelector('#aiPreset');p.value='deepseek';p.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#aiBaseUrl').value='http://127.0.0.1:" +
            proxyPort +
            "/v1';document.querySelector('#aiModel').value='deepseek-flash';document.querySelector('#aiKey').value=" +
            JSON.stringify(apiKey) +
            ";var s=document.querySelector('#aiSource');s.value='';s.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#aiAutoImport').checked=true;document.querySelector('#aiMode').value='files';document.querySelector('#aiChapterMode').value=" + JSON.stringify(process.env.QRH_REAL_STRICT === "1" ? "strict" : "ai") + ";document.querySelector('#aiCloudFiles').checked=true;})()"
        );
        await click('[data-act="ai-generate"]');
        const deadline = Date.now() + 20 * 60 * 1000;
        let lastStatus = "";
        while (Date.now() < deadline) {
          const state = JSON.parse(
            await evaluate("JSON.stringify({status:(document.querySelector('#aiStatus')||{}).textContent||'',open:Boolean((document.querySelector('#dlgAi')||{}).open)})")
          );
          if (state.status !== lastStatus) {
            lastStatus = state.status;
            console.log("  real  " + state.status);
          }
          if (!state.open && state.status.indexOf("生成成功") === 0) break;
          if (!state.open && /失败|错误|阻止/.test(state.status)) break;
          await sleep(3000);
        }
        await waitFor(async function () {
          var info = JSON.parse(
            await evaluate(
              "(function(){var s=JSON.parse(localStorage.getItem('qrh.state.v1'));var b=s.banks[s.activeId];return JSON.stringify({title:b.meta.title,count:b.questions.length});})()"
            )
          );
          return info.count > 300;
        }, "真实样例题库导入完成", 60000);
        const realResult = JSON.parse(
          await evaluate(
            "(function(){var s=JSON.parse(localStorage.getItem('qrh.state.v1'));var b=s.banks[s.activeId];var chapters=[];var types={};var byChapter={};var shortByChapter={};b.questions.forEach(function(q){if(chapters.indexOf(q.chapter)<0)chapters.push(q.chapter);types[q.type]=(types[q.type]||0)+1;byChapter[q.chapter]=(byChapter[q.chapter]||0)+1;if(q.type==='short')shortByChapter[q.chapter]=(shortByChapter[q.chapter]||0)+1;});return JSON.stringify({title:b.meta.title,count:b.questions.length,chapters:chapters,types:types,byChapter:byChapter,shortByChapter:shortByChapter});})()"
          )
        );
        console.log("  real  " + JSON.stringify(realResult));
        check("真实样例题量", realResult.count >= 400, JSON.stringify(realResult));
        check(
          "真实样例章节合理",
          realResult.chapters.length <= 12 &&
            realResult.chapters.some((chapter) => /^第一章/.test(chapter)) &&
            !realResult.chapters.some((chapter) => /^(一|二)、/.test(chapter)),
          JSON.stringify(realResult.chapters)
        );
        check(
          "真实样例存在客观题型",
          (realResult.types.single || 0) + (realResult.types.multiple || 0) + (realResult.types.judge || 0) > 0,
          JSON.stringify(realResult.types)
        );
        await screenshot("real-sample");
      } finally {
        await new Promise((resolve) => proxyServer.close(resolve));
      }
    }

    await click('[data-act="import-open"]');
    await click('[data-act="ai-open"]');
    await evaluate(
      "(function(){var qs=[];for(var i=1;i<=1600;i++){var c=(i%3===0)?'判断题':((i%3===1)?'单选题':'多选题');var o=c==='判断题'?[{k:'true',v:'对'},{k:'false',v:'错'}]:[{k:'A',v:'甲'},{k:'B',v:'乙'},{k:'C',v:'丙'},{k:'D',v:'丁'}];var a=c==='判断题'?(i%2?'true':'false'):(c==='多选题'?'AB':'B');qs.push({qid:'cq'+i,t:i+'. ('+c+') 结构化题库测试第 '+i+' 题 '+'题'.repeat(80),o:o,a:a,chapter:i%3+1});}var data=JSON.stringify({course:'结构化测试',count:1600,q:qs});var dt=new DataTransfer();dt.items.add(new File([data],'compact1600.json',{type:'application/json'}));var input=document.querySelector('#aiFileInput');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));return true;})()"
    );
    await waitFor(async function () {
      var list = await evaluate("document.querySelector('#aiFileList').textContent");
      return list.indexOf('compact1600.json') >= 0;
    }, "紧凑 JSON 文件添加", 30000);
    const directBefore = aiRequests;
    await click('[data-act="ai-generate"]');
    await waitFor(async function () {
      var info = await evaluate(
        "(function(){var s=JSON.parse(localStorage.getItem('qrh.state.v1'));var b=s.banks[s.activeId];return JSON.stringify({count:b.questions.length,title:b.meta.title});})()"
      );
      return JSON.parse(info).count === 1600;
    }, "结构化 JSON 全量导入", 30000);
    const directInfo = JSON.parse(
      await evaluate(
        "(function(){var s=JSON.parse(localStorage.getItem('qrh.state.v1'));var b=s.banks[s.activeId];var c={};b.questions.forEach(function(q){c[q.type]=(c[q.type]||0)+1;});return JSON.stringify({count:b.questions.length,title:b.meta.title,types:c});})()"
      )
    );
    check("结构化 JSON 1600 题全部导入", directInfo.count === 1600 && directInfo.title === "结构化测试", JSON.stringify(directInfo));
    check("结构化 JSON 保留原题型", (directInfo.types.judge || 0) > 0 && (directInfo.types.single || 0) > 0 && (directInfo.types.multiple || 0) > 0, JSON.stringify(directInfo.types));
    check("结构化 JSON 不请求 AI", aiRequests === directBefore, String(aiRequests - directBefore));

    await click('[data-act="settings-open"]');
    await evaluate(
      "(function(){var c=document.querySelector('#setAutoNextMultiple');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
    await click('[data-act="settings-close"]');
    await click('[data-act="mode"][data-mode="all"]');
    await waitFor(async function () {
      return (await evaluate("document.querySelector('.practice-title span').textContent")).indexOf("1 / 1600") >= 0;
    }, "多选自动跳转测试开始", 10000);
    await click('[data-act="jump"][data-idx="1"]');
    await click('.option[data-letter="A"]');
    await click('.option[data-letter="B"]');
    await click('[data-act="submit"]');
    await sleep(1200);
    check(
      "多选题答对后自动进入下一题",
      (await evaluate("document.querySelector('.practice-title span').textContent")).indexOf("3 / 1600") >= 0
    );
    await click('.option[data-letter="A"]');
    await sleep(1200);
    check(
      "判断题选择后自动提交并进入下一题",
      (await evaluate("document.querySelector('.practice-title span').textContent")).indexOf("4 / 1600") >= 0
    );

    check("页面无脚本异常 / console.error", consoleErrors.length === 0, consoleErrors.join("\n       "));

    ws.close();
  } catch (error) {
    failed += 1;
    console.error("\n测试中断：" + error.message);
    if (consoleErrors.length) console.error(consoleErrors.join("\n"));
  } finally {
    if (apiServer) {
      await new Promise(function (resolve) {
        apiServer.close(resolve);
      });
    }
    if (server) {
      server.kill();
      await sleep(200);
    }
    chrome.kill();
    await sleep(400);
    try {
      fs.rmSync(profile, { recursive: true, force: true });
    } catch (error) {
      /* 忽略清理失败 */
    }
  }

  console.log("\n" + (failed ? "FAILED" : "PASSED") + ": " + passed + " passed, " + failed + " failed\n");
  if (failed) process.exitCode = 1;
})();
