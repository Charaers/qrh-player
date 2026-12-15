# 预构建文件

## 最新稳定版 3.0

| 文件 | 说明 |
| --- | --- |
| `QRH-3.0.apk` | Android 稳定版（约 629 KB，debug 签名） |
| `QRH-3.0-PWA.zip` | PWA 部署包（约 2213 KB） |
| `pwa-3.0/` | 3.0 PWA 解压目录 |
| `QRH-3.0-单文件版.html` | 3.0 单文件版（无题库） |
| `QRH-3.0-计算机网络-单文件版.html` | 3.0 + 27 道计算机网络题 |
| `题库规则一键包.md` | QBF 2.1 规则包（约 32 KB） |

- 稳定版 APK：1,581,605 字节，versionCode 23，versionName `3.0`
- SHA-256：`A45975E220624B80D74B57C233E83D4D35DF4DADE3F0505D6AC785D125835A0D`
- 页脚：`QRH 3.0 · Android / 单文件版 / PWA / Web`
- 3.0 不包含高级智能

## Pre-release：3.1 Beta

只作为 pre-release 提供，不会被标记为 latest stable。

- `QRH-3.1-beta.apk`：1,581,605 字节，versionCode 24，含高级智能
- SHA-256：`07A8E47861E4E8EB2B1ECD9542A0C1F9BD7437582054766AB825065677FA9354`
- `QRH-3.1-beta-PWA.zip`、`pwa/`、`QRH-3.1-beta-*.html`：3.1 Beta 资源

## Pre-release：3.2 Test

- `QRH-3.2-test.apk`：1,581,605 字节，versionCode 25，独立测试版，含最新过渡动画和章节模式
- SHA-256：`057313FB485773D49447AEA664B630150A705924604A8FA3EADE1A1F78C5F1E7`
- `QRH-3.2-test-PWA.zip`、`pwa-3.2-test/`、`QRH-3.2-test-*.html`：3.2 Test 资源
- PWA ZIP SHA-256：`5BE29B1FEB550F805BC503E153D69B7A0D3E62242E0BD90E3EFB31DAFE67830D`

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
