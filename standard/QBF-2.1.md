# QBF 2.1 · Question Bank Format

> 一个**与播放器解耦**、**可被大模型稳定生成**、**可校验可导出**的题库标准。
> 播放器只要求「格式正确」，不关心题目从哪来；生成方（人 / 脚本 / 大模型）只要求输出符合本标准的 JSON。

- 状态：1.0（稳定）
- 文件扩展名：`.qbf.json`
- Media Type：`application/vnd.qbf+json`（建议）
- 编码：UTF-8，无 BOM
- JSON Schema：`standard/qbf-2.1.schema.json`
- 参考实现：`qbf.js`（校验 / 转换）、`tools/qbf-cli.js`（命令行）

---

## 1. 设计原则

1. **一种写法只做一件事**。单选就是 `single` + 字符串答案，多选就是 `multiple` + 数组答案，不需要猜测。
2. **类型必须显式**。1.0 不允许省略 `type` 让播放器推断——推断属于旧格式兼容层，不属于标准。
3. **ID 稳定**。题库与题目都有稳定 ID，换设备、重新生成、增量更新时练习记录才能对上。
4. **严格但可扩展**。字段固定、未知字段忽略；厂商数据放在 `extensions` 里。
5. **纯文本 + LaTeX**。题干、选项、解析都是纯文本（允许换行），数学公式用 `$...$` / `$$...$$` 或 `\(...\)` / `\[...\]` 表示；不含 HTML，避免脚本注入与模型乱写标签。
6. **可判题**。每种题型的判题规则在标准里写死，不同播放器给出一致结果。

## 2. 顶层结构

```json
{
  "format": "qbf",
  "version": "2.1",
  "id": "bank.networking.basics",
  "meta": {
    "title": "计算机网络基础",
    "subject": "计算机网络",
    "language": "zh-CN",
    "description": "OSI、链路层、网络层、传输层与应用层，共 27 题。",
    "author": "示例题库",
    "version": "1.0.0"
  },
  "questions": [
    {
      "id": "q001",
      "type": "single",
      "stem": "IPv4 地址的长度是多少位？",
      "options": ["32 位", "48 位", "64 位", "128 位"],
      "answer": "A",
      "explanation": "IPv4 为 32 位，IPv6 为 128 位。",
      "chapter": "网络层",
      "tags": ["IPv4"],
      "difficulty": 1
    }
  ]
}
```

| 顶层字段 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| `format` | 是 | string | 固定为 `"qbf"`，用于识别文件 |
| `version` | 是 | string | 格式版本：新题库写 `"2.0"`；播放器兼容 1.0 / 1.1 / 2.0 |
| `id` | 是 | string | 题库唯一标识，见 §3 |
| `meta` | 是 | object | 题库元信息，至少包含 `title` |
| `questions` | 是 | array | 题目数组，1–5000 道 |
| `extensions` | 否 | object | 厂商扩展数据，播放器可忽略 |

`$schema` 字段可选，仅用于编辑器提示，不参与识别。

### 2.1 `meta`

| 字段 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| `title` | 是 | string | 题库名称，1–120 字 |
| `subject` | 否 | string | 学科 / 分类，≤60 字 |
| `language` | 否 | string | BCP-47，如 `zh-CN`、`en`；默认 `zh-CN` |
| `description` | 否 | string | 一句话简介，≤1000 字 |
| `author` | 否 | string | 作者 / 生成者，≤120 字 |
| `license` | 否 | string | 版权或授权说明，≤120 字 |
| `version` | 否 | string | 题库内容版本，如 `1.2.0`（与格式版本无关） |
| `level` | 否 | string | 适用学段，如「高中」「考研」「入门」 |
| `source` | 否 | string | 题目来源，如教材名、URL |
| `createdAt` | 否 | string | `YYYY-MM-DD` |
| `updatedAt` | 否 | string | `YYYY-MM-DD` |
| `tags` | 否 | string[] | 题库级标签，≤20 个 |
| `groups` | 否 | array | 可选的子题库分组，元素为 `{ "title": "…", "chapters": ["…"] }`；不写则按 `chapter` 自动分组 |

## 3. 标识符（ID）

- **题库 ID**：`^[A-Za-z0-9][A-Za-z0-9._:-]{2,63}$`，建议使用反域名式，例如 `bank.grade8.math.ch01`。
- **题目 ID**：`^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$`，同一题库内必须唯一，建议 `q001`、`q002` 顺序编号。
- ID 一经发布不要修改。修改题干语义时应分配新 ID；只改解析、选项文字、难度时保留 ID，练习记录不会丢。
- 播放器应使用 `题库 ID + 题目 ID` 作为练习记录的键；这样同一份题库在手机、电脑、平板上可以通过备份文件对齐进度。

## 4. 题目公共字段

| 字段 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| `id` | 是 | string | 题目 ID，见 §3 |
| `type` | 是 | enum | `single` / `multiple` / `judge` / `fill` / `short` |
| `stem` | 是 | string | 题干，1–5000 字，允许 `\n` |
| `explanation` | 否 | string | 解析，≤5000 字 |
| `chapter` | 否 | string | 章节 / 知识点分组，≤80 字 |
| `tags` | 否 | string[] | 知识点标签，≤20 个，每个 ≤32 字 |
| `difficulty` | 否 | integer | 1（易）–5（难），默认 2；影响复习间隔的增长 |
| `points` | 否 | number | 分值，>0 且 ≤100，默认 1；仅记录 |
| `important` | 否 | boolean | 是否重点题，默认 `false`；只在为 `true` 时展示重点标记 |
| `source` | 否 | string | 单题来源，≤500 字 |
| `image` | 否 | string | 单张配图 URL、相对路径或 `data:image/...`，≤2048 字（1.0 兼容字段） |
| `imageAlt` | 否 | string | 配图替代文本，≤200 字（无障碍） |
| `images` | 否 | array | **1.1 新增**：最多 9 张插图；每项 `{url, alt?, caption?}`。题干、选项、解析还可用 Markdown 图片 |

文本中禁止 HTML 标签；需要换行时用 `\n`。

数学公式使用 LaTeX：行内 `$...$`，独立公式 `$$...$$`，也接受 `\(...\)` / `\[...\]`。公式仍属于纯文本字段，参考播放器用 KaTeX 渲染；不支持 LaTeX 的播放器可以原样显示。不要写 HTML、MathML 或 `<script>`。

文本字段支持一组安全 Markdown：`**加粗**`、`*斜体*`、`` `代码` ``、`~~删除线~~`、`[文字](https://...)`、行首 `- ` 列表和 `> ` 引用。HTML 标签仍然禁止；播放器会先转义 HTML，再渲染 Markdown 与 LaTeX。

### 4.1 标签层级与重点题

标准不新增重复字段，而是把「三级标签」映射到已有字段，播放器按同一套规则展示：

| 层级 | 含义 | 对应字段 | 展示规则 |
| --- | --- | --- | --- |
| 一级标签 | 题型 | `type` | 始终展示，如「单选题」「判断题」 |
| 二级标签 | 考察的知识方向 | `chapter` + `tags` | 始终展示；先章节、后知识点，去重，建议不超过 6 个 |
| 三级标签 | 是否重点题 | `important` | **仅当 `important: true` 时展示**「重点题」，否则完全不出现 |

约定：

- `chapter` 用稳定的章节名（如「传输层」），`tags` 用具体知识方向（如「TCP」「三次握手」），不要重复。
- 每个题 1–4 个二级标签即可；标签是筛选与薄弱点统计的依据，不要写成句子。
- `important` 只用于「老师指定 / 考纲重点 / 高频错题」，建议不超过题库的 20%，否则失去意义。
- 播放器应支持按重点题筛选；没有该字段的旧题库一律视为非重点题。

```json
{
  "id": "q020",
  "type": "single",
  "stem": "TCP 三次握手中，第二个报文段的标志位是？",
  "options": ["SYN=1，ACK=0", "SYN=1，ACK=1", "SYN=0，ACK=1", "FIN=1，ACK=0"],
  "answer": "B",
  "chapter": "传输层",
  "tags": ["TCP", "三次握手"],
  "important": true
}
```

### 4.2 子题库（分组）

题库可以按「子题库」组织，由题库文件决定分组方式：

- **默认**：每个 `chapter` 自动成为一个子题库；没有 `chapter` 的题归入「未分章」。
- **显式分组**：在 `meta.groups` 里用 `title` + `chapters` 把多个章节合并成一个子题库，例如：

```json
{
  "meta": {
    "title": "计算机网络基础",
    "groups": [
      { "title": "基础篇", "chapters": ["概述", "数据链路层"] },
      { "title": "协议篇", "chapters": ["网络层", "传输层", "应用层"] }
    ]
  }
}
```

- 每个章节只归入第一个匹配的分组；没有被任何分组覆盖的题进入「其他」。
- `groups` 里的章节名必须与题目的 `chapter` 一致（包括「未分章」）。
- 播放器可以在「总题库」和「子题库」之间切换：总题库按整库统计与练习，子题库只统计/练习当前分组。
- 不写 `groups` 时不需要任何额外字段，按章节自动分组即可。

## 5. 五种题型

### 5.1 单选题 `single`

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `options` | 是 | 2–10 个选项字符串，隐式编号 A、B、C…（最多 J） |
| `answer` | 是 | 单个大写字母，如 `"B"`，必须落在选项范围内 |

```json
{
  "id": "q001",
  "type": "single",
  "stem": "TCP 属于 OSI 的哪一层？",
  "options": ["应用层", "传输层", "网络层", "数据链路层"],
  "answer": "B"
}
```

**判题**：用户选择的字母集合与 `answer` 完全一致。

### 5.2 多选题 `multiple`

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `options` | 是 | 2–10 个选项 |
| `answer` | 是 | 字母数组，1–10 个，不能重复，建议按字母升序 |

```json
{
  "id": "q002",
  "type": "multiple",
  "stem": "TCP 提供的特性包括？",
  "options": ["面向连接", "可靠传输", "流量控制", "无连接"],
  "answer": ["A", "B", "C"]
}
```

**判题**：用户选择集合与答案集合完全相等才判对（不设部分分）。

### 5.3 判断题 `judge`

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `answer` | 是 | 布尔值：`true` 表示「正确」，`false` 表示「错误」 |

```json
{
  "id": "q003",
  "type": "judge",
  "stem": "UDP 提供可靠传输。",
  "answer": false,
  "explanation": "UDP 无连接、不保证可靠交付。"
}
```

**判题**：用户选择与 `answer` 相同即判对。
播放器自行决定按钮文案（中文默认「正确 / 错误」，英文可用 True / False），标准不规定展示语言。

### 5.4 填空题 `fill`

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `answer` | 单空必填 | 1–10 个**可接受答案**（不是多个空）。用户填出任一即判对 |
| `blanks` | 多空必填 | 1–10 个空；每个空有 `answers` 数组，可带 `label`。题干用 `{{1}}`、`{{2}}` 标记空 |

单空示例：

```json
{
  "id": "q004",
  "type": "fill",
  "stem": "子网掩码 255.255.255.0 对应的前缀长度是 ____ 位。",
  "answer": ["24", "/24", "24 位"]
}
```

多空示例：

```json
{
  "id": "q005",
  "type": "fill",
  "stem": "192.168.1.10/24 的网络地址是 {{1}}，广播地址是 {{2}}。",
  "blanks": [
    { "answers": ["192.168.1.0"], "label": "网络地址" },
    { "answers": ["192.168.1.255"], "label": "广播地址" }
  ]
}
```

**判题**：每个空都要匹配该空的任一可接受答案；全部正确才算对。单空仍用 `answer`；多空使用 `blanks`，`answer` 可省略。若有 `blanks`，播放器忽略 `answer`。

### 5.5 简答题 `short`

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `answer` | 是 | 参考答案文本，1–10000 字 |
| `keywords` | 否 | 关键词数组，≤20 个，每个 ≤40 字；仅用于提示命中，不自动判分 |

```json
{
  "id": "q005",
  "type": "short",
  "stem": "简述 TCP 三次握手的过程。",
  "answer": "客户端发送 SYN；服务器回复 SYN+ACK；客户端再回复 ACK，用于同步序号并确认双方收发能力。",
  "keywords": ["SYN", "ACK", "序号"],
  "difficulty": 3
}
```

**判题**：播放器展示参考答案，由学习者自评「答对 / 答错」；关键词命中比例可作为提示。
标准不允许自动判分，避免不同模型对语义的误判。

### 5.6 插图与图片题

QBF 2.1 支持两种插图写法：

1. **题目级插图**：`images: [{ "url": "https://...", "alt": "拓扑图", "caption": "图 1" }]`，最多 9 张；旧的单张 `image` / `imageAlt` 仍兼容。
2. **文本内插图**：题干、选项、答案、解析支持安全 Markdown 图片：

```markdown
![网络拓扑](https://example.com/topology.png)
```

图片 URL 只允许 `https:`、`http:`、`data:image/` 或相对路径；禁止 `javascript:`、`vbscript:`、`file:`。图片题仍然必须提供文字题干和可判题答案，不能只放一张图。

### 5.7 音频、视频与自由组合

QBF 2.1 允许在**任意文本字段**中自由组合文字、Markdown、LaTeX、图片、音频和视频。使用内联媒体指令：

```text
{{media:image|https://example.com/a.png|图片说明}}
{{media:audio|https://example.com/listen.mp3|听力材料}}
{{media:video|https://example.com/watch.mp4|视频讲解}}
```

- 可以出现在题干、选项、答案、解析和简答题参考答案中，顺序完全自由。
- 指令可以与 `**加粗**`、LaTeX、普通文字混排；同一题可放多个媒体。
- `{{media:image|URL|说明}}` 是图片；`{{media:audio|URL|标题}}` 是音频播放器；`{{media:video|URL|标题}}` 是视频播放器。
- 旧版 `{{image:URL|说明}}`、`{{audio:URL|标题}}`、`{{video:URL|标题}}` 已移除；只接受 `{{media:...}}`，旧写法会校验失败（QBF034）。
- URL 支持 `http:`、`https:`、`data:image/`、`data:audio/`、`data:video/` 和相对路径；禁止 `javascript:`、`vbscript:`、`file:`。
- 媒体文件名和标题不是判题依据；判题仍只看答案字段。
- QBF 1.x 的 `image` / `imageAlt` / `images` 仅用于读取旧题库；QBF 2.1 新题库请使用 `{{media:...}}` 内联媒体。

## 6. 文本归一化与判题

填空题与关键词匹配统一使用以下归一化，参考实现见 `qbf.js` 的 `normalizeText`：

1. Unicode NFKC 归一化（全角字母数字、全角标点转半角）；
2. 全部转小写；
3. 删除所有空白字符（空格、制表、换行、全角空格）；
4. 删除标点：`。，、；：,.;:!?！？"'“”‘’（）()【】[]…—-_·`

示例：`ＴＣＰ `、`tcp`、`TCP。` 归一化后都是 `tcp`；`24 位` 与 `24位` 相同，但 `24` 与 `24位` 不同（题库应把两种写法都放进 `answer`）。

选择题不做文本归一化，直接比较字母集合。

## 7. 校验与错误码

命令行：

```bash
node tools/qbf-cli.js validate 题库.qbf.json
```

退出码：`0` 通过；`1` 有错误；`2` 文件 / 参数错误。
每条诊断包含 `path`（JSON 指针）、`code`、`message`，便于直接回传给大模型修复。

| 错误码 | 含义 |
| --- | --- |
| QBF001 | 题库不是一个 JSON 对象 |
| QBF002 | `format` 缺失或不是 `"qbf"` |
| QBF003 | `version` 缺失或主版本不是 1 |
| QBF004 | 题库 `id` 缺失或不符合格式 |
| QBF005 | `meta` 缺失或不是对象 |
| QBF006 | `meta.title` 缺失或为空 |
| QBF007 | `questions` 不是数组或为空 |
| QBF008 | 某道题不是对象 |
| QBF009 | 题目 `id` 缺失或不符合格式 |
| QBF010 | 题目 `id` 重复 |
| QBF011 | `type` 缺失或不是五种题型之一 |
| QBF012 | `stem` 缺失、为空或过长 |
| QBF013 | 选择题 `options` 缺失、数量不在 2–10 或存在空选项 |
| QBF014 | 选项文本重复（错误） |
| QBF015 | 答案类型 / 格式不符合题型 |
| QBF016 | 答案字母超出选项范围 |
| QBF017 | 多选题答案重复 |
| QBF018 | 判断题答案不是布尔值 |
| QBF019 | 填空题没有有效答案 |
| QBF020 | 1.0 未定义的字段（警告，播放器忽略） |
| QBF021 | `difficulty` 不在 1–5（错误） |
| QBF022 | `tags` / `keywords` / 题库标签超量或超长（错误） |
| QBF023 | 多选题答案未按字母升序（警告） |
| QBF024 | 题干重复（警告） |
| QBF025 | `image` 含 `javascript:` 等危险协议（错误）或无法识别的协议（警告） |
| QBF032 | `images` 不是数组、超过 9 张，或某张图缺少 URL / URL 危险 |
| QBF033 | 内联媒体指令使用危险协议、空 URL 或过长 URL |
| QBF034 | 使用了已移除的旧媒体语法（{{audio:...}} 等） |
| QBF026 | `points` 超出范围（错误） |
| QBF027 | `chapter` / `explanation` / `source` 超长（错误） |
| QBF028 | `important` 不是布尔值（错误） |
| QBF029 | `meta.groups` 结构错误（错误） |

错误是致命问题，必须修复；警告不影响导入，但建议处理。

> `qbf-2.1.schema.json` 采用严格模式（题目不允许未声明字段），适合编辑器和外部校验；
> 参考实现 `qbf.js` 对 1.x 的未知字段只给警告，以便旧播放器向后兼容。两者对「错误 / 警告」的划分以本节表格为准。

## 8. 版本与兼容

- `version` 形如 `1.x`；1.x 内新增字段属于**向后兼容**变更：旧播放器应忽略未知字段（可提示警告）。
- 主版本号变化表示不兼容，播放器应明确提示「需要更新」。
- 生成方应显式写 `version`，不要依赖默认值。

## 9. 与旧版题库的关系

播放器同时兼容旧版「宽松 JSON / CSV」，但旧格式不是标准：

| | 旧版 JSON | QBF 2.1 |
| --- | --- | --- |
| 题型 | 可省略、自动推断 | 必须显式 |
| 判断题答案 | `"对"` / `true` / `"A"` 都行 | 布尔值 |
| 题目 ID | 可选，缺失时按题干哈希 | 必须、唯一 |
| 题库 ID | 标题 + 学科哈希 | 显式声明 |
| 未知字段 | 忽略 | 警告 |
| 校验 | 导入时尽力修复 | 严格校验 + 错误码 |

迁移：

```bash
node tools/qbf-cli.js convert 旧题库.json --to qbf -o 新题库.qbf.json
```

## 10. 让大模型生成题库

推荐流程（生成 → 校验 → 修复，最多 3 轮）：

1. 把 `standard/llm-prompt.md` 的系统提示词和 `qbf-2.1.schema.json` 一起给模型；
2. 模型只输出**一个 JSON 对象**，不加 Markdown 代码围栏、不加解释；
3. 保存为 `xxx.qbf.json`，运行 `node tools/qbf-cli.js validate xxx.qbf.json`；
4. 若有错误，把诊断列表原样回传，让模型只修复对应字段；
5. 校验通过后导入播放器，或 `pack` 成单文件分发。

提示词已经内置：字段表、五种题型模板、ID 编号规则、常见错误自查清单。

## 11. 安全与内容

- 文本字段一律按纯文本渲染，播放器必须转义 `<` `>` `&` 等字符，禁止把题库内容当 HTML 插入。
- LaTeX 只在识别到 `$...$`、`$$...$$`、`\(...\)`、`\[...\]` 后交给公式渲染器；公式外的文本仍必须转义。
- `image` / `images` 只允许 `https:`、`http:`、`data:image/` 或相对路径；禁止 `javascript:`、`vbscript:`、`file:` 等协议。Markdown 图片遵循同一规则。
- 题库可能包含第三方内容，分发前请确认版权与授权，并在 `meta.license` / `meta.source` 中注明。

## 12. 最小示例

```json
{
  "format": "qbf",
  "version": "2.1",
  "id": "bank.demo.minimal",
  "meta": { "title": "最小题库" },
  "questions": [
    {
      "id": "q001",
      "type": "single",
      "stem": "1 + 1 = ?",
      "options": ["1", "2", "3"],
      "answer": "B"
    }
  ]
}
```

更多示例：

- `standard/examples/minimal.qbf.json`
- `standard/examples/networking.qbf.json`（27 题，五种题型齐全）
- `standard/examples/general-knowledge.qbf.json`（12 道判断题）
