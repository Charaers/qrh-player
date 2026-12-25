# QRH · Quick Review Helper

**简体中文** | [English](README.en.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**在线试用**：<https://charaers.github.io/qrh-player/> · [GitHub Releases](https://github.com/Charaers/qrh-player/releases)

> 当前主站为 **3.1 Beta（Pre-release）**。**3.0 仍是最新稳定版**，3.1 Beta 不会成为 latest。

**QRH（Quick Review Helper）是一个可导入自定义题库的本地刷题工具。** 把 QBF / JSON / CSV 题库拖进来，就能按章节、题型、知识点练习，自动整理错题、安排复习并统计掌握度；支持浏览器、离线 PWA 和 Android APK，数据只保存在本机。

QRH 同时提供 **QBF 2.1（Question Bank Format）** 开放题库标准：题库可以由大模型、脚本或题库作者批量生成，播放器只负责导入、判题、复习与统计，换播放器、换生成工具、换设备都不用改题库。

![首页](_preview/home.png)

## 30 秒上手

1. 双击 `index.html`（Chrome / Edge / Firefox，无需安装）
2. 点「看看示例题库」，或把 `.qbf.json` / `.json` / `.csv` 拖进页面
3. 选一种练习方式开始；错题自动进错题本，到期题目进入「今日复习」

> 快捷入口：`index.html?demo=1` 载入示例题库；`index.html?demo=1&practice=1` 直接开始随机练习。

> 版本更新记录见 [CHANGELOG.md](CHANGELOG.md)。

## 使用形态

| 形态 | 怎么用 | 状态 |
| --- | --- | --- |
| 浏览器 / 单文件 | 双击 `index.html`，或 `dist/*-单文件版.html` | ✅ |
| PWA | 部署到 HTTPS 静态托管 → 手机「添加到主屏幕」 | ✅ |
| Android APK | 直接安装 [`dist/QRH-3.0.apk`](dist/QRH-3.0.apk)（最新稳定版，含 QBF 2.1 媒体、设置页、中英文） | ✅ 稳定 |
| 3.1 Beta | [v3.1-beta Release](https://github.com/Charaers/qrh-player/releases/tag/v3.1-beta)（pre-release，含高级智能） | 🧪 Pre-release |
| iOS IPA | GitHub Actions 可生成未签名 IPA；可安装 IPA 仍需 Apple 签名 | 🟡 未签名可用，签名需开发者账号 |

APK 是 **debug 签名**，可直接侧载自用；重新构建：

```powershell
powershell -ExecutionPolicy Bypass -File tools/build-apk.ps1
```

需要 JDK 17/21 和 Android SDK（`platforms;android-34`、`build-tools;34.0.0`），脚本会调用 `aapt2 / javac / d8 / zipalign / apksigner`，不依赖 Gradle 或 Android Studio。

**iOS 说明**：本机 Windows 无法直接构建 IPA；仓库已提供 `.github/workflows/ios.yml`，可在 GitHub Actions 的 macOS runner 上生成**未签名 IPA**。真正可安装的 IPA 仍需要 Apple 开发者证书 / Provisioning Profile 签名；未签名 IPA 可用 AltStore / Sideloadly 等工具重签，或仅用于具备相应安装条件的设备。iPhone 上也可以先用 PWA（Safari「添加到主屏幕」）。

## PWA（手机安装到桌面）

PWA 资源已生成在 `dist/pwa/`（3.1 Beta），压缩包为 [`dist/QRH-3.1-beta-PWA.zip`](dist/QRH-3.1-beta-PWA.zip)（约 2223 KB，含 PDF.js / KaTeX）；3.0 稳定版 PWA 在 `dist/pwa-3.0/`：

- **部署**：把 `dist/pwa` 整个目录上传到任意 HTTPS 静态托管即可，例如 Netlify Drop（直接拖文件夹）、GitHub Pages、Vercel、Cloudflare Pages；稳定版用 `dist/pwa-3.0`。
- **本地预览**：`node tools/serve.js 8080 --dir dist/pwa`（只有 `localhost` 能注册 Service Worker；局域网 http 不行）；稳定版用 `dist/pwa-3.0`。
- **安装**：iPhone Safari → 分享 → 「添加到主屏幕」；Android Chrome → 菜单 → 「安装应用 / 添加到主屏幕」。
- **离线**：首次打开后 Service Worker 会缓存全部资源，之后断网也能刷题。
- 生成/更新：`node tools/build-pwa.js`，缓存版本号在 `sw.js` 的 `CACHE` 常量。

## AI 生成题库（DeepSeek / 任意 OpenAI 兼容 API）

Android 版会通过原生 HTTP 桥调用你配置的 API，避开 WebView CORS；支持 https 和 http（http 明文需自行确认网络环境安全）。Android 的文件选择器固定为任意类型，添加文件夹使用系统目录选择器并递归读取多层文件夹。

播放器「＋ 导入题库」底部新增 AI 区：

- **下载题库规则一键包**：[题库规则一键包.md](题库规则一键包.md)（约 24 KB，单文件，直接上传给大模型）
- **去 DeepSeek 生成**：自动打开 `https://chat.deepseek.com/?q=...` 并预填生成指令，同时把指令复制到剪贴板兜底；受浏览器安全限制，一键包与资料仍需手动上传
- **资料适配技能**：内置一套面向所有资料类型（题库、试卷、教材、笔记、PPT、表格、JSON/CSV、PDF、扫描件、图片、音频转写、视频转写、压缩包、混合资料）的 AI 规则，含答案键对齐、题型保真/映射、材料题拆子题、题干选项规范化、章节来源和全量覆盖要求；检测到独立的答案/解析文件时，自动改为一次性发送全部资料，避免拆分后答案对不上。
- **云端解析（默认）**：JSON、PDF、Word、PPT、Excel、EPUB、纯文本等通过 DeepSeek Files API 直接上传，作为云端附件交给 AI；图片作为视觉输入，音视频转写/抽帧，压缩包本地解压。云端模式不受本地 20 万字上限限制。
- **结构化 JSON 直读**：遇到 QBF、旧版 `questions` JSON，或紧凑 `{course,count,q:[{qid,t,o:[{k,v}],a,chapter}]}` JSON 时，自动全部转换导入，跳过 AI 重写，避免 1600+ 题被单次输出上限截断。
- **用 API 生成**：在 QRH 内填写服务商、Base URL、模型和 API Key，上传任意文件 / 整个文件夹资料（支持 RAR / 7z 解压、视频帧与音频转写；大批量按题号分批，避免截断）（文本、PDF、Word、PPT、Excel、EPUB、ZIP、图片、音频等；选择 DeepSeek 时音频自动调用 ASR 转写），自动检测题量、生成 QBF、校验、修复并导入；支持 DeepSeek、OpenAI、通义千问、Moonshot、OpenRouter、Ollama 等 OpenAI 兼容接口
- **复制规则包**：把完整 Markdown 复制到剪贴板，适合直接粘贴到任意模型

API Key 只保存在本机，可选记住；不会写进备份。完整配置、支持的文件和常见错误见 [standard/ai-api.md](standard/ai-api.md)。

一键包把「只输出 JSON」设为最高优先级：明确禁止开场白、结束语、Markdown 代码块、标题、列表、表格、多个 JSON、注释、省略号和占位符，并在文末再次强调「首字符 `{`、末字符 `}`」。播放器导入时也会自动从说明文字 / 代码块中提取 JSON，并提示「建议让模型只输出 JSON」。

一键包内容：QBF 2.1 字段规范、五种题型、判题规则、ID/标签/重点题约定、资料处理原则、自检清单、完整示例，以及机器可读 Schema。老师只需把「一键包 + 教材 / 试卷 / 笔记」一起上传，模型就会输出可导入的 QBF JSON。

源文件：[standard/llm-kit.md](standard/llm-kit.md)；生成脚本：`node tools/build-llm-kit.js`。

## 内置教程

软件内各处都有 **?** 按钮：

- 顶部「? 教程」：首页、练习方式、学习概览的完整说明
- 导入、AI 生成、做题、答题卡、浏览题库、笔记、标签组、报告、题目编辑、备份等界面都有对应的 ? 教程
- AI 弹窗里的「API Key 怎么获取？」提供 DeepSeek / OpenAI / 通义千问 / Moonshot / OpenRouter / Ollama 的控制台入口、Base URL 和模型示例
- 高级智能弹窗的 ? 教程：授权、数据范围、手动分析和计划开始

## 设置页

主界面右上角 **⚙ 设置**：

- 中英文切换
- 学习概览跟随筛选
- 练习计时开关
- 单选题答对后自动进入下一题开关
- 高级智能（仅 3.1 Beta）
- 备份 / 恢复 / 重置练习记录
- 版本、题库标准 QBF 2.1、格式说明

## 高级智能（Beta）

高级智能只出现在 **3.1 Beta 的 pre-release** 中；3.0 稳定版不包含，默认关闭。

- **总开关默认关闭**：关闭时不会发送任何数据、不会调用 API，练习判题、错题本、掌握度、智能组题与 3.0 一致
- **明确授权页**：开启前必须阅读数据范围、第三方 API、费用和版权提示，并勾选同意
- **细分开关**：错因诊断、学习计划、练习后自动分析，以及题干 / 选项 / 正确答案 / 解析 / 笔记的数据范围
- **手动约束**：AI 只给建议；必须手动点「分析并生成计划」和「开始 AI 计划」；不会自动改判题、掌握度、错题本或题库
- **生成方式**：默认「按文件逐个读取」，多文件时显示「第 X/N 个文件（剩余 Y 个）」进度；可切换为 DeepSeek「一次性发送全部文件」，失败会直接提示。
- **严格保留原题型**：固定规则，不提供关闭开关；禁止把选择题/判断题/填空题改成简答题，整批简答化或题型与选项冲突会阻止导入。
- **章节模式**：可选「AI 智能分配」或「严格按源文件」。「AI 智能分配」把文件树、全部文件名、每文件显式大纲、每题来源和题干交给 AI 分类，主观题按内容分配；「严格按源文件」不跨章移动题目，按文件/文件夹保留章节，并逐文件校验源题量：多出先去重再截断，不足则中止导入。分类结果异常自动重试一次。
- **调用上限**：每次最多分析 5–50 题，每天最多 1–10 次；结果缓存，关闭开关后不再请求。设置里可开启「解除全部调用上限」（默认关闭），解除每日次数、单次题数和每题追问限制，可能产生更高 API 费用
- **单题问问 AI**：开启高级智能并授权后，答完题可在下方直接问 AI；AI 只解释本题，不修改判题或掌握度
- **第二阶段能力**：AI 错因分析 + 个性化学习计划；暂不自动生成变式题
- **API Key**：只保存在本机；可留空使用已记住的 Key，临时 Key 不写入状态或备份

关闭总开关时，除设置页新增的入口外，原有使用流程和 3.0 保持一致。

## API 自动导入

除了拖文件和粘贴，QRH 还可以直接从一个返回 QBF / JSON / CSV 的 HTTP(S) 地址导入：

- 导入弹窗 →「从 API / URL 自动导入」，填地址即可
- 打开页面自动导入：`index.html?import=<URL 编码后的地址>`，可再加 `practice=1` 直接开始练习
- 页面内调用：`window.QRH.importBank(data, { force: true })` 或 `window.QRH.importFromUrl(url)`
- 需要自己提供接口时，可用仓库内的零依赖服务：

```bash
node tools/qbf-api-server.js --port 8787 --data ./data/banks --token my-secret
```

它提供 `POST /api/banks` 保存 QBF，并返回可直接交给 QRH 的 `importUrl`。完整接口、CORS、token 和自动化示例见 [standard/api.md](standard/api.md)。

## 题库标准 QBF 2.1

QBF = **Q**uestion **B**ank **F**ormat，专为「播放器与题库分离」「大模型可稳定生成」设计：

- 类型显式（`single / multiple / judge / fill / short`），不靠推断
- 题库与题目都有**稳定 ID**，换设备、增量更新时练习记录能对上
- 判断题答案是布尔值、多选是数组、填空是可接受答案数组——每种题型只有一种写法
- 三级标签：`type`（题型）→ `chapter` + `tags`（知识方向）→ `important`（重点题，默认 false，仅 true 时显示）
- 子题库：默认按 `chapter` 自动分组，`meta.groups` 可用 `{title, chapters}` 跨章节合并；播放器可在总题库/子题库间切换，并支持多选子题库 / 多选章节
- 严格校验 + 错误码（`QBF001` 起），错误带 JSON 路径，可直接回传给模型修复
- 多空填空：`blanks` 数组 + 题干 `{{1}}` / `{{2}}` 标记，逐空判题
- 插图与音视频：`images`（最多 9 张，含 `alt` / `caption`）与 `image` 兼容字段；文本内支持 Markdown 图片和 `{{media:image|URL|说明}}`、`{{media:audio|URL|标题}}`、`{{media:video|URL|标题}}` 内联媒体，可与文字 / 公式自由组合
- 文本字段支持安全 Markdown（加粗、斜体、代码、链接、列表）与 LaTeX，禁止 HTML；未知字段只警告，1.x 向后兼容

最小示例：

```json
{
  "format": "qbf",
  "version": "2.0",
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

| 资料 | 位置 |
| --- | --- |
| 标准正文 | [standard/QBF-2.1.md](standard/QBF-2.1.md) |
| JSON Schema | [standard/qbf-2.1.schema.json](standard/qbf-2.1.schema.json) |
| 大模型提示词 | [standard/llm-prompt.md](standard/llm-prompt.md) |
| 示例题库 | [standard/examples/](standard/examples/) |

### 生成 → 校验 → 修复

```bash
# 1. 把大模型输出保存为 bank.qbf.json
node tools/qbf-cli.js validate bank.qbf.json

# 2. 有错就回传错误列表让模型只修对应字段，再校验一次

# 3. 打包成单文件，发给学生
node tools/qbf-cli.js pack bank.qbf.json -o dist/我的题库.html
```

其他命令：

```bash
node tools/qbf-cli.js stats bank.qbf.json          # 题型 / 章节 / 难度统计
node tools/qbf-cli.js convert 旧题库.json --to qbf -o 新题库.qbf.json
node tools/qbf-cli.js convert bank.qbf.json --to legacy -o 旧格式.json
```

## 播放器功能

- **五种题型**：单选、多选、判断、填空（支持单空和多空）、简答（简答对照参考答案自评，提示关键词命中）。
- **点击即答**：单选题和判断题点击选项立即判题，不需要再点「提交答案」；多选、填空、简答仍保留提交按钮。
- **直接记笔记**：答题后答案下方就是可编辑笔记框，输入自动保存；可全屏编辑。
- **自动下一题**：设置里可开启「单选题答对后自动进入下一题」。
- **题型筛选**：单选 / 多选 / 判断 / 填空 / 简答独立开关，默认全选，至少保留一种；题型数量实时显示，练习与智能推荐随选择收窄。
- **智能练习**：按「错题 > 到期复习 > 薄弱 > 学习中 > 生题 > 熟题」的优先级自动组题，重点题加权，默认 20 题；首页有掌握度分布与一键入口。
- **掌握度标记**：生题 → 薄弱 / 学习中 → 熟题（答对 ≥2 次、正确率 ≥70%）→ 掌握（答对 ≥4 次、连续 ≥3 次、正确率 ≥80%，且不在错题本）；答错立刻回到薄弱，题目右上角实时显示，升降级有提示。
- **三级标签**：一级题型（自动）→ 二级知识点（`chapter` + `tags`）→ 三级重点题（`important`，仅重点题显示）；首页支持「只看重点题」筛选。
- **子题库**：默认按 `chapter` 自动分组，也可用 `meta.groups` 跨章节自定义；首页可切换「总题库 / 子题库」，子题库与章节都支持多选，练习范围取并集，至少保留一项。
- **导入**：QBF 2.1、旧版 JSON、CSV / TSV（Excel 复制粘贴）、拖拽、多选文件、API / URL 自动导入；兼容 UTF-8 与 GBK。
- **AI 生成题库**：一键下载 QBF 规则包、复制规则包、跳转 DeepSeek 并预填严格 JSON 指令；也可在软件内配置任意 OpenAI 兼容 API，上传任意文件 / 整个文件夹资料（支持 RAR / 7z 解压、视频帧与音频转写；大批量按题号分批，避免截断）（文本、PDF、Word、PPT、Excel、EPUB、ZIP、图片、音频等；选择 DeepSeek 时音频自动调用 ASR 转写）后自动生成、校验、修复并导入。规则包强约束「首字符 `{`、末字符 `}`」，导入器可自动提取被文字/代码块包裹的 JSON。
- **七种模式**：智能、顺序、随机、错题重练、今日复习、收藏题、只练新题；支持章节 / 知识点 / 掌握度筛选与每轮题量。
- **记忆曲线**：答对后 1 天 → 3 天 → 按难度递增（简化 SM-2）；答错当天重现并进错题本，连续答对两次自动移出。
- **统计**：总正确率、分章节正确率、薄弱知识点、掌握度分布、今日练习量、连续打卡。
- **导出**：按 QBF 2.1 导出题库（可给任意兼容播放器），导出全部备份、从备份恢复。
- **界面**：桌面 / 手机自适应、深色模式、键盘快捷键（`A–D` / `1–9` 选择，`Enter` 提交，`←` `→` 切换，`S` 收藏）。
- **插图与音视频题**：QBF 2.1 支持 `images` 多插图、`image` 兼容字段、Markdown 图片，以及题干 / 选项 / 解析里的 `{{media:audio|URL|标题}}`、`{{media:video|URL|标题}}` 内联媒体；播放器支持音频 / 视频控件、图注，编辑器可填写单图和多图。
- **题库内富文本**：题干、选项、答案、解析和笔记支持安全 Markdown（加粗、斜体、行内代码、链接、列表、引用），HTML 仍被禁止。
- **LaTeX 公式**：题干、选项、答案、解析和笔记支持 `$...$`、`$$...$$`、`\(...\)`、`\[...\]`，用 KaTeX 渲染；公式外文本仍按纯文本转义。
- **中英文切换**：设置页切换中英文，语言随备份保存；题干、选项等题库内容保持原文。
- **高级智能（Beta）**：仅 3.1 Beta 提供；设置页总开关默认关闭，开启需授权，必须手动开始计划，不自动改判题或掌握度；答完题可「问问 AI」。
- **版本页脚**：PWA / 单文件 / Android 下滑到底部显示 `QRH 3.0` 或 `QRH 3.1 Beta` 及运行形态；Android 版隐藏键盘快捷键提示。

## 目录结构

```
qrh/
├─ index.html                  # 播放器入口
├─ styles.css                  # 样式（浅色 / 深色 / 移动端）
├─ core.js                     # 核心逻辑：解析、判题、记忆曲线、掌握度、智能选题、统计
├─ qbf.js                      # QBF 2.1 参考实现：校验 / 转换 / 导出
├─ llm-kit.js                  # 内联的题库规则一键包（生成）
├─ 题库规则一键包.md             # 可直接上传给 DeepSeek 的单文件规则包
├─ app.js                      # 界面逻辑
├─ samples.js                  # 内联示例题库（生成）
├─ manifest.webmanifest        # PWA 清单
├─ sw.js                       # PWA Service Worker
├─ icons/                      # PWA / App 图标
├─ vendor/                     # KaTeX / PDF.js / fflate（本地离线）
├─ standard/                   # QBF 2.1 规范、Schema、提示词、示例
├─ 示例题库/                    # 示例题库源文件（旧版 JSON）
├─ tools/
│  ├─ qbf-cli.js               # 命令行：validate / convert / stats / pack
│  ├─ qbf-api-server.js        # 可选：接收 QBF 的本地 API 服务
│  ├─ standalone.js            # 单文件打包
│  ├─ build-samples.js         # 生成 samples.js、CSV 模板、QBF 示例
│  ├─ build-llm-kit.js         # 生成题库规则一键包与 llm-kit.js
│  ├─ build-mobile.js          # 组装 mobile/www（可预置题库）
│  ├─ build-pwa.js             # 组装可部署的 PWA 目录 dist/pwa
│  ├─ build-apk.ps1            # 无 Gradle 构建 Android APK
│  ├─ make-icons.py            # 生成图标
│  └─ serve.js                 # 本地静态服务器（PWA 预览）
├─ mobile/
│  ├─ android-shell/           # 原生 WebView 壳（Manifest / Java / 图标）
│  ├─ capacitor.config.json    # Capacitor 配置（可选方案）
│  └─ README.md                # APK / IPA 构建指南
├─ dist/                       # 预构建：APK + 单文件版
└─ tests/                      # 单测 + 无头浏览器测试
```

## 数据与隐私

- 全部数据保存在浏览器 `localStorage`（键 `qrh.state.v1`），不发起任何网络请求、不上传。
- 高级智能默认关闭；只有开启并完成授权、手动分析时，才会把所选数据发送到你配置的第三方 API。
- 题库文件不含练习记录，可以安全分享。
- 清理浏览器数据 / 卸载 App 会丢失记录；换设备前用「备份全部数据」导出 JSON。
- 多设备同步 = QBF 题库文件 + 备份文件手动同步；后续可接对象存储做自动同步。

## 开发者

```bash
node tests/core.test.js     # 核心逻辑单测
node tests/qbf.test.js      # QBF 标准与参考实现单测
node tests/api-server.test.js # QBF API 服务单测
node tests/ui-smoke.js      # 无头浏览器：导入、判题、PWA、单文件版（需 Chrome/Edge）
node tools/build-samples.js # 重新生成 samples.js / QBF 示例 / CSV 模板
node tools/build-llm-kit.js # 重新生成 题库规则一键包.md / llm-kit.js
node tools/build-pwa.js     # 生成可部署的 PWA 目录 dist/pwa

# Android APK（需要 JDK 17/21 + Android SDK 34，详见 mobile/README.md）
powershell -ExecutionPolicy Bypass -File tools/build-apk.ps1
```

- `qbf.js`、`core.js` 都是零依赖 UMD：浏览器挂到 `window.QBF` / `window.QuizCore`，Node 里可直接 `require`。
- `tests/ui-smoke.js` 通过 Chrome DevTools Protocol 模拟点击、键盘与下载，并把关键界面截图写入 `_preview/`。
- 只改根目录的播放器文件；`mobile/www` 由 `tools/build-mobile.js` 生成，不要手改。
- APK 由 `mobile/android-shell` 的原生 WebView 壳 + `dist/*-单文件版.html` 组装；可改 `AndroidManifest.xml` 里的包名、版本号和图标。

## 已知限制 / 继续做

- 已支持多空填空、LaTeX 公式和安全 Markdown 富文本；暂不支持原始 HTML、公式编辑器可视化拖拽。
- 高级智能 Beta 只做错因诊断和学习计划，不自动生成变式题；需要联网和第三方 API，离线不可用。
- 无账号与云同步；PWA 需要 HTTPS 才能安装到手机桌面。
- 未内置模拟考试（计时 / 组卷 / 交卷统计），可作为下一个功能。
- 可以继续接：大模型自动出题与解析、OCR 导入、Word / Excel 直接导入、班级 / 家长报告、Filesystem 自动备份。

## 题库与内容版权

- 仓库内的示例题库仅用于功能演示，题目内容版权归各自来源所有。
- 使用或再分发第三方题库时，请遵守原内容的授权，并在 QBF 的 `meta.source` / `meta.license` 中注明来源。

## 历史版本

<details>
<summary>展开查看 2.9 / 2.8 旧版和旧 QBF 协议</summary>

- [2.8.0](https://github.com/Charaers/qrh-player/releases/tag/v2.8.0)：旧稳定版
- [2.9.0 Beta](https://github.com/Charaers/qrh-player/releases/tag/v2.9.0-beta)：高级智能早期测试版
- 旧题库协议：[QBF 2.0](standard/QBF-2.0.md)、[QBF 1.1](standard/QBF-1.1.md)、[QBF 1.0](standard/QBF-1.0.md)

</details>

## License

QRH 代码采用 **MIT License**，版权声明为 `Copyright (c) 2026 QRH contributors`，完整条款见 [LICENSE](LICENSE)。MIT 仅覆盖 QRH 代码，不覆盖第三方题库内容。

内置的 KaTeX、PDF.js、fflate 仍归各自作者所有，许可证与版本见 [THIRD-PARTY.md](THIRD-PARTY.md)。