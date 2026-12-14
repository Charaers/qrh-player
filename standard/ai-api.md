# 内置 AI 生成题库

QRH 2.4 起可以在软件内直接调用大模型，把教材、笔记、试卷文本转换成 QBF 题库并导入。

## 1. 支持哪些模型

目前使用 **OpenAI 兼容的 `/chat/completions` 接口**。只要服务商兼容这个协议，就可以接入：

| 服务商 | Base URL 示例 | 模型示例 |
| --- | --- | --- |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-flash` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| 通义千问 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` |
| Moonshot | `https://api.moonshot.cn/v1` | `moonshot-v1-8k` |
| OpenRouter | `https://openrouter.ai/api/v1` | `openrouter/auto` |
| 本地 Ollama | `http://localhost:11434/v1` | `llama3.1` |
| 自建代理 | 完整的 `.../v1` 或 `.../chat/completions` | 由你的代理决定 |

如果服务商只提供 Anthropic / Gemini 原生协议，需要先通过兼容层转换成 OpenAI 格式。

## 2. 配置

打开「＋ 导入题库」→「用 API 生成」，填写：

- 服务商预设
- API Base URL
- 模型名
- API Key（本地 Ollama 等无需 Key 的服务可以留空）
- 是否记住 Key

Base URL 的拼接规则：

```text
https://api.example.com/v1
  → https://api.example.com/v1/chat/completions

https://api.example.com/v1/chat/completions
  → 原样使用

https://api.example.com
  → https://api.example.com/v1/chat/completions
```

## 3. 上传资料

支持：

- 直接粘贴文本
- **任意扩展名的文件**，可多选
- **整个文件夹**（`webkitdirectory`，保留相对路径）
- 拖入文件或文件夹
- 最多 300 个文件；单个文件不超过 25 MB，PDF / Word 不超过 50 MB
- 图片最多 8 张，每张不超过 8 MB
- 可提取文本总长度约 200,000 字

处理方式：

- 文本 / 代码 / JSON / CSV / Markdown：直接按文本读取，兼容 UTF-8 / GBK
- PDF：PDF.js 提取文字；扫描版 PDF 没有文字层时仍需要 OCR
- DOCX：读取 `word/document.xml`
- PPTX / XLSX / ODT / EPUB / ZIP：解压后从 XML / HTML / 文本条目中提取文字
- 图片：作为 OpenAI 兼容的视觉输入（`image_url` data URL）随请求发送
- 音频 / 视频 / 未知二进制：允许加入，但当前通用文本接口不能直接理解其内容，只发送文件名和元数据，并给出提示

所有解析都在浏览器本地完成；文件内容只会随你点击「调用 API 生成」发送到你配置的接口。

## 4. LaTeX 公式

题干、选项、解析、答案都可以写 LaTeX：

```text
行内：$x^2 + y^2 = r^2$
独立：$$\int_0^1 x^2 dx$$
兼容：\(...\) 和 \[...\]
```

- 生成提示词已经要求模型对数学内容使用 LaTeX
- 播放器用 KaTeX 渲染，公式外文本仍会转义，题库不能注入 HTML
- 不支持 LaTeX 的播放器可以原样显示这些标记

## 5. 生成流程

```text
资料文本
   ↓
QBF 2.1 规则包（system prompt）
   ↓
OpenAI 兼容接口
   ↓
提取 JSON → QBF 校验
   ↓
校验失败：自动带错误信息请求修复一次
   ↓
校验通过：预览 / 直接导入
```

- **始终自动检测题量**：识别「共 N 题」「N 道题」「questions: N」、编号题目行，或 JSON 题库的 `questions.length`；界面不提供手动题量输入
- 检测不到时由模型按资料判断，界面以 20 题为兜底
- 不设题量上限；资料题目较多时自动拆成多批调用，最后合并成一个题库
- 生成后按模型实际输出的题目全部导入，不会截断
- 勾选「生成后直接导入」时，校验通过且没有警告会直接加入题库
- 有警告或同名题库时，会先显示预览 / 覆盖确认
- 模型输出 JSON 外的文字或代码块时，会尝试自动提取

## 6. API Key 安全

- Key 只保存在当前浏览器，除非勾选「记住 API Key」；否则只存在当前页面内存
- 记住的 Key 写在 `localStorage` 的 `qrh.ai.key.v1`，**不会写进 QRH 备份 JSON**
- Key 只会发送到你填写的 Base URL
- 浏览器直接请求第三方 API 可能被 CORS 拦截；遇到这种情况：
  - 使用服务商允许浏览器调用的接口
  - 或填写你自己的兼容代理地址
  - 本地 Ollama 通常需要在启动时允许 CORS，例如设置 `OLLAMA_ORIGINS=*`（仅限本机使用）
- 不要在公共电脑上勾选记住 Key
- 这是纯前端调用，没有 QRH 服务器参与，也无法替你隐藏 Key；公开部署时请使用受限 Key

## 7. 常见错误

| 提示 | 原因 |
| --- | --- |
| 网络请求失败，可能是 CORS | 接口不允许浏览器跨域，或地址不可达 |
| 接口返回错误：401 | Key 错误或没有权限 |
| 接口返回错误：404 | Base URL / 模型名不对 |
| 模型没有返回可解析的 JSON | 模型没有按 QBF 规则输出 |
| QBF 校验失败 | 已自动请求修复一次，仍不符合规范 |
| 请求超时（180 秒） | 模型响应太慢或网络中断 |

生成结果仍然会走 QBF 校验，不会因为来自模型就跳过校验。


## DeepSeek 音频转写

选择 DeepSeek 预设时，音频文件会在浏览器本地解码并转成 16 kHz 单声道 16-bit WAV，按每段 115 秒调用 `POST https://api.deepseek.com/v1/tools/asr` 转写，再把转写文本作为资料。这样可满足 DeepSeek ASR 的 120 秒、8 MiB、16-bit PCM WAV / Ogg Opus 限制；长音频会自动分段。API Key 需要具备 ASR 调用权限；其他服务商不会自动转写音频。


## RAR / 7z / 视频 / 问问 AI

- RAR、7z 使用本地 7z-wasm 解压，递归读取内部文件；不支持的加密或损坏压缩包会提示失败。
- 视频会提取多个画面帧作为视觉输入；选择 DeepSeek 时尝试转写音轨。
- 问问 AI 对话框支持添加音频、视频和其他文件；音频/视频在 DeepSeek 下会转写，视频帧作为视觉输入随请求发送。


## 大批量生成与分批

QRH 会先在完整资料上检测题量，再按每批最多 8 题调用模型；文本资料按题号位置只发送当前批次对应的原文片段，JSON/QBF 资料按 `questions` 子集发送。这样避免整份 450 题资料被整体截断，减少“只生成 111 题”的问题。最终状态会显示有效题数与检测题量的差异。


## 一次性生成

选择 DeepSeek 时，导入弹窗可勾选「一次性生成全部题目」：发送完整资料，设置 `max_tokens=262144` 和 600 秒超时，不再以检测到的题量为上限，模型按完整资料实际题量生成；图片最多 64 张，PDF 最多读取 500 页。DeepSeek 当前模型上下文 1M、最大输出 384K。一次性模式不会自动切回分批；失败会直接提示。取消一次性后，多文件改为按文件逐个读取，并显示剩余文件数进度，不再按题量切成小批。「严格保留原题型」是固定规则（不提供关闭开关），整批被改成简答题或题型与选项冲突时会阻止导入。默认按文件逐个读取，并显示剩余文件数。


## 章节优先级

文件/原文中存在显式章节标题时以文件为准：只有顶级章节标题（第X章/篇/部分/单元）作为章节；题型标题（一、简答题、二、论述题）与小节标题不单独成为章节；同一章节号合并为首次出现的标题。文件没有显式章节时，由 AI 根据题目内容自动划分清晰的主题章节。
