# 预构建文件

| 文件 | 说明 |
| --- | --- |
| `QRH-2.5.0.apk` | Android 安装包（约 593 KB，debug 签名），QRH 2.5.0 |
| `QRH-PWA.zip` | PWA 部署包（约 610 KB），上传到任意 HTTPS 静态托管后「添加到主屏幕」 |
| `pwa/` | 解压后的 PWA 目录，可直接拖进 Netlify Drop 或上传到 GitHub Pages |
| `题库规则一键包.md` | 可直接上传给 DeepSeek 的 QBF 规则包（约 24 KB，强制只输出 JSON） |
| `QRH-单文件版.html` | 完整播放器 + 示例题库，单文件、无外部依赖；双击打开后可导入任意 QBF 题库 |
| `QRH-计算机网络-单文件版.html` | 播放器 + 27 道计算机网络题，打开即用；适合直接发给学生 |

## Android APK

- 文件：`QRH-2.5.0.apk`（606,757 字节，SHA-256 `C8907CF6B3ABFD7812AE810E5F1FE1CBBD91339F1C4F00BBB7F0DBFB06F9D412`）
- 安装：把 APK 传到 Android 手机，允许「安装未知应用」后打开；或用 `adb install -r QRH-2.5.0.apk`。
- 这是 **debug 签名**，用于自用 / 测试，可直接侧载；上架 Google Play 需要用自己的 release keystore 重新签名并构建 AAB。
- 在 Android 14 模拟器上已验证：冷启动、题库加载、答题、三级标签、强制停止后进度保留、系统文件选择器均正常。
- 重新构建：`powershell -ExecutionPolicy Bypass -File tools/build-apk.ps1`，需要 JDK 17/21 与 Android SDK（`platforms;android-34`、`build-tools;34.0.0`），详见 [mobile/README.md](../mobile/README.md)。

## 单文件 HTML

```bash
# 带题库
node tools/qbf-cli.js pack standard/examples/networking.qbf.json -o dist/QRH-计算机网络-单文件版.html

# 不带题库
node tools/standalone.js -o dist/QRH-单文件版.html
```

> 修改根目录的播放器代码后，需要重新执行上面的命令；不要手改 `dist/` 里的 HTML / APK。
