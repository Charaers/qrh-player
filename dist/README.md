# 预构建文件

## 最新稳定版 3.0

| 文件 | 说明 |
| --- | --- |
| `QRH-3.0.apk` | Android 稳定版（1,585,701 字节，debug 签名） |
| `QRH-3.0-PWA.zip` | PWA 部署包（约 2217 KB） |
| `pwa-3.0/` | 3.0 PWA 解压目录 |
| `QRH-3.0-单文件版.html` | 3.0 单文件版（无题库） |
| `QRH-3.0-计算机网络-单文件版.html` | 3.0 + 27 道计算机网络题 |
| `题库规则一键包.md` | QBF 2.1 规则包（约 32 KB） |

- 稳定版 APK：1,585,701 字节，versionCode 23，versionName `3.0`
- SHA-256：`DCC3A8283E2A67347BFB1C3DDDDCBAAE46AD6BFF1044024CA18DE41DFE7D488F`
- 页脚：`QRH 3.0 · Android / 单文件版 / PWA / Web`
- 3.0 不包含高级智能

## Pre-release：3.1 Beta

只作为 pre-release 提供，不会被标记为 latest stable。

- `QRH-3.1-beta.apk`：1,585,701 字节，versionCode 24，含高级智能
- SHA-256：`0EE998A8CCC080AC6D6E257B13CD0D8BE6ABC9ADC6DEAB280509F41C51A42C69`
- `QRH-3.1-beta-PWA.zip`、`pwa/`、`QRH-3.1-beta-*.html`：3.1 Beta 资源

## Pre-release：3.2 Test

- `QRH-3.2-test.apk`：1,585,701 字节，versionCode 25，独立测试版，含最新过渡动画和章节模式
- SHA-256：`3110D5281E18A5CA42945EC9DFE167613457FD78E814A9E78FE5537C800ECDB9`
- `QRH-3.2-test-PWA.zip`、`pwa-3.2-test/`、`QRH-3.2-test-*.html`：3.2 Test 资源（含云端 Files API 解析、结构化大 JSON 全量直读）
- PWA ZIP SHA-256：`59CD47C25727C4FCB9513E9FF8A3DCC827FEC52DFBBE29E4D7C3D311BCF13AD0`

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
