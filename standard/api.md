# API 自动导入题库

QRH 是纯静态应用，不能直接接收服务器 POST。为此提供两层能力：

1. **QRH 从任意 HTTP(S) URL 拉取题库**：适合已经有题库服务、对象存储或学校内网接口的场景。
2. **可选的本地 QBF API 服务**：`tools/qbf-api-server.js`，提供 `POST /api/banks`，把题库保存成可被 QRH 拉取的地址。

## 1. 在 QRH 里从 URL 导入

打开「＋ 导入题库」→「从 API / URL 自动导入」，填入返回 QBF / JSON / CSV 的地址。

接口需要满足：

- `GET` 返回题库文本
- 允许 CORS：`Access-Control-Allow-Origin: *` 或包含 QRH 的来源
- 推荐 `Content-Type: application/json; charset=utf-8`
- 单次响应不超过 5 MB

支持三种响应：

```json
{ "format": "qbf", "version": "1.0", "id": "...", "meta": {}, "questions": [] }
```

```json
{ "bank": { "format": "qbf", "...": "..." } }
```

```json
{ "data": { "format": "qbf", "...": "..." } }
```

也支持旧版 JSON 和 CSV 纯文本。

## 2. 打开页面时自动导入

在 URL 后加 `import` 参数：

```text
index.html?import=https%3A%2F%2Fexample.com%2Fapi%2Fbanks%2Fbank.demo
```

或使用别名：

```text
index.html?api=https%3A%2F%2Fexample.com%2Fapi%2Fbanks%2Fbank.demo
```

需要自动开始练习时再加 `practice=1`：

```text
index.html?import=...&practice=1
```

参数必须 URL 编码；`&`、`?` 等字符不能直接拼在参数里。

## 3. 页面内 JavaScript API

页面加载完成后可以调用：

```js
// 直接导入一个对象或 JSON 字符串
window.QRH.importBank(data, {
  force: true,      // 同名题库直接覆盖，不弹确认
  preview: false,   // 有警告时也直接导入
  filename: "bank.qbf.json"
});

// 从 URL 导入
await window.QRH.importFromUrl("https://example.com/bank.qbf.json", {
  force: true
});
```

`importBank` 返回解析结果；失败返回 `null`。适合把 QRH 嵌入到自己的页面、Electron / WebView 壳或自动化脚本中。

## 4. 本地 QBF API 服务

```bash
# 只监听本机，写入需要 token
node tools/qbf-api-server.js --port 8787 --data ./data/banks --token my-secret

# 局域网 / 手机访问（注意防火墙，务必设置 token）
node tools/qbf-api-server.js --host 0.0.0.0 --port 8787 --token my-secret
```

### 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | 健康检查 |
| `GET` | `/api/banks` | 列出已保存题库 |
| `POST` | `/api/banks` | 保存一份 QBF；设置 token 时需要 `Authorization: Bearer <token>` |
| `GET` | `/api/banks/:id` | 返回 QBF 原文，可直接给 QRH 导入 |
| `DELETE` | `/api/banks/:id` | 删除；设置 token 时需要 Authorization |

### 发布一份题库

```bash
curl -X POST http://127.0.0.1:8787/api/banks \
  -H "Authorization: Bearer my-secret" \
  -H "Content-Type: application/json" \
  --data-binary @bank.qbf.json
```

响应：

```json
{
  "ok": true,
  "id": "bank.demo",
  "title": "示例题库",
  "questions": 20,
  "path": "/api/banks/bank.demo",
  "importUrl": "http://127.0.0.1:8787/api/banks/bank.demo"
}
```

然后把 `importUrl` 交给 QRH：

```text
index.html?import=http%3A%2F%2F127.0.0.1%3A8787%2Fapi%2Fbanks%2Fbank.demo
```

### 限制与安全

- API 只接受 QBF；旧版 JSON / CSV 请在客户端用文件、粘贴或 URL 导入。
- 请求体上限 5 MB。
- `GET` 默认公开，方便 QRH 直接拉取；写入和删除用 `--token` 保护。
- 默认只监听 `127.0.0.1`；只有确实需要手机/局域网访问时才用 `--host 0.0.0.0`，并设置 token。
- 这是本地工具，不包含用户系统、权限管理和公网 TLS；不要直接暴露到公网。
- 数据保存在 `--data` 指定的目录，每个题库一个 `.qbf.json` 文件。

## 5. 自动化流程示例

```text
大模型 / 脚本生成 QBF
        ↓
POST /api/banks（带 token）
        ↓
得到 importUrl
        ↓
QRH 打开 ?import=<importUrl>
        ↓
校验、预览、导入、开始练习
```

也可以完全不用这个服务：把 QBF 放到任意支持 CORS 的静态地址，直接用 `?import=` 或界面里的 URL 导入即可。
