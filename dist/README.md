# 预构建文件

| 文件 | 说明 |
| --- | --- |
| `QRH-3.1-beta.apk` | Android Beta（约 629 KB，debug 签名），含高级智能 Beta / 设置页 / 插图 / 中英文 |
| `QRH-3.0.apk` | Android 稳定版（约 629 KB，debug 签名），不含高级智能 |
| `QRH-2.8.0.apk` | 旧稳定版安装包（约 613 KB），保留用于回退 |
| `QRH-3.1-beta-PWA.zip` | 3.1 Beta PWA 部署包（约 646 KB） |
| `QRH-3.0-PWA.zip` | 3.0 稳定版 PWA 部署包（约 646 KB） |
| `pwa/` | 3.1 Beta 解压后的 PWA 目录 |
| `pwa-3.0/` | 3.0 稳定版解压后的 PWA 目录 |
| `QRH-3.1-beta-单文件版.html` | 3.1 Beta 单文件版（无内置题库） |
| `QRH-3.1-beta-计算机网络-单文件版.html` | 3.1 Beta + 27 道计算机网络题 |
| `QRH-3.0-单文件版.html` | 3.0 稳定版单文件（无内置题库） |
| `QRH-3.0-计算机网络-单文件版.html` | 3.0 稳定版 + 27 道计算机网络题 |
| `题库规则一键包.md` | QBF 2.1 规则包（约 32 KB） |

## Android APK

- Beta：`QRH-3.1-beta.apk`（643,621 字节，versionCode 24，versionName `3.1.0-beta`，SHA-256 `76AD5D87E4898B52C14E938001911A8BE1DC0D6401DDDBC9A951641A7E2E9358`）
- 稳定：`QRH-3.0.apk`（643,621 字节，versionCode 23，versionName `3.0`，SHA-256 `386AE3E2799AC4F1B4498F666F1C75088ADE5B6F96353A2F456031F10C2FA821`）
- 回退：`QRH-2.8.0.apk`（627,237 字节）
- 安装：`adb install -r QRH-3.1-beta.apk`，或把 APK 传到手机手动安装。
- 这是 **debug 签名**，用于自用 / 测试；上架 Google Play 需要用自己的 release keystore 重新签名并构建 AAB。
- Android 版页脚显示 `QRH 3.0 · Android` 或 `QRH 3.1 Beta · Android`，并隐藏键盘快捷键提示。

## PWA

- Beta：`QRH-3.1-beta-PWA.zip`
- 稳定：`QRH-3.0-PWA.zip`
- 解压后上传到任意 HTTPS 静态托管；页脚显示版本与 `PWA / Web`。
- 修改前端后更新 `sw.js` 的 `CACHE` 版本号。

## 单文件 HTML

```bash
# 3.1 Beta（无题库 / 带题库）
node tools/standalone.js -o dist/QRH-3.1-beta-单文件版.html
node tools/standalone.js standard/examples/networking.qbf.json -o dist/QRH-3.1-beta-计算机网络-单文件版.html

# 3.0 稳定版
node tools/standalone.js --channel stable -o dist/QRH-3.0-单文件版.html
node tools/standalone.js --channel stable standard/examples/networking.qbf.json -o dist/QRH-3.0-计算机网络-单文件版.html
```

页脚显示 `QRH 3.1 Beta · 单文件版` 或 `QRH 3.0 · 单文件版`，下滑到最底部可见。

> 修改根目录播放器代码后，需要重新执行构建命令；不要手改 `dist/` 里的 HTML / APK。
