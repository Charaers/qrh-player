# 预构建文件

## 最新稳定版 3.0

| 文件 | 说明 |
| --- | --- |
| `QRH-3.0.apk` | Android 稳定版（1,593,893 字节，debug 签名） |
| `QRH-3.0-PWA.zip` | PWA 部署包（约 2223 KB） |
| `pwa-3.0/` | 3.0 PWA 解压目录 |
| `QRH-3.0-单文件版.html` | 3.0 单文件版（无题库） |
| `QRH-3.0-计算机网络-单文件版.html` | 3.0 + 27 道计算机网络题 |
| `题库规则一键包.md` | QBF 2.1 规则包（约 43 KB） |

- 稳定版 APK：1,593,893 字节，versionCode 23，versionName `3.0`
- SHA-256：`1823B035EA4BC736A77D6358187E2954A4A418E69065E770A3E03468C9DCD995`
- 页脚：`QRH 3.0 · Android / 单文件版 / PWA / Web`
- 3.0 不包含高级智能

## Pre-release：3.1 Beta

只作为 pre-release 提供，不会被标记为 latest stable。

- `QRH-3.1-beta.apk`：1,593,893 字节，versionCode 24，含高级智能
- SHA-256：`E857320D58613C17F70D096344A446DBFEDFB315EA508498AFADBF1536F6F754`
- `QRH-3.1-beta-PWA.zip`、`pwa/`、`QRH-3.1-beta-*.html`：3.1 Beta 资源

## Pre-release：3.2 Test

- `QRH-3.2-test.apk`：1,593,893 字节，versionCode 25，独立测试版，含最新过渡动画和章节模式
- SHA-256：`3B264873B3EA85114D4DC05858BD6E9D50C036CF2CC4964DEEBF5328BE0BC5C7`
- `QRH-3.2-test-PWA.zip`、`pwa-3.2-test/`、`QRH-3.2-test-*.html`：3.2 Test 资源（含云端 Files API 解析、结构化大 JSON 全量直读、全资料类型适配技能、独立答案文件自动合并）
- PWA ZIP SHA-256：`64607F2435779B1DF81F56B4AB862157FE9079F458C25AFEC7CD969F0D0965F8`

## 历史版本

<details>
<summary>展开查看 2.8.0 等旧文件</summary>

- `QRH-2.8.0.apk`：旧稳定版（627,237 字节）
- `QRH-单文件版.html`、`QRH-计算机网络-单文件版.html`：当前 3.1 Beta 单文件别名

</details>

## 说明

- 主站 `docs/` 部署的是 **3.1 Beta（Pre-release）**；**3.0 仍是最新稳定版**。
- 3.1 Beta 只作为单独 pre-release 提供。
- 所有 APK 都是 debug 签名，可直接侧载；上架应用商店需要自行签名。
- 旧 QBF 媒体语法 `{{audio:...}}` / `{{video:...}}` / `{{image:...}}` 已移除；只接受 `{{media:...}}`。
- 修改前端后需要重新构建；不要手改 `dist/` 中的 HTML / APK。
