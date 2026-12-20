/*!
 * QRH · Quick Review Helper · 核心逻辑
 * 负责：题库解析（JSON / CSV）、判题、记忆曲线、统计。
 * 纯函数、零依赖：浏览器挂到 window.QuizCore，Node 中可 require 做单元测试。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.QuizCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DAY = 24 * 60 * 60 * 1000;
  var LETTERS = "ABCDEFGHIJ";
  var TYPE_LABEL = { single: "单选题", multiple: "多选题", judge: "判断题", fill: "填空题", short: "简答题" };

  var TYPE_ALIAS = {
    single: ["single", "单选", "单选题", "单项选择", "单项选择题", "radio", "1"],
    multiple: ["multiple", "multi", "多选", "多选题", "多项选择", "多项选择题", "checkbox", "2"],
    judge: ["judge", "tf", "truefalse", "true/false", "判断", "判断题", "对错", "对错题", "3"],
    fill: ["fill", "blank", "填空", "填空题", "4"],
    short: ["short", "qa", "essay", "简答", "简答题", "问答", "问答题", "主观题", "5"]
  };

  var JUDGE_TRUE = ["a", "对", "正确", "是", "真", "t", "true", "y", "yes", "√", "1"];
  var JUDGE_FALSE = ["b", "错", "错误", "否", "假", "f", "false", "n", "no", "×", "x", "0"];

  /* ------------------------------ 小工具 ------------------------------ */

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  /** 宽松布尔：true / 是 / 重点 / 1 / yes 都算 true */
  function toBool(value) {
    if (typeof value === "boolean") return value;
    if (value === 1) return true;
    if (value === 0) return false;
    var s = String(value === undefined || value === null ? "" : value).trim().toLowerCase();
    return ["true", "1", "是", "重点", "重点题", "yes", "y", "★", "√"].indexOf(s) >= 0;
  }

  /** 取第一个“有内容”的字段，便于兼容各种题库写法 */
  function pick(obj, keys) {
    for (var i = 0; i < keys.length; i++) {
      var v = obj[keys[i]];
      if (v !== undefined && v !== null && v !== "") return v;
    }
    return undefined;
  }

  function splitList(value) {
    if (Array.isArray(value)) return value.map(function (v) { return String(v).trim(); }).filter(Boolean);
    if (value === undefined || value === null) return [];
    return String(value).split(/[,，、;；|]+/).map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  /** 本地日期 YYYY-MM-DD */
  function dateKey(ts) {
    var d = new Date(ts === undefined ? Date.now() : ts);
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function endOfDay(ts) {
    var d = new Date(ts === undefined ? Date.now() : ts);
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  }

  function hashString(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h << 5) + h) ^ str.charCodeAt(i);
    return (h >>> 0).toString(36);
  }

  /** 判题用的宽松归一化：NFKC、忽略大小写/空白/标点（与 QBF 标准 §6 一致） */
  function normalizeText(value) {
    if (value === undefined || value === null) return "";
    return String(value)
      .normalize("NFKC")
      .toLowerCase()
      .replace(/\s+/g, "")
      .replace(/[。，、；：,.;:!?！？"'“”‘’（）()【】\[\]…—\-_·]/g, "");
  }

  function shuffle(list) {
    var arr = (list || []).slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  /** 只允许 http(s)、data:image 与相对路径，挡掉 javascript: / vbscript: / file: */
  function safeImageUrl(value) {
    var s = String(value === undefined || value === null ? "" : value).trim();
    if (!s) return "";
    if (/^(https?:|data:image\/)/i.test(s)) return s;
    if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return "";
    return s;
  }

  /* ------------------------------ 题型与答案 ------------------------------ */

  function normalizeType(raw) {
    if (raw === undefined || raw === null) return "";
    var key = String(raw).trim().toLowerCase().replace(/\s+/g, "");
    for (var type in TYPE_ALIAS) {
      if (TYPE_ALIAS[type].indexOf(key) >= 0) return type;
    }
    return "";
  }

  function inferType(stem, options, answer) {
    if (options && options.length >= 2) {
      if (Array.isArray(answer) && answer.length > 1) return "multiple";
      if (typeof answer === "string" && /^[A-Ja-j]{2,}$/.test(answer.trim())) return "multiple";
      if (typeof answer === "string" && /[A-Ja-j]\s*[,，、;；]\s*[A-Ja-j]/.test(answer)) return "multiple";
      return "single";
    }
    if (typeof answer === "boolean") return "judge";
    var s = String(answer === undefined || answer === null ? "" : (Array.isArray(answer) ? answer[0] : answer)).trim().toLowerCase();
    if (JUDGE_TRUE.indexOf(s) >= 0 || JUDGE_FALSE.indexOf(s) >= 0) return "judge";
    if (/_{2,}|＿{2,}|（\s*）|\(\s*\)/.test(stem)) return "fill";
    return "short";
  }

  function stripOptionPrefix(text) {
    return String(text === undefined || text === null ? "" : text)
      .replace(/^\s*[A-Ja-j]\s*[.、．:：)）]\s*/, "")
      .trim();
  }

  /** 选项可以是数组、对象（{A: "..."}）或换行/竖线分隔的字符串 */
  function normalizeOptions(raw) {
    var arr = null;
    if (Array.isArray(raw)) {
      arr = raw.map(stripOptionPrefix).filter(Boolean);
    } else if (raw && typeof raw === "object") {
      arr = Object.keys(raw)
        .sort(function (a, b) { return a.localeCompare(b, "en", { numeric: true }); })
        .map(function (k) { return stripOptionPrefix(raw[k]); })
        .filter(Boolean);
    } else if (typeof raw === "string" && raw.trim()) {
      arr = raw.split(/\s*(?:\r?\n|\|)\s*/).map(stripOptionPrefix).filter(Boolean);
    }
    return arr && arr.length >= 2 ? arr : null;
  }

  /** 把 "AC" / ["A","C"] / "A,C" / "1,3" / 选项原文 统一成字母数组 */
  function toLetters(value, options) {
    var opts = options || [];
    var out = [];
    function push(letter) {
      var idx = LETTERS.indexOf(letter);
      if (idx >= 0 && idx < opts.length && out.indexOf(letter) < 0) out.push(letter);
    }
    var items;
    if (Array.isArray(value)) items = value;
    else items = String(value === undefined || value === null ? "" : value).split(/[\s,，、;；/|]+/).filter(Boolean);

    items.forEach(function (item) {
      var s = String(item).trim();
      if (!s) return;
      s = s.replace(/^(?:选项|答案|answer)\s*[:：]?\s*/i, "").replace(/[.。、，,;；:：\s]+$/g, "");
      if (!s) return;
      if (/^[A-Ja-j]+$/.test(s)) { s.toUpperCase().split("").forEach(push); return; }
      if (/^\d+$/.test(s)) {
        var n = Number(s);
        if (n >= 1 && n <= opts.length) push(LETTERS[n - 1]);
        return;
      }
      var idx = opts.findIndex(function (opt) { return normalizeText(opt) === normalizeText(s); });
      if (idx >= 0) push(LETTERS[idx]);
    });
    return out;
  }

  /** 判断题答案：对/错、T/F、√/×、A/B 都能吃 */
  function judgeLetter(value) {
    var raw = Array.isArray(value) ? value[0] : value;
    if (typeof raw === "boolean") return raw ? "A" : "B";
    var s = String(raw === undefined || raw === null ? "" : raw).trim().toLowerCase();
    if (JUDGE_TRUE.indexOf(s) >= 0) return "A";
    if (JUDGE_FALSE.indexOf(s) >= 0) return "B";
    return "";
  }

  /** 填空题的多个可接受答案（用 | 或 ／ 分隔） */
  function toAnswerList(value) {
    if (Array.isArray(value)) {
      return value.map(function (v) { return String(v).trim(); }).filter(Boolean);
    }
    if (value === undefined || value === null) return [];
    return String(value).split(/\s*(?:\|\||\||／)\s*/).map(function (s) { return s.trim(); }).filter(Boolean);
  }

  /* ------------------------------ 题库解析 ------------------------------ */

  function normalizeQuestion(raw, index, warnings) {
    var no = index + 1;
    if (!raw || typeof raw !== "object") {
      warnings.push("第 " + no + " 题不是有效的对象，已跳过");
      return null;
    }
    var stem = String(pick(raw, ["stem", "question", "content", "title", "题干", "题目"]) || "").trim();
    if (!stem) {
      warnings.push("第 " + no + " 题缺少题干，已跳过");
      return null;
    }

    var rawAnswer = pick(raw, ["answer", "answers", "correct", "key", "答案"]);
    var rawBlanks = pick(raw, ["blanks", "blankAnswers", "空答案"]);
    var options = normalizeOptions(pick(raw, ["options", "choices", "选项"]));
    var type = normalizeType(pick(raw, ["type", "questionType", "kind", "题型"])) || inferType(stem, options, rawAnswer);
    if (type === "judge") options = ["正确", "错误"];

    var answer = [];
    var blanks = null;
    if (type === "judge") {
      var letter = judgeLetter(rawAnswer);
      if (!letter) {
        warnings.push("第 " + no + " 题（判断题）答案无法识别，已跳过");
        return null;
      }
      answer = [letter];
    } else if (type === "single" || type === "multiple") {
      if (!options) {
        warnings.push("第 " + no + " 题缺少选项，已跳过");
        return null;
      }
      answer = toLetters(rawAnswer, options);
      if (!answer.length) {
        warnings.push("第 " + no + " 题答案无法匹配到选项，已跳过");
        return null;
      }
      if (type === "single" && answer.length > 1) type = "multiple";
    } else if (type === "fill") {
      blanks = normalizeBlanks(rawBlanks);
      if (blanks && blanks.length) {
        answer = blanks[0].answers.slice();
      } else {
        answer = toAnswerList(rawAnswer);
        if (!answer.length) {
          warnings.push("第 " + no + " 题（填空题）缺少答案，已跳过");
          return null;
        }
        blanks = [{ answers: answer.slice() }];
      }
    } else {
      var reference = Array.isArray(rawAnswer) ? rawAnswer.join("\n") : String(rawAnswer === undefined || rawAnswer === null ? "" : rawAnswer);
      if (!reference.trim()) {
        warnings.push("第 " + no + " 题（简答题）缺少参考答案，已跳过");
        return null;
      }
      answer = [reference.trim()];
    }

    var givenId = String(pick(raw, ["id", "no", "number", "编号", "题号"]) || "").trim();
    var difficulty = Number(pick(raw, ["difficulty", "level", "难度"]));

    return {
      id: givenId || "q_" + hashString(stem).slice(0, 8),
      type: type,
      stem: stem,
      options: type === "fill" || type === "short" ? null : options,
      answer: answer,
      blanks: type === "fill" ? blanks : null,
      multiBlank: type === "fill" && blanks && blanks.length > 1,
      keywords: type === "short" ? splitList(pick(raw, ["keywords", "关键词", "keyPoints"])) : [],
      explanation: String(pick(raw, ["explanation", "analysis", "comment", "解析", "答案解析"]) || "").trim(),
      chapter: String(pick(raw, ["chapter", "section", "章节", "知识点"]) || "").trim(),
      tags: splitList(pick(raw, ["tags", "tag", "标签"])),
      difficulty: isFinite(difficulty) && difficulty > 0 ? clamp(Math.round(difficulty), 1, 5) : 2,
      score: Number(pick(raw, ["score", "分值"])) || 1,
      important: toBool(pick(raw, ["important", "重点", "重点题", "isImportant"])),
      images: normalizeImages(pick(raw, ["images", "figures", "插图"])),
      image: safeImageUrl(pick(raw, ["image", "图片"])),
      imageAlt: String(pick(raw, ["imageAlt", "图片说明"]) || "").trim()
    };
  }

  function normalizeBlanks(value) {
    if (!Array.isArray(value) || !value.length) return null;
    var blanks = [];
    for (var i = 0; i < value.length; i += 1) {
      var item = value[i];
      var answers = [];
      if (typeof item === "string") {
        answers = toAnswerList(item);
      } else if (Array.isArray(item)) {
        answers = item
          .map(function (answer) { return String(answer === undefined || answer === null ? "" : answer).trim(); })
          .filter(Boolean);
      } else if (item && typeof item === "object") {
        answers = toAnswerList(item.answers || item.answer || item.答案);
        if (!answers.length && Array.isArray(item.accepted)) {
          answers = item.accepted.map(function (answer) { return String(answer || "").trim(); }).filter(Boolean);
        }
      }
      if (!answers.length) return null;
      blanks.push({
        answers: answers,
        label: item && typeof item === "object" && item.label ? String(item.label).trim() : ""
      });
    }
    return blanks;
  }

  function normalizeImages(value) {
    if (!Array.isArray(value)) return [];
    return value
      .slice(0, 9)
      .map(function (item) {
        var raw = typeof item === "string" ? { url: item } : item;
        if (!raw || typeof raw !== "object") return null;
        var url = safeImageUrl(raw.url || raw.src || raw.图片);
        if (!url) return null;
        return {
          url: url,
          alt: String(raw.alt || raw.说明 || "").trim().slice(0, 200),
          caption: String(raw.caption || raw.图注 || raw.title || "").trim().slice(0, 300)
        };
      })
      .filter(Boolean);
  }

  /**
   * 宽松 JSON 解析：兼容大模型常见的“说明文字 + ```json 代码块”输出。
   * 返回 { value, extracted }；extracted=true 表示是从文字/代码块里提取出来的。
   */
  function parseJsonLoose(input) {
    if (typeof input !== "string") return { value: input, extracted: false };
    var text = input.replace(/^\uFEFF/, "").trim();
    var firstError = null;
    try {
      return { value: JSON.parse(text), extracted: false };
    } catch (error) {
      firstError = error;
    }

    var fence = text.match(/```(?:json|qbf)?\s*([\s\S]*?)```/i);
    if (fence) {
      try {
        return { value: JSON.parse(fence[1].trim()), extracted: true };
      } catch (error) {
        /* 继续尝试从第一个括号截取 */
      }
    }

    var end = Math.max(text.lastIndexOf("}"), text.lastIndexOf("]"));
    var starts = [text.indexOf("{"), text.indexOf("[")]
      .filter(function (index) {
        return index >= 0 && end > index;
      })
      .sort(function (a, b) {
        return a - b;
      });
    for (var i = 0; i < starts.length; i += 1) {
      try {
        return { value: JSON.parse(text.slice(starts[i], end + 1)), extracted: true };
      } catch (error) {
        /* 试下一个起点 */
      }
    }
    throw firstError || new Error("不是有效的 JSON");
  }

  /**
   * 把各种 JSON 结构归一化成 { bank, warnings }。
   * 支持：[题目数组] / { questions: [...] } / { data: [...] }，meta 可省略。
   */

  /** 兼容紧凑题库：{ course, count, q:[{qid,t,o:[{k,v}],a,chapter}] } */
  function compactQuestionList(data) {
    if (!data || !Array.isArray(data.q)) return null;
    function optionKey(option) {
      if (!option || typeof option !== "object") return "";
      var key = option.k !== undefined ? option.k : option.key !== undefined ? option.key : option.id;
      return String(key === undefined || key === null ? "" : key);
    }
    function optionValue(option) {
      if (option === undefined || option === null) return "";
      if (typeof option !== "object") return String(option);
      var value = option.v !== undefined ? option.v : option.value !== undefined ? option.value : option.text !== undefined ? option.text : option.label;
      return String(value === undefined || value === null ? "" : value);
    }
    return data.q.map(function (item) {
      item = item || {};
      var stem = String(pick(item, ["t", "stem", "question", "content", "title", "题干", "题目"]) || "").trim();
      var typeTag = (stem.match(/[（(\[]\s*(单选题|多选题|判断题|填空题|简答题)\s*[）)\]]/) || [])[1] || "";
      var type = normalizeType(typeTag) || normalizeType(pick(item, ["type", "qtype", "questionType", "kind", "题型"]));
      var rawOptions = item.o !== undefined ? item.o : pick(item, ["options", "choices", "选项"]);
      var options = [];
      if (Array.isArray(rawOptions)) {
        if (rawOptions.some(function (option) { return option && typeof option === "object" && (option.k !== undefined || option.key !== undefined || option.id !== undefined); })) {
          options = rawOptions.slice().sort(function (a, b) {
            return optionKey(a).localeCompare(optionKey(b), "en", { numeric: true });
          }).map(optionValue).filter(Boolean);
        } else {
          options = rawOptions.map(function (option) { return String(option === undefined || option === null ? "" : option).trim(); }).filter(Boolean);
        }
      } else if (rawOptions && typeof rawOptions === "object") {
        options = Object.keys(rawOptions).sort(function (a, b) {
          return String(a).localeCompare(String(b), "en", { numeric: true });
        }).map(function (key) { return String(rawOptions[key] === undefined || rawOptions[key] === null ? "" : rawOptions[key]).trim(); }).filter(Boolean);
      } else if (typeof rawOptions === "string" && rawOptions.trim()) {
        options = rawOptions.split(/\s*(?:\r?\n|\|)\s*/).map(function (option) { return option.trim(); }).filter(Boolean);
      }
      var answer = pick(item, ["a", "answer", "answers", "correct", "key", "答案"]);
      var judgeOptions = Array.isArray(rawOptions) && rawOptions.length === 2 && rawOptions.every(function (option) {
        var key = optionKey(option).toLowerCase();
        return key === "true" || key === "false";
      });
      if (type === "judge" || judgeOptions) {
        type = "judge";
        options = ["正确", "错误"];
      } else if (!type) {
        type = inferType(stem, options.length >= 2 ? options : null, answer);
      }
      var chapterRaw = pick(item, ["chapter", "section", "章节", "知识点"]);
      var chapter = "";
      if (chapterRaw !== undefined && chapterRaw !== null && String(chapterRaw).trim()) {
        var rawChapter = String(chapterRaw).trim();
        chapter = /^\d+$/.test(rawChapter) ? "第" + Number(rawChapter) + "章" : rawChapter;
      }
      var cleanStem = stem
        .replace(/^\s*\d+\s*[.、．)）:：]\s*/, "")
        .replace(/^\s*[（(\[]\s*(?:单选题|多选题|判断题|填空题|简答题)\s*[）)\]]\s*/, "")
        .trim();
      return {
        id: item.qid !== undefined ? item.qid : item.id,
        type: type || undefined,
        stem: cleanStem || stem,
        options: type === "fill" || type === "short" ? undefined : options.length ? options : undefined,
        answer: answer,
        chapter: chapter || undefined
      };
    });
  }

  function normalizeBank(input, opts) {
    opts = opts || {};
    var data = input;
    if (typeof data === "string") data = parseJsonLoose(data).value;
    if (data === null || typeof data !== "object") throw new Error("题库内容不是有效的 JSON 对象或数组");

    var list = null;
    var meta = {};
    if (Array.isArray(data)) {
      list = data;
    } else if (Array.isArray(data.questions)) {
      list = data.questions;
      meta = data.meta || data.info || {};
    } else if (Array.isArray(data.q)) {
      list = compactQuestionList(data).filter(function (question) { return question && question.stem; });
      meta = { title: data.course || data.title || data.name || "导入题库" };
    } else if (Array.isArray(data.data)) {
      list = data.data;
      meta = data.meta || {};
    } else if (Array.isArray(data.list)) {
      list = data.list;
      meta = data.meta || {};
    }
    if (!list) throw new Error('找不到题目数组：请使用 { "questions": [ ... ] } 结构');
    if (!list.length) throw new Error("题库中没有任何题目");

    var warnings = [];
    var questions = [];
    var used = new Set();

    list.forEach(function (raw, i) {
      var q = normalizeQuestion(raw, i, warnings);
      if (!q) return;
      var base = q.id;
      var id = base;
      var n = 2;
      while (used.has(id)) id = base + "-" + n++;
      used.add(id);
      q.id = id;
      questions.push(q);
    });

    if (!questions.length) {
      throw new Error("没有可用的题目" + (warnings.length ? "：" + warnings[0] : ""));
    }

    var title = String(meta.title || meta.name || (Array.isArray(data) ? "" : data.title) || opts.title || "未命名题库").trim();
    var subject = String(meta.subject || meta.category || "").trim();

    var bank = {
      id: "bk_" + hashString(title + "|" + subject),
      meta: {
        title: title,
        subject: subject,
        description: String(meta.description || meta.desc || "").trim(),
        version: String(meta.version || "1.0"),
        author: String(meta.author || "").trim(),
        groups: normalizeGroups(meta.groups)
      },
      questions: questions
    };
    return { bank: bank, warnings: warnings };
  }

  /* ------------------------------ CSV ------------------------------ */

  var HEADER_ALIASES = {
    type: ["题型", "类型", "题目类型", "type", "questiontype", "kind"],
    stem: ["题干", "题目", "问题", "题目内容", "stem", "question", "content"],
    answer: ["答案", "正确答案", "参考答案", "answer", "answers", "key", "correct"],
    explanation: ["解析", "答案解析", "解释", "说明", "explanation", "analysis"],
    chapter: ["章节", "章", "所属章节", "知识点", "chapter", "section"],
    tags: ["标签", "tag", "tags"],
    keywords: ["关键词", "keywords", "keypoints", "要点", "采分点"],
    difficulty: ["难度", "难度系数", "difficulty", "level"],
    important: ["重点", "重点题", "是否重点", "important", "isimportant"],
    id: ["id", "编号", "题号", "序号"],
    score: ["分值", "score", "分数"]
  };

  function normalizeHeader(h) {
    return String(h === undefined || h === null ? "" : h)
      .replace(/^\uFEFF/, "")
      .trim()
      .toLowerCase()
      .replace(/[\s_*＊]/g, "")
      .replace(/[:：]/g, "");
  }

  function resolveHeader(h) {
    var key = normalizeHeader(h);
    if (!key) return null;
    for (var field in HEADER_ALIASES) {
      if (HEADER_ALIASES[field].indexOf(key) >= 0) return field;
    }
    var m = key.match(/^(?:选项|option|opt)([a-j])$/i);
    if (m) return "option:" + m[1].toUpperCase();
    m = key.match(/^([a-j])$/i);
    if (m) return "option:" + m[1].toUpperCase();
    return null;
  }

  function detectDelimiter(text) {
    var firstLine = String(text).split(/\r?\n/)[0] || "";
    var tabs = (firstLine.match(/\t/g) || []).length;
    var commas = (firstLine.match(/,/g) || []).length;
    var semis = (firstLine.match(/;/g) || []).length;
    if (tabs >= commas && tabs >= semis && tabs > 0) return "\t";
    if (semis > commas && semis >= 2) return ";";
    return ",";
  }

  /** 标准 CSV 解析：支持引号、双引号转义、字段内换行、CRLF */
  function parseCSV(text) {
    var src = String(text === undefined || text === null ? "" : text).replace(/^\uFEFF/, "");
    var delim = detectDelimiter(src);
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    for (var i = 0; i < src.length; i++) {
      var ch = src[i];
      if (inQuotes) {
        if (ch === '"') {
          if (src[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delim) {
        row.push(field);
        field = "";
      } else if (ch === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else if (ch === "\r") {
        if (src[i + 1] !== "\n") {
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
        }
      } else {
        field += ch;
      }
    }
    if (field.length || row.length) {
      row.push(field);
      rows.push(row);
    }
    return rows.filter(function (r) {
      return r.some(function (cell) { return String(cell).trim() !== ""; });
    });
  }

  /** CSV → { bank, warnings } */
  function csvToBank(text, opts) {
    opts = opts || {};
    var rows = parseCSV(text);
    if (rows.length < 2) throw new Error("CSV 至少需要一行表头和一行题目");

    var fields = rows[0].map(resolveHeader);
    if (fields.indexOf("stem") < 0) throw new Error("CSV 缺少「题干」列");
    if (fields.indexOf("answer") < 0) throw new Error("CSV 缺少「答案」列");

    var warnings = [];
    var raws = [];

    rows.slice(1).forEach(function (cells, i) {
      var lineNo = i + 2;
      if (cells.length > fields.length && cells.slice(fields.length).some(function (v) { return String(v).trim() !== ""; })) {
        warnings.push("第 " + lineNo + " 行字段数多于表头（可能多写了逗号），已跳过");
        return;
      }
      var rec = {};
      fields.forEach(function (field, j) {
        if (!field) return;
        var value = String(cells[j] === undefined ? "" : cells[j]).trim();
        if (value) rec[field] = value;
      });
      if (!rec.stem) {
        warnings.push("第 " + lineNo + " 行缺少题干，已跳过");
        return;
      }

      var vals = LETTERS.split("").map(function (letter) { return rec["option:" + letter] || ""; });
      var lastFilled = vals.reduce(function (acc, v, idx) { return v ? idx : acc; }, -1);
      var slice = lastFilled >= 0 ? vals.slice(0, lastFilled + 1) : [];
      if (slice.some(function (v) { return !v; })) {
        warnings.push("第 " + lineNo + " 行选项字母不连续，已跳过（请从 A 开始连续填写）");
        return;
      }

      raws.push({
        id: rec.id,
        type: rec.type,
        stem: rec.stem,
        options: slice.length ? slice : undefined,
        answer: rec.answer,
        explanation: rec.explanation,
        chapter: rec.chapter,
        tags: rec.tags,
        keywords: rec.keywords,
        difficulty: rec.difficulty,
        important: rec.important,
        score: rec.score
      });
    });

    if (!raws.length) {
      throw new Error("没有可用的题目" + (warnings.length ? "：" + warnings[0] : ""));
    }

    var result = normalizeBank(
      { meta: { title: opts.title || "CSV 导入题库" }, questions: raws },
      { title: opts.title }
    );
    result.warnings = warnings.concat(result.warnings);
    return result;
  }

  /* ------------------------------ 判题 ------------------------------ */

  function grade(question, response) {
    response = response || {};
    var q = question;

    if (q.type === "fill") {
      var blanks = Array.isArray(q.blanks) && q.blanks.length ? q.blanks : [{ answers: q.answer }];
      if (blanks.length > 1) {
        var responses = Array.isArray(response.blanks) ? response.blanks : [];
        var details = blanks.map(function (blank, index) {
          var text = responses[index] === undefined || responses[index] === null ? "" : String(responses[index]);
          var hit = blank.answers.some(function (item) { return normalizeText(item) === normalizeText(text); });
          return {
            label: blank.label || "第 " + (index + 1) + " 空",
            text: text,
            expected: blank.answers,
            correct: !!text.trim() && hit
          };
        });
        return {
          correct: details.every(function (item) { return item.correct; }),
          expected: details
            .map(function (item, index) { return (index + 1) + ". " + item.expected.join(" / "); })
            .join("；"),
          picked: details.map(function (item) { return item.text; }).join("；"),
          blanks: details
        };
      }
      var text = response.text === undefined || response.text === null ? "" : String(response.text);
      var hit = blanks[0].answers.some(function (item) { return normalizeText(item) === normalizeText(text); });
      return { correct: !!text.trim() && hit, expected: blanks[0].answers.join(" / "), picked: text };
    }

    if (q.type === "short") {
      var written = String(response.text || "");
      var keywords = q.keywords || [];
      var normalized = normalizeText(written);
      var hits = keywords.filter(function (k) { return normalized.indexOf(normalizeText(k)) >= 0; });
      return {
        correct: null,
        expected: q.answer.join("\n"),
        keywordsHit: hits,
        keywordsMissed: keywords.filter(function (k) { return hits.indexOf(k) < 0; })
      };
    }

    var picked = Array.isArray(response.letters) ? response.letters.slice() : [];
    var expected = q.answer.slice();
    var correct = picked.length === expected.length && expected.every(function (l) { return picked.indexOf(l) >= 0; });
    return { correct: correct, expected: expected.join("、"), picked: picked.join("、") };
  }

  /* ------------------------------ 记忆曲线 ------------------------------ */

  function emptyState() {
    return {
      seen: false,
      attempts: 0,
      correct: 0,
      wrong: 0,
      streak: 0,
      ease: 2.5,
      interval: 0,
      dueAt: 0,
      lastAt: 0,
      lastResult: "",
      inWrongBook: false,
      bookmarked: false,
      manualMastered: false
    };
  }

  /**
   * 简化版 SM-2：答对按 1 → 3 → ease 倍递增；答错清零并进错题本；
   * 连续答对两次自动移出错题本。
   */
  function scheduleNext(prev, correct, now) {
    var s = Object.assign(emptyState(), prev || {});
    var ts = now === undefined ? Date.now() : now;

    s.seen = true;
    s.attempts += 1;
    s.lastAt = ts;
    s.lastResult = correct ? "correct" : "wrong";
    s.manualMastered = false;

    if (correct) {
      s.correct += 1;
      s.streak += 1;
      s.ease = Math.min(2.8, Math.round((s.ease + 0.1) * 100) / 100);
      if (s.streak === 1) s.interval = 1;
      else if (s.streak === 2) s.interval = 3;
      else s.interval = Math.min(180, Math.max(1, Math.round((s.interval || 1) * s.ease)));
      if (s.inWrongBook && s.streak >= 2) s.inWrongBook = false;
    } else {
      s.wrong += 1;
      s.streak = 0;
      s.interval = 0;
      s.ease = Math.max(1.3, Math.round((s.ease - 0.2) * 100) / 100);
      s.inWrongBook = true;
    }

    s.dueAt = endOfDay(ts + s.interval * DAY);
    return s;
  }

  /** 今天是否需要复习（含间隔为 0 的当天题） */
  function isDue(state, now) {
    if (!state || !state.seen || !state.dueAt) return false;
    return state.dueAt <= endOfDay(now);
  }

  /* ------------------------------ 掌握度 / 智能选题 ------------------------------ */

  var MASTERY_LABEL = { new: "生题", weak: "薄弱", learning: "学习中", familiar: "熟题", mastered: "掌握" };
  var MASTERY_ORDER = { new: 0, weak: 1, learning: 2, familiar: 3, mastered: 4 };

  /**
   * 根据作答次数、正确率、连续答对、错题本状态计算掌握度。
   * 生题 → 薄弱 / 学习中 → 熟题（答对 ≥2 且正确率 ≥70%）→ 掌握（答对 ≥4、连续 ≥3、正确率 ≥80%）。
   * 答错或仍在错题本里的题一律视为薄弱。
   */
  function masteryOf(state) {
    var s = Object.assign(emptyState(), state || {});
    if (s.manualMastered) {
      return {
        level: "mastered",
        label: MASTERY_LABEL.mastered,
        score: 100,
        accuracy: s.attempts ? s.correct / s.attempts : null,
        correct: s.correct,
        attempts: s.attempts,
        streak: s.streak
      };
    }
    if (!s.seen || s.attempts === 0) {
      return { level: "new", label: MASTERY_LABEL.new, score: 0, accuracy: null, correct: 0, attempts: 0, streak: 0 };
    }

    var accuracy = s.correct / s.attempts;
    var score = Math.min(s.correct, 6) * 12 + Math.round(accuracy * 20) + Math.min(s.streak, 3) * 6;
    if (s.inWrongBook) score -= 25;
    if (s.lastResult === "wrong") score -= 10;
    score = clamp(score, 0, 100);

    var level;
    if (s.inWrongBook || s.lastResult === "wrong" || accuracy < 0.5) level = "weak";
    else if (s.correct >= 4 && s.streak >= 3 && accuracy >= 0.8) level = "mastered";
    else if (s.correct >= 2 && accuracy >= 0.7) level = "familiar";
    else level = "learning";

    return {
      level: level,
      label: MASTERY_LABEL[level],
      score: score,
      accuracy: accuracy,
      correct: s.correct,
      attempts: s.attempts,
      streak: s.streak
    };
  }

  /** 智能练习的优先级：错题 > 到期复习 > 薄弱 > 学习中 > 生题 > 熟题，重点题加权 */
  function questionPriority(question, state, now) {
    var s = Object.assign(emptyState(), state || {});
    var level = masteryOf(s).level;
    var priority = 0;
    if (s.inWrongBook) priority += 100;
    if (isDue(s, now)) priority += 80;
    if (level === "weak") priority += 60;
    if (level === "learning") priority += 40;
    if (level === "new") priority += 30;
    if (level === "familiar") priority += 10;
    if (question.important) priority += 15;
    priority += Math.min(s.wrong || 0, 5) * 2;
    return priority;
  }

  /**
   * 按优先级排序题目（稳定排序：同优先级保持传入顺序，App 可先 shuffle 增加变化）。
   * @param {Array} questions
   * @param {Object} progress  { [questionId]: state }
   * @param {{now?: number, limit?: number}} options
   */
  function prioritizeQuestions(questions, progress, options) {
    var opts = options || {};
    var now = opts.now === undefined ? Date.now() : opts.now;
    var list = (questions || []).map(function (question, index) {
      var state = Object.assign(emptyState(), (progress && progress[question.id]) || {});
      return {
        question: question,
        state: state,
        priority: questionPriority(question, state, now),
        index: index
      };
    });

    list.sort(function (a, b) {
      return b.priority - a.priority || (a.state.lastAt || 0) - (b.state.lastAt || 0) || a.index - b.index;
    });

    var ordered = list.map(function (item) {
      return item.question;
    });
    if (opts.limit > 0) ordered = ordered.slice(0, opts.limit);
    return ordered;
  }

  function normalizeGroups(raw) {
    if (!Array.isArray(raw)) return [];
    var out = [];
    raw.forEach(function (group) {
      if (!group || typeof group !== "object") return;
      var title = String(group.title || group.name || "").trim();
      var chapters = splitList(group.chapters || group.chapter || []);
      if (!title || !chapters.length) return;
      out.push({ title: title, chapters: chapters.slice(0, 50) });
    });
    return out.slice(0, 50);
  }

  /**
   * 把题库拆成子题库：
   * 1. 题库 meta.groups 显式分组优先（可跨章节合并）；
   * 2. 否则按 chapter 自动分组，未分章的题归入「未分章」。
   */
  function subBanks(bank) {
    var questions = (bank && bank.questions) || [];
    var groups = bank && bank.meta && Array.isArray(bank.meta.groups) ? bank.meta.groups : [];

    if (groups.length) {
      var out = [];
      var used = Object.create(null);
      groups.forEach(function (group) {
        var chapters = group.chapters || [];
        var matched = questions.filter(function (q) {
          return !used[q.id] && chapters.indexOf(q.chapter || "未分章") >= 0;
        });
        if (!matched.length) return;
        matched.forEach(function (q) {
          used[q.id] = true;
        });
        out.push({
          id: "group:" + hashString(group.title + "|" + chapters.join("|")),
          title: group.title,
          chapters: chapters.slice(),
          questions: matched
        });
      });
      var rest = questions.filter(function (q) {
        return !used[q.id];
      });
      if (rest.length) {
        out.push({ id: "group:rest", title: "其他", chapters: [], questions: rest });
      }
      if (out.length) return out;
    }

    var map = new Map();
    questions.forEach(function (q) {
      var name = q.chapter || "未分章";
      if (!map.has(name)) map.set(name, []);
      map.get(name).push(q);
    });
    return Array.from(map.entries()).map(function (entry) {
      return {
        id: "chapter:" + hashString(entry[0]),
        title: entry[0],
        chapters: [entry[0]],
        questions: entry[1]
      };
    });
  }

  /* ------------------------------ 统计 ------------------------------ */

  /**
   * 从资料文本估算题目数量。
   * 优先识别「共 N 题」「N 道题」「questions: N」，其次数编号行，最后尝试 JSON 题库。
   * 返回 0 表示无法判断。
   */
  function detectQuestionCount(text) {
    var source = String(text || "");
    if (!source.trim()) return 0;

    var explicitPatterns = [
      /(?:共|合计|总计)\s*(\d{1,4})\s*(?:道)?题/,
      /(\d{1,4})\s*道题/,
      /(?:questions?|items?)\s*[:：]\s*(\d{1,4})/i,
      /共\s*(\d{1,4})\s*个题目/
    ];
    for (var i = 0; i < explicitPatterns.length; i += 1) {
      var match = explicitPatterns[i].exec(source);
      if (match) return Number(match[1]);
    }

    try {
      var parsed = parseJsonLoose(source);
      var value = parsed && parsed.value;
      if (value && typeof value === "object") {
        if (value.bank && typeof value.bank === "object") value = value.bank;
        if (value.data && typeof value.data === "object") value = value.data;
        if (Array.isArray(value.questions)) return value.questions.length;
        if (Array.isArray(value.q)) return value.q.length;
        if (Array.isArray(value.data)) return value.data.length;
        if (Array.isArray(value.list)) return value.list.length;
      }
    } catch (error) {
      /* 不是 JSON，继续按文本数 */
    }

    var count = 0;
    source.split(/\r?\n/).forEach(function (line) {
      if (
        /^\s*(?:第\s*)?[0-9０-９]{1,3}\s*[.、．)）:：]\s*\S/.test(line) ||
        /^\s*[（(]\s*[0-9０-９]{1,3}\s*[）)]\s*\S/.test(line) ||
        /^\s*(?:Q|Question)\s*[0-9０-９]{1,3}\b/i.test(line) ||
        /^\s*第\s*[0-9０-９]{1,3}\s*题\b/.test(line)
      ) {
        count += 1;
      }
    });
    return count;
  }

  function computeStats(bank, progress) {
    progress = progress || {};
    var now = Date.now();
    var chapters = new Map();
    var tags = new Map();
    var attempts = 0;
    var correct = 0;
    var answered = 0;
    var unseen = 0;
    var wrongBook = 0;
    var due = 0;
    var bookmarked = 0;
    var mastered = 0;
    var mastery = { new: 0, weak: 0, learning: 0, familiar: 0, mastered: 0 };

    bank.questions.forEach(function (q) {
      var s = Object.assign(emptyState(), progress[q.id] || {});
      mastery[masteryOf(s).level] += 1;
      attempts += s.attempts;
      correct += s.correct;
      if (s.seen) answered++; else unseen++;
      if (s.inWrongBook) wrongBook++;
      if (s.bookmarked) bookmarked++;
      if (isDue(s, now)) due++;
      if (s.seen && s.streak >= 2 && !s.inWrongBook) mastered++;

      var chapter = q.chapter || "未分章";
      if (!chapters.has(chapter)) chapters.set(chapter, { chapter: chapter, total: 0, seen: 0, attempts: 0, correct: 0 });
      var row = chapters.get(chapter);
      row.total += 1;
      if (s.seen) row.seen += 1;
      row.attempts += s.attempts;
      row.correct += s.correct;

      (q.tags || []).forEach(function (tag) {
        if (!tags.has(tag)) {
          tags.set(tag, {
            tag: tag,
            total: 0,
            attempts: 0,
            correct: 0,
            wrong: 0,
            wrongAttempts: 0,
            wrongIds: new Set()
          });
        }
        var t = tags.get(tag);
        t.total += 1;
        t.attempts += s.attempts;
        t.correct += s.correct;
        t.wrongAttempts += s.wrong;
        if (s.inWrongBook) t.wrongIds.add(q.id);
      });
    });

    var byChapter = Array.from(chapters.values()).map(function (r) {
      r.accuracy = r.attempts ? r.correct / r.attempts : null;
      return r;
    });
    var weakTags = Array.from(tags.values())
      .map(function (t) {
        t.wrong = t.wrongIds.size;
        t.accuracy = t.attempts ? t.correct / t.attempts : null;
        return t;
      })
      .filter(function (t) { return t.wrong > 0; })
      .sort(function (a, b) { return (b.wrong - a.wrong) || (a.accuracy - b.accuracy); })
      .slice(0, 8);

    return {
      total: bank.questions.length,
      answered: answered,
      unseen: unseen,
      mastered: mastered,
      mastery: mastery,
      wrongBook: wrongBook,
      due: due,
      bookmarked: bookmarked,
      attempts: attempts,
      correct: correct,
      wrong: attempts - correct,
      accuracy: attempts ? correct / attempts : null,
      byChapter: byChapter,
      weakTags: weakTags
    };
  }

  /** 连续打卡天数：今天没练时从昨天往前数，不算断签 */
  function streakDays(daily, now) {
    var map = daily || {};
    var d = new Date(now === undefined ? Date.now() : now);
    if (!(map[dateKey(d.getTime())] > 0)) d.setDate(d.getDate() - 1);
    var n = 0;
    while (n < 1000) {
      if (!(map[dateKey(d.getTime())] > 0)) break;
      n += 1;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }

  function todayCount(daily, now) {
    var map = daily || {};
    return map[dateKey(now)] || 0;
  }

  return {
    DAY: DAY,
    LETTERS: LETTERS,
    TYPE_LABEL: TYPE_LABEL,
    clamp: clamp,
    hashString: hashString,
    normalizeText: normalizeText,
    safeImageUrl: safeImageUrl,
    shuffle: shuffle,
    dateKey: dateKey,
    endOfDay: endOfDay,
    normalizeType: normalizeType,
    normalizeBank: normalizeBank,
    parseJsonLoose: parseJsonLoose,
    parseCSV: parseCSV,
    csvToBank: csvToBank,
    grade: grade,
    emptyState: emptyState,
    scheduleNext: scheduleNext,
    isDue: isDue,
    masteryOf: masteryOf,
    prioritizeQuestions: prioritizeQuestions,
    subBanks: subBanks,
    MASTERY_LABEL: MASTERY_LABEL,
    MASTERY_ORDER: MASTERY_ORDER,
    computeStats: computeStats,
    detectQuestionCount: detectQuestionCount,
    streakDays: streakDays,
    todayCount: todayCount
  };
});
