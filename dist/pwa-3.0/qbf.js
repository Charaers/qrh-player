/*!
 * QBF 1.1 · Question Bank Format 参考实现
 * 校验 / 转换 / 导出，零依赖；浏览器挂到 window.QBF，Node 中可 require。
 * 规范见 standard/QBF-1.1.md，结构与 standard/qbf-1.1.schema.json 一致。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.QBF = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var VERSION = "2.1";
  var TYPES = ["single", "multiple", "judge", "fill", "short"];
  var TYPE_LABEL = { single: "单选题", multiple: "多选题", judge: "判断题", fill: "填空题", short: "简答题" };

  var LIMITS = {
    bankId: 64,
    questionId: 64,
    bankTitle: 120,
    questions: 5000,
    stem: 5000,
    explanation: 5000,
    chapter: 80,
    tags: 20,
    tagLength: 32,
    options: 10,
    optionLength: 500,
    answerAlternatives: 10,
    answerLength: 500,
    blanks: 10,
    shortAnswer: 10000,
    keywords: 20,
    keywordLength: 40,
    source: 500,
    image: 2048,
    imageAlt: 200,
    images: 9,
    points: 100
  };

  var BANK_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,63}$/;
  var QUESTION_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;
  var LETTER_RE = /^[A-J]$/;
  var LANGUAGE_RE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  var PUNCTUATION_RE = /[。，、；：,.;:!?！？"'“”‘’（）()【】\[\]…—\-_·]/g;

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function isString(value) {
    return typeof value === "string";
  }

  function isNonEmptyString(value) {
    return isString(value) && value.trim() !== "";
  }

  function lengthOf(value) {
    return isString(value) ? value.trim().length : 0;
  }

  /** 标准 §6：NFKC → 小写 → 去空白 → 去标点 */
  function normalizeText(value) {
    if (value === undefined || value === null) return "";
    return String(value)
      .normalize("NFKC")
      .toLowerCase()
      .replace(/\s+/g, "")
      .replace(PUNCTUATION_RE, "");
  }

  function hashString(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function slugify(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32);
  }

  function pad3(n) {
    return n < 10 ? "00" + n : n < 100 ? "0" + n : String(n);
  }

  function QBFError(message, errors, warnings) {
    this.name = "QBFError";
    this.message = message;
    this.errors = errors || [];
    this.warnings = warnings || [];
  }
  QBFError.prototype = Object.create(Error.prototype);
  QBFError.prototype.constructor = QBFError;

  /** 是否为 QBF 文件（只看 format，版本交给 validate 判断） */
  function detect(data) {
    return isObject(data) && data.format === "qbf";
  }

  /**
   * 校验 QBF 题库。
   * @returns {{ok:boolean, errors:Array, warnings:Array}}
   */
  function validate(data) {
    var errors = [];
    var warnings = [];
    var typeCounts = {};

    function err(path, code, message) {
      errors.push({ path: path, code: code, message: message });
    }
    function warn(path, code, message) {
      warnings.push({ path: path, code: code, message: message });
    }

    function validateMediaText(value, path) {
      if (!isString(value)) return;
      var pattern = /\{\{media:(image|audio|video)\|([^}|\n]+)(?:\|([^}\n]*))?\}\}/g;
      var match;
      while ((match = pattern.exec(value))) {
        var url = String(match[2] || "").trim();
        if (/^\s*(javascript|vbscript|file):/i.test(url)) {
          err(path, "QBF033", "媒体指令不允许使用 javascript / vbscript / file 协议");
        } else if (
          /^\s*[a-z][a-z0-9+.-]*:/i.test(url) &&
          !/^\s*(https?|data:image\/|data:audio\/|data:video\/)/i.test(url)
        ) {
          warn(path, "QBF033", "媒体指令使用了无法识别的协议");
        }
        if (!url || lengthOf(url) > 2 * 1024 * 1024) {
          err(path, "QBF033", "媒体 URL 为空或过长");
        }
      }
      var legacy = /\{\{(image|audio|video):[^}\n]+\}\}/g;
      while ((match = legacy.exec(value))) {
        err(path, "QBF034", "旧媒体语法已移除，请使用 {{media:image|audio|video|...}}");
      }
    }

    if (!isObject(data)) {
      err("", "QBF001", "题库必须是一个 JSON 对象");
      return { ok: false, errors: errors, warnings: warnings };
    }

    var allowedBankKeys = ["format", "version", "id", "meta", "$schema", "questions", "extensions"];
    Object.keys(data).forEach(function (key) {
      if (allowedBankKeys.indexOf(key) < 0) {
        warn("/" + key, "QBF020", "1.0 未定义该字段，播放器会忽略：" + key);
      }
    });

    if (data.format !== "qbf") {
      err("/format", "QBF002", 'format 必须为 "qbf"');
    }

    if (!isString(data.version) || !/^(1\.[0-9]+|2\.[01])$/.test(data.version)) {
      err("/version", "QBF003", 'version 必须为 1.x、2.0 或 2.1（当前支持 QBF 2.1）');
    }

    if (!isString(data.id) || !BANK_ID_RE.test(data.id)) {
      err("/id", "QBF004", "题库 id 缺失或不符合格式（3–64 位字母、数字或 . _ : -，且以字母数字开头）");
    }

    if (!isObject(data.meta)) {
      err("/meta", "QBF005", "meta 必须是对象，且包含 title");
    } else {
      var meta = data.meta;
      var allowedMetaKeys = [
        "title",
        "subject",
        "language",
        "description",
        "author",
        "license",
        "version",
        "level",
        "source",
        "createdAt",
        "updatedAt",
        "tags",
        "groups"
      ];
      Object.keys(meta).forEach(function (key) {
        if (allowedMetaKeys.indexOf(key) < 0) {
          warn("/meta/" + key, "QBF020", "1.0 未定义的 meta 字段，播放器会忽略：" + key);
        }
      });
      if (!isNonEmptyString(meta.title)) {
        err("/meta/title", "QBF006", "meta.title 必填，且不能为空");
      } else if (lengthOf(meta.title) > LIMITS.bankTitle) {
        err("/meta/title", "QBF006", "meta.title 不能超过 " + LIMITS.bankTitle + " 字");
      }
      [
        ["subject", 60],
        ["description", 1000],
        ["author", 120],
        ["license", 120],
        ["version", 32],
        ["level", 60],
        ["source", 500]
      ].forEach(function (pair) {
        var key = pair[0];
        var max = pair[1];
        if (!hasOwn(meta, key) || meta[key] === undefined || meta[key] === null || meta[key] === "") return;
        if (!isString(meta[key])) {
          err("/meta/" + key, "QBF005", "meta." + key + " 必须是字符串");
        } else if (lengthOf(meta[key]) > max) {
          err("/meta/" + key, "QBF005", "meta." + key + " 不能超过 " + max + " 字");
        }
      });
      if (hasOwn(meta, "language") && meta.language) {
        if (!isString(meta.language) || !LANGUAGE_RE.test(meta.language)) {
          warn("/meta/language", "QBF005", "meta.language 建议使用 BCP-47，例如 zh-CN、en");
        }
      }
      ["createdAt", "updatedAt"].forEach(function (key) {
        if (hasOwn(meta, key) && meta[key] && (!isString(meta[key]) || !DATE_RE.test(meta[key]))) {
          warn("/meta/" + key, "QBF005", "meta." + key + " 建议使用 YYYY-MM-DD 格式");
        }
      });
      if (hasOwn(meta, "tags")) {
        if (!Array.isArray(meta.tags)) {
          err("/meta/tags", "QBF022", "meta.tags 必须是数组");
        } else if (meta.tags.length > LIMITS.tags) {
          err("/meta/tags", "QBF022", "meta.tags 最多 " + LIMITS.tags + " 个");
        } else {
          meta.tags.forEach(function (tag, tagIndex) {
            if (!isNonEmptyString(tag)) {
              err("/meta/tags/" + tagIndex, "QBF022", "题库标签不能为空");
            } else if (lengthOf(tag) > LIMITS.tagLength) {
              err("/meta/tags/" + tagIndex, "QBF022", "题库标签超过 " + LIMITS.tagLength + " 字");
            }
          });
        }
      }
      if (hasOwn(meta, "groups")) {
        if (!Array.isArray(meta.groups)) {
          err("/meta/groups", "QBF029", "meta.groups 必须是数组");
        } else if (meta.groups.length > 50) {
          err("/meta/groups", "QBF029", "meta.groups 最多 50 组");
        } else {
          meta.groups.forEach(function (group, groupIndex) {
            var groupPath = "/meta/groups/" + groupIndex;
            if (!isObject(group)) {
              err(groupPath, "QBF029", "每个子题库分组必须是对象");
              return;
            }
            if (!isNonEmptyString(group.title)) {
              err(groupPath + "/title", "QBF029", "子题库分组缺少 title");
            } else if (lengthOf(group.title) > 80) {
              err(groupPath + "/title", "QBF029", "子题库分组标题不能超过 80 字");
            }
            if (!Array.isArray(group.chapters) || group.chapters.length === 0) {
              err(groupPath + "/chapters", "QBF029", "子题库分组 chapters 必须是非空数组");
            } else if (group.chapters.length > 50) {
              err(groupPath + "/chapters", "QBF029", "每组最多引用 50 个章节");
            } else {
              group.chapters.forEach(function (chapter, chapterIndex) {
                if (!isNonEmptyString(chapter)) {
                  err(groupPath + "/chapters/" + chapterIndex, "QBF029", "章节名不能为空");
                } else if (lengthOf(chapter) > 80) {
                  err(groupPath + "/chapters/" + chapterIndex, "QBF029", "章节名不能超过 80 字");
                }
              });
            }
            Object.keys(group).forEach(function (key) {
              if (key !== "title" && key !== "chapters") {
                warn(groupPath + "/" + key, "QBF020", "meta.groups 只支持 title / chapters，忽略：" + key);
              }
            });
          });
        }
      }
    }

    if (!Array.isArray(data.questions) || data.questions.length === 0) {
      err("/questions", "QBF007", "questions 必须是非空数组");
      return { ok: errors.length === 0, errors: errors, warnings: warnings };
    }
    if (data.questions.length > LIMITS.questions) {
      err("/questions", "QBF007", "题目数量不能超过 " + LIMITS.questions + " 道");
    }

    var usedIds = Object.create(null);
    var stemSeen = Object.create(null);

    data.questions.forEach(function (question, index) {
      var base = "/questions/" + index;
      if (!isObject(question)) {
        err(base, "QBF008", "第 " + (index + 1) + " 题必须是对象");
        return;
      }

      var type = question.type;
      if (TYPES.indexOf(type) < 0) {
        err(base + "/type", "QBF011", "第 " + (index + 1) + " 题 type 必须是 single / multiple / judge / fill / short");
      } else {
        typeCounts[type] = (typeCounts[type] || 0) + 1;
      }

      if (!isString(question.id) || !QUESTION_ID_RE.test(question.id)) {
        err(base + "/id", "QBF009", "第 " + (index + 1) + " 题 id 缺失或不符合格式（1–64 位字母、数字或 . _ : -）");
      } else if (usedIds[question.id]) {
        err(base + "/id", "QBF010", "题目 id 重复：" + question.id + "（首次出现于 " + usedIds[question.id] + "）");
      } else {
        usedIds[question.id] = base;
      }

      if (!isNonEmptyString(question.stem)) {
        err(base + "/stem", "QBF012", "第 " + (index + 1) + " 题题干为空");
      } else if (lengthOf(question.stem) > LIMITS.stem) {
        err(base + "/stem", "QBF012", "第 " + (index + 1) + " 题题干超过 " + LIMITS.stem + " 字");
      } else {
        var stemKey = normalizeText(question.stem);
        if (stemSeen[stemKey]) {
          warn(base + "/stem", "QBF024", "题干与 " + stemSeen[stemKey] + " 重复");
        } else {
          stemSeen[stemKey] = base + "/stem";
        }
      }

      if (hasOwn(question, "explanation") && question.explanation !== "" && question.explanation !== null) {
        if (!isString(question.explanation)) err(base + "/explanation", "QBF027", "explanation 必须是字符串");
        else if (lengthOf(question.explanation) > LIMITS.explanation) err(base + "/explanation", "QBF027", "解析超过 " + LIMITS.explanation + " 字");
      }
      if (hasOwn(question, "chapter") && question.chapter !== "") {
        if (!isString(question.chapter)) err(base + "/chapter", "QBF027", "chapter 必须是字符串");
        else if (lengthOf(question.chapter) > LIMITS.chapter) err(base + "/chapter", "QBF027", "章节名超过 " + LIMITS.chapter + " 字");
      }
      if (hasOwn(question, "source") && question.source !== "") {
        if (!isString(question.source)) err(base + "/source", "QBF027", "source 必须是字符串");
        else if (lengthOf(question.source) > LIMITS.source) err(base + "/source", "QBF027", "source 超过 " + LIMITS.source + " 字");
      }
      if (hasOwn(question, "image") && question.image !== "") {
        if (!isString(question.image)) {
          err(base + "/image", "QBF025", "image 必须是字符串");
        } else if (lengthOf(question.image) > LIMITS.image) {
          err(base + "/image", "QBF025", "image 超过 " + LIMITS.image + " 字");
        } else if (/^\s*(javascript|vbscript|file):/i.test(question.image)) {
          err(base + "/image", "QBF025", "image 不允许使用 javascript / vbscript / file 协议");
        } else if (/^\s*[a-z][a-z0-9+.-]*:/i.test(question.image) && !/^\s*(https?|data:image\/)/i.test(question.image)) {
          warn(base + "/image", "QBF025", "image 使用了无法识别的协议，播放器可能无法加载");
        }
      }
      if (hasOwn(question, "imageAlt") && !isString(question.imageAlt)) {
        err(base + "/imageAlt", "QBF027", "imageAlt 必须是字符串");
      } else if (isString(question.imageAlt) && lengthOf(question.imageAlt) > LIMITS.imageAlt) {
        err(base + "/imageAlt", "QBF027", "imageAlt 超过 " + LIMITS.imageAlt + " 字");
      }
      if (hasOwn(question, "images")) {
        if (!Array.isArray(question.images)) {
          err(base + "/images", "QBF032", "images 必须是数组");
        } else if (question.images.length > (LIMITS.images || 9)) {
          err(base + "/images", "QBF032", "images 最多 " + (LIMITS.images || 9) + " 张");
        } else {
          question.images.forEach(function (item, imageIndex) {
            var imagePath = base + "/images/" + imageIndex;
            if (!isObject(item) || !isNonEmptyString(item.url)) {
              err(imagePath, "QBF032", "每张插图必须包含 url 字符串");
              return;
            }
            if (lengthOf(item.url) > LIMITS.image) {
              err(imagePath + "/url", "QBF032", "插图 URL 超过 " + LIMITS.image + " 字");
            } else if (/^\s*(javascript|vbscript|file):/i.test(item.url)) {
              err(imagePath + "/url", "QBF032", "插图不允许使用 javascript / vbscript / file 协议");
            } else if (/^\s*[a-z][a-z0-9+.-]*:/i.test(item.url) && !/^\s*(https?|data:image\/)/i.test(item.url)) {
              warn(imagePath + "/url", "QBF032", "插图 URL 使用了无法识别的协议");
            }
            if (hasOwn(item, "alt") && lengthOf(item.alt) > LIMITS.imageAlt) {
              err(imagePath + "/alt", "QBF032", "插图说明超过 " + LIMITS.imageAlt + " 字");
            }
            if (hasOwn(item, "caption") && lengthOf(item.caption) > 300) {
              err(imagePath + "/caption", "QBF032", "图注超过 300 字");
            }
          });
        }
      }
      if (hasOwn(question, "tags")) {
        if (!Array.isArray(question.tags)) {
          err(base + "/tags", "QBF022", "tags 必须是数组");
        } else if (question.tags.length > LIMITS.tags) {
          err(base + "/tags", "QBF022", "tags 最多 " + LIMITS.tags + " 个");
        } else {
          question.tags.forEach(function (tag, tagIndex) {
            if (!isNonEmptyString(tag)) {
              err(base + "/tags/" + tagIndex, "QBF022", "标签不能为空");
            } else if (lengthOf(tag) > LIMITS.tagLength) {
              err(base + "/tags/" + tagIndex, "QBF022", "标签超过 " + LIMITS.tagLength + " 字");
            }
          });
        }
      }
      if (hasOwn(question, "difficulty") && question.difficulty !== null && question.difficulty !== undefined) {
        if (!Number.isInteger(question.difficulty) || question.difficulty < 1 || question.difficulty > 5) {
          err(base + "/difficulty", "QBF021", "difficulty 必须是 1–5 的整数");
        }
      }
      if (hasOwn(question, "important") && typeof question.important !== "boolean") {
        err(base + "/important", "QBF028", "important 必须是 true 或 false（重点题标记）");
      }
      if (hasOwn(question, "points") && question.points !== null && question.points !== undefined) {
        if (typeof question.points !== "number" || !(question.points > 0) || question.points > LIMITS.points) {
          err(base + "/points", "QBF026", "points 必须是 0–" + LIMITS.points + " 之间的数字");
        }
      }

      var allowed = ["id", "type", "stem", "explanation", "chapter", "tags", "difficulty", "points", "source", "image", "imageAlt", "images", "important", "answer"];
      if (type === "single" || type === "multiple") allowed.push("options");
      if (type === "fill") allowed.push("blanks");
      if (type === "short") allowed.push("keywords");
      Object.keys(question).forEach(function (key) {
        if (allowed.indexOf(key) < 0) {
          warn(base + "/" + key, "QBF020", "1.0 未定义的字段，播放器会忽略：" + key);
        }
      });

      if (type === "single" || type === "multiple") {
        validateOptions(question, base, type, err, warn);
      } else if (type === "judge") {
        if (typeof question.answer !== "boolean") {
          err(base + "/answer", "QBF018", "判断题 answer 必须是 true 或 false");
        }
      } else if (type === "fill") {
        if (Array.isArray(question.blanks)) {
          if (!question.blanks.length || question.blanks.length > (LIMITS.blanks || 10)) {
            err(base + "/blanks", "QBF031", "填空题 blanks 必须是 1–" + (LIMITS.blanks || 10) + " 个空");
          } else {
            question.blanks.forEach(function (blank, blankIndex) {
              var blankPath = base + "/blanks/" + blankIndex;
              if (!isObject(blank)) {
                err(blankPath, "QBF031", "每个空必须是对象");
                return;
              }
              if (!Array.isArray(blank.answers) || !blank.answers.length) {
                err(blankPath + "/answers", "QBF031", "每个空必须提供非空 answers 数组");
                return;
              }
              if (blank.answers.length > LIMITS.answerAlternatives) {
                err(blankPath + "/answers", "QBF031", "每个空最多 " + LIMITS.answerAlternatives + " 个可接受答案");
              }
              blank.answers.forEach(function (alt, altIndex) {
                if (!isNonEmptyString(alt)) {
                  err(blankPath + "/answers/" + altIndex, "QBF031", "填空答案不能为空");
                } else if (lengthOf(alt) > LIMITS.answerLength) {
                  err(blankPath + "/answers/" + altIndex, "QBF031", "填空答案超过 " + LIMITS.answerLength + " 字");
                }
              });
              if (hasOwn(blank, "label") && lengthOf(blank.label) > 80) {
                err(blankPath + "/label", "QBF031", "空的说明不能超过 80 字");
              }
            });
          }
          if (hasOwn(question, "answer")) {
            warn(base + "/answer", "QBF031", "同时存在 blanks 和 answer，播放器以 blanks 为准");
          }
        } else if (!Array.isArray(question.answer) || question.answer.length === 0) {
          err(base + "/answer", "QBF019", "填空题 answer 必须是非空字符串数组（每个元素是一种可接受答案），或使用 blanks 定义多个空");
        } else if (question.answer.length > LIMITS.answerAlternatives) {
          err(base + "/answer", "QBF019", "填空题可接受答案最多 " + LIMITS.answerAlternatives + " 个");
        } else {
          question.answer.forEach(function (alt, altIndex) {
            if (!isNonEmptyString(alt)) {
              err(base + "/answer/" + altIndex, "QBF019", "填空题答案不能为空");
            } else if (lengthOf(alt) > LIMITS.answerLength) {
              err(base + "/answer/" + altIndex, "QBF019", "填空题答案超过 " + LIMITS.answerLength + " 字");
            }
          });
        }
      } else if (type === "short") {
        if (!isNonEmptyString(question.answer)) {
          err(base + "/answer", "QBF015", "简答题 answer 必须是参考答案文本");
        } else if (lengthOf(question.answer) > LIMITS.shortAnswer) {
          err(base + "/answer", "QBF015", "简答题参考答案超过 " + LIMITS.shortAnswer + " 字");
        }
        if (hasOwn(question, "keywords")) {
          if (!Array.isArray(question.keywords)) {
            err(base + "/keywords", "QBF022", "keywords 必须是数组");
          } else if (question.keywords.length > LIMITS.keywords) {
            err(base + "/keywords", "QBF022", "keywords 最多 " + LIMITS.keywords + " 个");
          } else {
            question.keywords.forEach(function (keyword, keywordIndex) {
              if (!isNonEmptyString(keyword)) {
                err(base + "/keywords/" + keywordIndex, "QBF022", "关键词不能为空");
              } else if (lengthOf(keyword) > LIMITS.keywordLength) {
                err(base + "/keywords/" + keywordIndex, "QBF022", "关键词超过 " + LIMITS.keywordLength + " 字");
              }
            });
          }
        }
      }

      validateMediaText(question.stem, base + "/stem");
      validateMediaText(question.explanation, base + "/explanation");
      if (Array.isArray(question.options)) {
        question.options.forEach(function (option, optionIndex) {
          validateMediaText(option, base + "/options/" + optionIndex);
        });
      }
      if (type === "fill") {
        if (Array.isArray(question.blanks)) {
          question.blanks.forEach(function (blank, blankIndex) {
            if (blank && Array.isArray(blank.answers)) {
              blank.answers.forEach(function (answer, answerIndex) {
                validateMediaText(answer, base + "/blanks/" + blankIndex + "/answers/" + answerIndex);
              });
            }
          });
        } else if (Array.isArray(question.answer)) {
          question.answer.forEach(function (answer, answerIndex) {
            validateMediaText(answer, base + "/answer/" + answerIndex);
          });
        }
      }
      if (type === "short") validateMediaText(question.answer, base + "/answer");
    });

    return { ok: errors.length === 0, errors: errors, warnings: warnings, typeCounts: typeCounts };

    /* -------------------- 内部：选项与选择题答案 -------------------- */
    function validateOptions(question, base, type, errFn, warnFn) {
      if (!Array.isArray(question.options)) {
        errFn(base + "/options", "QBF013", "选择题 options 必须是数组");
        return;
      }
      if (question.options.length < 2 || question.options.length > LIMITS.options) {
        errFn(base + "/options", "QBF013", "选项数量必须在 2–" + LIMITS.options + " 之间");
        return;
      }
      var seen = Object.create(null);
      question.options.forEach(function (option, optionIndex) {
        if (!isNonEmptyString(option)) {
          errFn(base + "/options/" + optionIndex, "QBF013", "选项不能为空");
          return;
        }
        if (lengthOf(option) > LIMITS.optionLength) {
          errFn(base + "/options/" + optionIndex, "QBF013", "选项超过 " + LIMITS.optionLength + " 字");
        }
        var key = normalizeText(option);
        if (seen[key]) {
          errFn(base + "/options/" + optionIndex, "QBF014", "选项与 " + seen[key] + " 重复");
        } else {
          seen[key] = base + "/options/" + optionIndex;
        }
      });

      if (type === "single") {
        if (!isString(question.answer) || !LETTER_RE.test(question.answer)) {
          errFn(base + "/answer", "QBF015", "单选题 answer 必须是单个大写字母，如 \"B\"");
          return;
        }
        if (question.answer.charCodeAt(0) - 65 >= question.options.length) {
          errFn(base + "/answer", "QBF016", "答案字母 " + question.answer + " 超出选项范围（共 " + question.options.length + " 个选项）");
        }
        return;
      }

      if (!Array.isArray(question.answer) || question.answer.length === 0 || question.answer.length > LIMITS.options) {
        errFn(base + "/answer", "QBF015", "多选题 answer 必须是字母数组，如 [\"A\", \"C\"]");
        return;
      }
      var letters = Object.create(null);
      var sorted = true;
      question.answer.forEach(function (letter, letterIndex) {
        if (!isString(letter) || !LETTER_RE.test(letter)) {
          errFn(base + "/answer/" + letterIndex, "QBF015", "多选题答案必须是单个大写字母");
          return;
        }
        if (letter.charCodeAt(0) - 65 >= question.options.length) {
          errFn(base + "/answer/" + letterIndex, "QBF016", "答案字母 " + letter + " 超出选项范围（共 " + question.options.length + " 个选项）");
        }
        if (letters[letter]) {
          errFn(base + "/answer/" + letterIndex, "QBF017", "多选题答案重复：" + letter);
        } else {
          letters[letter] = true;
        }
        if (letterIndex > 0 && question.answer[letterIndex - 1] > letter) sorted = false;
      });
      if (!sorted && questionsSortedCheck(question.answer)) {
        warnFn(base + "/answer", "QBF023", "多选题答案建议按字母升序排列");
      }
    }

    function questionsSortedCheck(answer) {
      var valid = answer.filter(function (letter) {
        return isString(letter) && LETTER_RE.test(letter);
      });
      return valid.slice().sort().join("") !== valid.join("");
    }
  }

  /**
   * QBF → 播放器内部题库模型。
   * 校验失败时抛出 QBFError，errors 中带完整诊断。
   */
  function toBank(data) {
    var result = validate(data);
    if (!result.ok) {
      throw new QBFError("QBF 校验失败：" + result.errors[0].message, result.errors, result.warnings);
    }
    var meta = data.meta || {};
    var questions = data.questions.map(function (q) {
      var base = {
        id: q.id,
        type: q.type,
        stem: q.stem,
        options: null,
        answer: [],
        keywords: [],
        explanation: q.explanation || "",
        chapter: q.chapter || "",
        tags: Array.isArray(q.tags) ? q.tags.slice() : [],
        difficulty: q.difficulty || 2,
        score: q.points || 1,
        important: q.important === true,
        images: Array.isArray(q.images) ? q.images.map(function (item) {
          return {
            url: String(item.url || ""),
            ...(item.alt ? { alt: String(item.alt) } : {}),
            ...(item.caption ? { caption: String(item.caption) } : {})
          };
        }) : [],
        image: q.image || "",
        imageAlt: q.imageAlt || ""
      };
      if (q.type === "single") {
        base.options = q.options.slice();
        base.answer = [q.answer];
      } else if (q.type === "multiple") {
        base.options = q.options.slice();
        base.answer = q.answer.slice().sort();
      } else if (q.type === "judge") {
        base.options = ["正确", "错误"];
        base.answer = [q.answer ? "A" : "B"];
      } else if (q.type === "fill") {
        var blanks = Array.isArray(q.blanks) && q.blanks.length ? q.blanks : null;
        if (blanks) {
          base.answer = blanks[0].answers.slice();
          if (blanks.length > 1) {
            base.blanks = blanks.map(function (blank) {
              return {
                answers: blank.answers.slice(),
                ...(blank.label ? { label: blank.label } : {})
              };
            });
          }
        } else {
          base.answer = q.answer.slice();
        }
      } else if (q.type === "short") {
        base.answer = [q.answer];
        base.keywords = Array.isArray(q.keywords) ? q.keywords.slice() : [];
      }
      return base;
    });

    return {
      id: "qbf:" + data.id,
      meta: {
        title: meta.title,
        subject: meta.subject || "",
        description: meta.description || "",
        version: meta.version || "1.0",
        author: meta.author || "",
        language: meta.language || "zh-CN",
        license: meta.license || "",
        level: meta.level || "",
        source: meta.source || "",
        tags: Array.isArray(meta.tags) ? meta.tags.slice() : [],
        groups: Array.isArray(meta.groups)
          ? meta.groups.map(function (group) {
              return { title: group.title, chapters: group.chapters.slice() };
            })
          : []
      },
      questions: questions,
      qbf: { id: data.id, version: data.version, metaVersion: meta.version || "" }
    };
  }

  /** 播放器内部题库 → QBF（导出时使用，会自动做一次校验） */
  function fromBank(bank) {
    if (!bank || !Array.isArray(bank.questions) || !bank.questions.length) {
      throw new QBFError("导出的题库为空，无法转换为 QBF");
    }
    var meta = bank.meta || {};
    var id =
      bank.qbf && bank.qbf.id
        ? bank.qbf.id
        : "bank." +
          (slugify(meta.title) || "untitled") +
          "." +
          hashString(String(meta.title || "") + "|" + String(meta.subject || "")).slice(0, 6);

    var used = Object.create(null);
    var questions = bank.questions.map(function (q, index) {
      var qid = String(q.id || "").replace(/[^A-Za-z0-9._:-]/g, "");
      if (!qid || !/^[A-Za-z0-9]/.test(qid)) qid = "q" + pad3(index + 1);
      var baseId = qid;
      var n = 2;
      while (used[qid]) qid = baseId + "-" + n++;
      used[qid] = true;

      var out = { id: qid, type: q.type, stem: String(q.stem || "").trim() };
      if (out.type === "single") {
        out.options = (q.options || []).slice();
        out.answer = Array.isArray(q.answer) ? q.answer[0] : String(q.answer || "");
      } else if (out.type === "multiple") {
        out.options = (q.options || []).slice();
        out.answer = (Array.isArray(q.answer) ? q.answer : [q.answer]).slice().sort();
      } else if (out.type === "judge") {
        var raw = Array.isArray(q.answer) ? q.answer[0] : q.answer;
        out.answer = raw === true || raw === "A" || raw === "对" || raw === "正确";
      } else if (out.type === "fill") {
        var blankList = Array.isArray(q.blanks) && q.blanks.length ? q.blanks : null;
        if (blankList && blankList.length > 1) {
          out.blanks = blankList.map(function (blank) {
            var entry = {
              answers: (blank.answers || []).map(function (value) { return String(value); }).filter(Boolean)
            };
            if (blank.label) entry.label = String(blank.label);
            return entry;
          });
          out.answer = out.blanks[0].answers.slice();
        } else {
          out.answer = (Array.isArray(q.answer) ? q.answer : [q.answer]).filter(function (v) {
            return String(v || "").trim() !== "";
          });
        }
      } else if (out.type === "short") {
        out.answer = Array.isArray(q.answer) ? q.answer.join("\n") : String(q.answer || "");
        if (Array.isArray(q.keywords) && q.keywords.length) out.keywords = q.keywords.slice();
      } else {
        throw new QBFError("无法导出的题型：" + out.type + "（题目 " + qid + "）");
      }

      if (q.explanation) out.explanation = String(q.explanation);
      if (q.chapter) out.chapter = String(q.chapter);
      if (Array.isArray(q.tags) && q.tags.length) out.tags = q.tags.slice();
      if (q.difficulty) out.difficulty = q.difficulty;
      if (q.score && q.score !== 1) out.points = q.score;
      if (q.important === true) out.important = true;
      if (q.image) out.image = String(q.image);
      if (q.imageAlt) out.imageAlt = String(q.imageAlt);
      if (Array.isArray(q.images) && q.images.length) {
        out.images = q.images.map(function (item) {
          var entry = { url: String(item.url || "") };
          if (item.alt) entry.alt = String(item.alt);
          if (item.caption) entry.caption = String(item.caption);
          return entry;
        });
      }
      return out;
    });

    var data = {
      format: "qbf",
      version: VERSION,
      id: id,
      meta: { title: String(meta.title || "未命名题库").trim() },
      questions: questions
    };
    if (meta.subject) data.meta.subject = meta.subject;
    if (meta.language) data.meta.language = meta.language;
    if (meta.description) data.meta.description = meta.description;
    if (meta.author) data.meta.author = meta.author;
    if (meta.license) data.meta.license = meta.license;
    if (meta.version) data.meta.version = meta.version;
    if (meta.level) data.meta.level = meta.level;
    if (meta.source) data.meta.source = meta.source;
    if (Array.isArray(meta.tags) && meta.tags.length) data.meta.tags = meta.tags.slice();
    if (Array.isArray(meta.groups) && meta.groups.length) {
      data.meta.groups = meta.groups.map(function (group) {
        return { title: group.title, chapters: group.chapters.slice() };
      });
    }

    var check = validate(data);
    if (!check.ok) {
      throw new QBFError("题库无法转换为合法的 QBF：" + check.errors[0].message, check.errors, check.warnings);
    }
    return data;
  }

  /** 简单统计，便于 CLI / 导入报告 */
  function stats(data) {
    var result = { questions: 0, byType: {}, chapters: [], difficulties: {} };
    if (!data || !Array.isArray(data.questions)) return result;
    var chapters = Object.create(null);
    data.questions.forEach(function (q) {
      result.questions += 1;
      result.byType[q.type] = (result.byType[q.type] || 0) + 1;
      if (q.chapter) chapters[q.chapter] = true;
      if (q.difficulty) result.difficulties[q.difficulty] = (result.difficulties[q.difficulty] || 0) + 1;
    });
    result.chapters = Object.keys(chapters);
    return result;
  }

  return {
    VERSION: VERSION,
    TYPES: TYPES,
    TYPE_LABEL: TYPE_LABEL,
    LIMITS: LIMITS,
    QBFError: QBFError,
    detect: detect,
    validate: validate,
    toBank: toBank,
    fromBank: fromBank,
    normalizeText: normalizeText,
    stats: stats
  };
});
