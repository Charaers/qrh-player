# 预构建文件

## 最新稳定版 3.0

| 文件 | 说明 |
| --- | --- |
| `QRH-3.0.apk` | Android 稳定版（约 629 KB，debug 签名） |
| `QRH-3.0-PWA.zip` | PWA 部署包（约 2206 KB） |
| `pwa-3.0/` | 3.0 PWA 解压目录 |
| `QRH-3.0-单文件版.html` | 3.0 单文件版（无题库） |
| `QRH-3.0-计算机网络-单文件版.html` | 3.0 + 27 道计算机网络题 |
| `题库规则一键包.md` | QBF 2.1 规则包（约 32 KB） |

- 稳定版 APK：1,577,509 字节，versionCode 23，versionName `3.0`
- SHA-256：`2AE317B6305D71840070EEB2D948A7E90FF5885A2A1722E3608092A43A783AE2`
- 页脚：`QRH 3.0 · Android / 单文件版 / PWA / Web`
- 3.0 不包含高级智能

## Pre-release：3.1 Beta

只作为 pre-release 提供，不会被标记为 latest stable。

- `QRH-3.1-beta.apk`：1,577,509 字节，versionCode 24，含高级智能
- SHA-256：`DE2D777DC27B50356A03285A3D4FC62CC9C9F192100D98556FF54330EA5BC6DD`
- `QRH-3.1-beta-PWA.zip`、`pwa/`、`QRH-3.1-beta-*.html`：3.1 Beta 资源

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
