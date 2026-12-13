# QRH · Quick Review Helper

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**在线试用**：<https://charaers.github.io/qrh-player/> · [GitHub Releases](https://github.com/Charaers/qrh-player/releases)

**题库标准（QBF 1.0）+ 独立播放器**：题库可以被大模型、脚本或老师批量生成，播放器只负责导入、判题、复习与统计。两边通过一份严格、可校验、可导出的 JSON 标准解耦——换播放器、换生成工具、换设备，题库都不用改。

![首页](_preview/home.png)

## 2.2 新增（更名 QRH · Quick Review Helper）

- 项目、界面、PWA 名称、Android 应用名统一更名为 **QRH（Quick Review Helper，快速复习助手）**。
- Android 包名改为 `app.qrh.reader`；旧版本数据不迁移，升级前请先用旧版「备份全部数据」。
- 浏览器存储键改为 `qrh.state.v1`；旧 `quizflow.state.v1` 不再读取，旧练习记录不会迁移。
- **2.2.1**：全新安装使用 `qrh.state.v1`；旧键数据如需保留，请先在 2.2.0 / 2.1.1 中导出备份，再导入 2.2.1。

## 2.1 新增（笔记 / 浏览题库 / 标签组）

- **题目笔记**：答题出现答案后可直接记笔记；首页「我的笔记」查看所有笔记和对应题目，支持编辑、删除、跳回题目。
- **浏览题库**：首页「浏览题库」查看全部题干、选项、答案、解析、标签和笔记，支持搜索、按题型筛选。
- **自定义标签组**：可在浏览题库或做题时把题目加入标签组，也可新建标签组；首页「标签组」查看/删除/进入某个标签组浏览，做题时题目上会显示所属标签组。
- **可点击统计**：薄弱知识点标签可点开对应错题；错题本、收藏、今日到期、还没做过四个数字卡片可跳转到对应题目列表，并可「只练这些题」。
- **答题卡修正**：当前题高亮改为内描边并给滚动区留白，第一行 / 最后一行的当前题标记不再被裁切。
- **2.1.1 修正**：薄弱知识点的数字改为按「错题本里的题目数」统计，不再按错误次数或选项累加；例如一道选 3 个选项的多选题答错，只计 1 道。
- 笔记和标签组只保存在本机，并随「备份全部数据」一起导出/恢复。

## 2.0 更新（体验优化）

- **筛选收纳**：题型 / 章节常驻，知识点 / 掌握度 / 题量 / 重点题收进「更多筛选」；已选条件变成可单独清除的摘要 chips。
- **统计口径**：学习概览增加「统计跟随筛选」开关，可切换整库统计或当前筛选统计。
- **导入预览**：有跳题 / 警告时先预览，支持「只导入有效题」、复制错误并生成 AI 修复提示；同名题库显示新增 / 修改 / 删除差异。
- **答题计时**：可选开关，练习页显示本轮用时，小结显示总用时。
- **答题卡**：支持全部 / 错题 / 未答 / 收藏筛选、题号跳转和固定高度滚动。
- **错题闭环**：错题可「只练本章错题」或「标记掌握」；标记掌握会移出错题本。
- **题目编辑**：练习页可直接改题干、选项、答案、解析、章节、标签、难度、重点标记，也可新增题目。
- **题库列表**：搜索题库、最近使用、示例标记，一键切换。
- **导出**：支持导出整库、当前筛选范围、错题。
- **学习报告**：分题型 / 分章节 / 分子题库正确率，样本少提示，导出 CSV。
- **安全与细节**：删除 / 重置提供 5 秒撤销；离开练习确认；浏览器 / Android 返回键回到首页；PWA 安装入口、更新提示、离线提示；存储用量与备份提醒；弹窗焦点管理、键盘可达性、移动端章节换行。
- **空状态**：直接提供「用 AI 生成题库」入口。
- **修复**：单文件版 / 离线包点击左上角「QRH」不再跳转到不存在的 `index.html`，改为回到首页；练习中点击会先弹退出确认。

> 2.0 修改前的完整源码与构建产物已单独备份，不随仓库发布。

## 30 秒上手

1. 双击 `index.html`（Chrome / Edge / Firefox，无需安装）
2. 点「看看示例题库」，或把 `.qbf.json` / `.json` / `.csv` 拖进页面
3. 选一种练习方式开始；错题自动进错题本，到期题目进入「今日复习」

> 快捷入口：`index.html?demo=1` 载入示例题库；`index.html?demo=1&practice=1` 直接开始随机练习。

## 四种使用形态

| 形态 | 怎么用 | 状态 |
| --- | --- | --- |
| 浏览器 / 单文件 | 双击 `index.html`，或 `dist/*-单文件版.html` | ✅ |
| PWA | 部署到 HTTPS 静态托管 → 手机「添加到主屏幕」 | ✅ |
| Android APK | 直接安装 [`dist/QRH-2.2.1.apk`](dist/QRH-2.2.1.apk)（97 KB，QRH 2.2.1） | ✅ 已在 Android 14 模拟器验证 |
| iOS IPA | 需要 macOS + Xcode + Apple 签名 | ⛔ 无法在 Windows 上生成，见 [mobile/README.md](mobile/README.md) |

APK 是 **debug 签名**，可直接侧载自用；上架应用商店需要自己的 release keystore。重新构建：

```powershell
powershell -ExecutionPolicy Bypass -File tools/build-apk.ps1
```

需要 JDK 17/21 和 Android SDK（`platforms;android-34`、`build-tools;34.0.0`），脚本会调用 `aapt2 / javac / d8 / zipalign / apksigner`，不依赖 Gradle 或 Android Studio。

**iOS 说明**：IPA 必须用 Apple 的 iOS SDK 编译并由开发者证书 + Provisioning Profile 签名，Windows 上没有可用工具链，因此这里不能产出可安装的 IPA。iPhone 上可以先用 PWA（Safari「添加到主屏幕」）；有 Mac 时按 [mobile/README.md](mobile/README.md) 的 Xcode 步骤即可导出 IPA。

## PWA（手机安装到桌面）

PWA 资源已生成在 `dist/pwa/`，压缩包为 [`dist/QRH-PWA.zip`](dist/QRH-PWA.zip)（约 106 KB）：

- **部署**：把 `dist/pwa` 整个目录上传到任意 HTTPS 静态托管即可，例如 Netlify Drop（直接拖文件夹）、GitHub Pages、Vercel、Cloudflare Pages。
- **本地预览**：`node tools/serve.js 8080 --dir dist/pwa`（只有 `localhost` 能注册 Service Worker；局域网 http 不行）。
- **安装**：iPhone Safari → 分享 → 「添加到主屏幕」；Android Chrome → 菜单 → 「安装应用 / 添加到主屏幕」。
- **离线**：首次打开后 Service Worker 会缓存全部资源，之后断网也能刷题。
- 生成/更新：`node tools/build-pwa.js`，缓存版本号在 `sw.js` 的 `CACHE` 常量。

## AI 生成题库（一键包 + DeepSeek）

播放器「＋ 导入题库」底部新增 AI 区：

- **下载题库规则一键包**：[题库规则一键包.md](题库规则一键包.md)（约 24 KB，单文件，直接上传给大模型）
- **去 DeepSeek 生成**：自动打开 `https://chat.deepseek.com/?q=...` 并预填生成指令，同时把指令复制到剪贴板兜底；受浏览器安全限制，一键包与资料仍需手动上传
- **复制规则包**：把完整 Markdown 复制到剪贴板，适合直接粘贴到任意模型

一键包把「只输出 JSON」设为最高优先级：明确禁止开场白、结束语、Markdown 代码块、标题、列表、表格、多个 JSON、注释、省略号和占位符，并在文末再次强调「首字符 `{`、末字符 `}`」。播放器导入时也会自动从说明文字 / 代码块中提取 JSON，并提示「建议让模型只输出 JSON」。

一键包内容：QBF 1.0 字段规范、五种题型、判题规则、ID/标签/重点题约定、资料处理原则、自检清单、完整示例，以及机器可读 Schema。老师只需把「一键包 + 教材 / 试卷 / 笔记」一起上传，模型就会输出可导入的 QBF JSON。

源文件：[standard/llm-kit.md](standard/llm-kit.md)；生成脚本：`node tools/build-llm-kit.js`。

## 题库标准 QBF 1.0

QBF = **Q**uestion **B**ank **F**ormat，专为「播放器与题库分离」「大模型可稳定生成」设计：

- 类型显式（`single / multiple / judge / fill / short`），不靠推断
- 题库与题目都有**稳定 ID**，换设备、增量更新时练习记录能对上
- 判断题答案是布尔值、多选是数组、填空是可接受答案数组——每种题型只有一种写法
- 三级标签：`type`（题型）→ `chapter` + `tags`（知识方向）→ `important`（重点题，默认 false，仅 true 时显示）
- 子题库：默认按 `chapter` 自动分组，`meta.groups` 可用 `{title, chapters}` 跨章节合并；播放器可在总题库/子题库间切换，并支持多选子题库 / 多选章节
- 严格校验 + 错误码（`QBF001` 起），错误带 JSON 路径，可直接回传给模型修复
- 纯文本、禁止 HTML，未知字段只警告，1.x 向后兼容

最小示例：

```json
{
  "format": "qbf",
  "version": "1.0",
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
| 标准正文 | [standard/QBF-1.0.md](standard/QBF-1.0.md) |
| JSON Schema | [standard/qbf-1.0.schema.json](standard/qbf-1.0.schema.json) |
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

- **五种题型**：单选、多选、判断、填空、简答（简答对照参考答案自评，提示关键词命中）。
- **点击即答**：单选题和判断题点击选项立即判题，不需要再点「提交答案」；多选、填空、简答仍保留提交按钮。
- **题型筛选**：单选 / 多选 / 判断 / 填空 / 简答独立开关，默认全选，至少保留一种；题型数量实时显示，练习与智能推荐随选择收窄。
- **智能练习**：按「错题 > 到期复习 > 薄弱 > 学习中 > 生题 > 熟题」的优先级自动组题，重点题加权，默认 20 题；首页有掌握度分布与一键入口。
- **掌握度标记**：生题 → 薄弱 / 学习中 → 熟题（答对 ≥2 次、正确率 ≥70%）→ 掌握（答对 ≥4 次、连续 ≥3 次、正确率 ≥80%，且不在错题本）；答错立刻回到薄弱，题目右上角实时显示，升降级有提示。
- **三级标签**：一级题型（自动）→ 二级知识点（`chapter` + `tags`）→ 三级重点题（`important`，仅重点题显示）；首页支持「只看重点题」筛选。
- **子题库**：默认按 `chapter` 自动分组，也可用 `meta.groups` 跨章节自定义；首页可切换「总题库 / 子题库」，子题库与章节都支持多选，练习范围取并集，至少保留一项。
- **导入**：QBF 1.0、旧版 JSON、CSV / TSV（Excel 复制粘贴）、拖拽、多选文件；兼容 UTF-8 与 GBK。
- **AI 生成题库**：一键下载 QBF 规则包、复制规则包、跳转 DeepSeek 并预填严格 JSON 指令；规则包强约束「首字符 `{`、末字符 `}`」，导入器可自动提取被文字/代码块包裹的 JSON。
- **七种模式**：智能、顺序、随机、错题重练、今日复习、收藏题、只练新题；支持章节 / 知识点 / 掌握度筛选与每轮题量。
- **记忆曲线**：答对后 1 天 → 3 天 → 按难度递增（简化 SM-2）；答错当天重现并进错题本，连续答对两次自动移出。
- **统计**：总正确率、分章节正确率、薄弱知识点、掌握度分布、今日练习量、连续打卡。
- **导出**：按 QBF 1.0 导出题库（可给任意兼容播放器），导出全部备份、从备份恢复。
- **界面**：桌面 / 手机自适应、深色模式、键盘快捷键（`A–D` / `1–9` 选择，`Enter` 提交，`←` `→` 切换，`S` 收藏）。
- **配图**：QBF 支持 `image` / `imageAlt`，播放器会渲染（URL、相对路径或 data URI）。

## 目录结构

```
qrh/
├─ index.html                  # 播放器入口
├─ styles.css                  # 样式（浅色 / 深色 / 移动端）
├─ core.js                     # 核心逻辑：解析、判题、记忆曲线、掌握度、智能选题、统计
├─ qbf.js                      # QBF 1.0 参考实现：校验 / 转换 / 导出
├─ llm-kit.js                  # 内联的题库规则一键包（生成）
├─ 题库规则一键包.md             # 可直接上传给 DeepSeek 的单文件规则包
├─ app.js                      # 界面逻辑
├─ samples.js                  # 内联示例题库（生成）
├─ manifest.webmanifest        # PWA 清单
├─ sw.js                       # PWA Service Worker
├─ icons/                      # PWA / App 图标
├─ standard/                   # QBF 1.0 规范、Schema、提示词、示例
├─ 示例题库/                    # 示例题库源文件（旧版 JSON）
├─ tools/
│  ├─ qbf-cli.js               # 命令行：validate / convert / stats / pack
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
- 题库文件不含练习记录，可以安全分享。
- 清理浏览器数据 / 卸载 App 会丢失记录；换设备前用「备份全部数据」导出 JSON。
- 多设备同步 = QBF 题库文件 + 备份文件手动同步；后续可接对象存储做自动同步。

## 开发者

```bash
node tests/core.test.js     # 核心逻辑单测
node tests/qbf.test.js      # QBF 标准与参考实现单测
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

- 不支持多空填空（1.0 单空）、公式渲染、题库内富文本。
- 无账号与云同步；PWA 需要 HTTPS 才能安装到手机桌面。
- 未内置模拟考试（计时 / 组卷 / 交卷统计），可作为下一个功能。
- 可以继续接：大模型自动出题与解析、OCR 导入、Word / Excel 直接导入、班级 / 家长报告、Filesystem 自动备份。
- 题库版权请自行确认；分发时在 `meta.license` / `meta.source` 注明来源。

## License

代码以 **MIT License** 开源，版权声明为 `Copyright (c) 2026 QRH contributors`，详见 [LICENSE](LICENSE)。

- 允许复制、修改、分发、商用和闭源衍生，保留版权与许可声明即可。
- 题库示例、QBF 规范文档如单独分发，建议另标来源与许可；不要默认把第三方教材/试卷内容纳入 MIT。
- 如果你希望版权行使用自己的名字或 GitHub ID，改 `LICENSE` 第一段即可。
