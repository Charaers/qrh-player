# 打包成 Android APK / iOS IPA

播放器本身是纯静态 Web（HTML/CSS/JS），所以「多端」有三条路：

| 方式 | 需要什么 | 产物 | 适合 |
| --- | --- | --- | --- |
| 浏览器 / 单文件 HTML | 无 | `.html` | 电脑、发给学生直接打开 |
| PWA（添加到主屏幕） | 一个 HTTPS 静态托管 | 手机桌面图标 + 离线 | 不想上架、快速分发 |
| Capacitor 壳 | Android SDK / macOS + Xcode | `.apk` / `.aab` / `.ipa` | 应用商店、独立 App |

> 3.1 Beta 与 3.0 稳定版 APK 均已产出；当前仓库默认展示 3.1 Beta。

当前仓库已经产出一个可安装的 Android APK：[`dist/QRH-3.1-beta.apk`](../dist/QRH-3.1-beta.apk)（629 KB，debug 签名，已在 Android 14 模拟器上验证冷启动、答题、进度持久化和文件导入）。
>
> - **Android**：可以用本仓库的轻量原生壳 `mobile/android-shell` + `tools/build-apk.ps1`（只需 JDK + Android SDK，不需要 Gradle / Android Studio），也可以用下面的 Capacitor 方案。
> - **iOS**：IPA 必须用 macOS + Xcode + Apple 开发者签名构建。当前环境是 Windows，**无法直接生成可安装的 IPA**；iPhone 可先用 PWA，或在 Mac 上按 §4 操作。

## 0. 工作原理

- `node tools/build-mobile.js` 会把根目录的 `index.html`、`core.js`、`qbf.js`、`app.js`、`styles.css` 等复制到 `mobile/www/`（唯一来源是根目录，不要手改 `www`）。
- Capacitor 把 `mobile/www` 装进系统 WebView，App 完全离线运行。
- 题库可通过文件导入、粘贴导入，或在构建时预置（见 §5）。
- 练习记录保存在 WebView 的 `localStorage`：**卸载 App、清除应用数据会丢失记录**，请用「备份全部数据」导出 JSON（后续可接 `@capacitor/filesystem` 做自动备份）。

## 1. 环境准备

- Node.js 20+ 与 npm
- **Android**：JDK 17+、Android Studio（SDK Platform 35、Build-Tools）、环境变量 `ANDROID_HOME`
- **iOS**：macOS + Xcode 15+ + CocoaPods

## 2. 安装依赖

```bash
cd mobile
npm install
```

## 2.5 轻量构建 APK（无需 Gradle / Android Studio）

仓库里的 `mobile/android-shell` 是一个最小原生 WebView 壳（Manifest + MainActivity + FileChooserClient + 图标），配合 `tools/build-apk.ps1` 直接调用 `aapt2 / javac / d8 / zipalign / apksigner`，几秒就能出包。`dist/QRH-3.1-beta.apk` 就是这样生成的。

### 准备

- JDK 17 或 21，设置 `JAVA_HOME`
- Android SDK：`platforms;android-34`、`build-tools;34.0.0`、`platform-tools`
- 设置 `ANDROID_HOME` 指向 SDK（或放到 `.toolchain/android-sdk`）

```bash
# 新版 Android 命令行工具
android sdk install "platforms;android-34"
android sdk install "build-tools;34.0.0"

# 旧版 sdkmanager
sdkmanager "platforms;android-34" "build-tools;34.0.0"
```

### 构建

```powershell
# 默认：把 27 题示例打进 APK
powershell -ExecutionPolicy Bypass -File tools/build-apk.ps1

# 自定义题库与输出（先 pack 成单文件 HTML）
powershell -ExecutionPolicy Bypass -File tools/build-apk.ps1 `
  -Asset "dist/我的题库.html" `
  -Out "dist/我的题库.apk"
```

`-Asset` 需要一个**单文件 HTML**（不是 QBF JSON）。先生成单文件，再打包：

```bash
node tools/qbf-cli.js pack 我的题库.qbf.json -o dist/我的题库.html
powershell -ExecutionPolicy Bypass -File tools/build-apk.ps1 -Asset "dist/我的题库.html" -Out "dist/我的题库.apk"
```

脚本流程：复制壳工程 → 写入 `assets/index.html` → `aapt2 compile/link` → `javac` → `d8` → 写入 `classes.dex` → `zipalign` → `apksigner` 签名（debug keystore 保存在 `.toolchain/debug.keystore`，重复构建签名一致）。

- 改包名 / 版本号 / 应用名：`mobile/android-shell/AndroidManifest.xml`
- 改图标：`mobile/android-shell/res/mipmap-xxxhdpi/ic_launcher.png`
- 上架 Google Play：需 release keystore 并构建 AAB，建议改用 Capacitor + Android Studio
- 安装：`adb install -r dist/QRH-3.1-beta.apk`，或把 APK 传到手机手动安装

## 3. Capacitor 方案：Android APK / AAB

首次添加原生工程（只需一次）：

```bash
npx cap add android
```

以后每次改完根目录代码：

```bash
npm run sync          # 复制 www + cap sync
npx cap open android  # 用 Android Studio 打开
```

在 Android Studio 中：**Build → Build Bundle(s) / APK(s) → Build APK(s)**。

- Debug APK：`android/app/build/outputs/apk/debug/app-debug.apk`
- 发布签名：`Build → Generate Signed Bundle / APK…`，按向导创建 keystore；或配置 `android/app/build.gradle` 的 `signingConfigs` 后执行：

```bash
cd android
./gradlew assembleRelease     # APK
./gradlew bundleRelease       # AAB，用于 Google Play
```

版本号在 `android/app/build.gradle` 的 `versionCode` / `versionName` 中修改。

## 4. iOS：生成 IPA（必须在 macOS 上）

> **Windows 本机无法生成 IPA**：iOS 应用必须用 Apple 的 iOS SDK 编译；本机 Windows 没有 Xcode。
>
> 仓库提供 GitHub Actions macOS 构建：`.github/workflows/ios.yml` 会生成**未签名 IPA**（Actions → Build iOS IPA → Run workflow）。未签名 IPA 不能直接装到普通 iPhone，需要用 AltStore / Sideloadly 等重签，或配置 Apple 开发者证书做正式签名。iPhone 用户也可以先用 PWA（Safari → 分享 → 添加到主屏幕）。

```bash
npx cap add ios
npm run sync
npx cap open ios
```

在 Xcode 中：

1. 选中 App target → **Signing & Capabilities**，选择你的 Team（自动签名）；
2. 选择真机或 Any iOS Device；
3. **Product → Archive**；
4. Organizer → **Distribute App** → Ad Hoc / App Store Connect，导出 `.ipa`。

没有 Mac 时：

- 使用本仓库 GitHub Actions：`Actions → Build iOS IPA → Run workflow`，下载 `QRH-3.1-beta-unsigned-ipa` artifact；
- 需要可安装 IPA 时，必须在 CI 中提供 Apple 开发者证书 + Provisioning Profile（配置成 GitHub Secrets），或使用 AltStore / Sideloadly 对未签名 IPA 重签；
- 先走 PWA：部署到 HTTPS 后「添加到主屏幕」；
- 交给支持 WebView 壳的应用打包服务（仍需 Apple 签名才能装到 iPhone）。

## 5. 预置题库（可选）

把一份 QBF 题库直接打进 App，用户打开即见：

```bash
# 在仓库根目录执行
node tools/build-mobile.js --bank standard/examples/networking.qbf.json
cd mobile
npx cap sync
```

构建脚本会校验 QBF，把题库注入 `mobile/www/index.html` 的 `window.__QBF_BANK__`，播放器启动时自动导入。

## 6. 不想装 Android SDK / Xcode？

- **PWA**：把整个 `qrh/` 目录上传到任意 HTTPS 静态托管（GitHub Pages、Netlify、Vercel、学校服务器），手机浏览器打开后「添加到主屏幕」。Service Worker 会缓存全部资源，断网也能刷题。
  - 本地预览：`node tools/serve.js 8080`，电脑访问 `http://127.0.0.1:8080/`；
  - 手机通过局域网访问时是 HTTP，不是安全上下文，**Service Worker 不会注册**；要装到手机桌面请用 HTTPS 托管。
- **单文件 HTML**：
  ```bash
  node tools/qbf-cli.js pack standard/examples/networking.qbf.json -o dist/计算机网络.html
  ```
  生成一个 180 KB 左右、无外部依赖的 HTML，发给学生双击即可；也可以直接放进任意 WebView 壳。
- **应用商店代打包**：把 `mobile/www` 交给 WebView 壳服务（如 Median、PWABuilder）生成安装包。

## 7. 常见问题

| 现象 | 处理 |
| --- | --- |
| 白屏 | 先执行 `node tools/build-mobile.js`，确认 `mobile/www/index.html` 存在；`capacitor.config.json` 的 `webDir` 是否为 `www` |
| 改代码后 App 没变化 | 忘了 `npm run sync`；或需要重新构建安装包 |
| 导入文件没反应 | WebView 对 `<input type="file">` 支持不一；可改用「粘贴题库内容」 |
| 数据丢失 | 卸载 / 清数据会清空 localStorage；先「备份全部数据」，或在后续版本接入 Filesystem 自动备份 |
| Android 返回键直接退出 | 默认行为；可用 `@capacitor/app` 的 `backButton` 事件接管（后续可加） |

## 8. 可选增强

- `@capacitor/filesystem` + `@capacitor/share`：把题库/备份保存到系统文件并在 App 间分享。
- `@capacitor/app`：处理 Android 返回键、深链打开 `.qbf.json`。
- 把预置题库替换为「题库市场」：远程拉取 QBF，本地缓存。


## API 网络

Android 版使用原生 HTTP 桥调用用户在设置中配置的 API，避开 WebView CORS；Manifest 已声明 INTERNET 权限并允许 http/https。APK 内不包含任何 API Key。

Android 版「添加文件夹」使用系统目录选择器（ACTION_OPEN_DOCUMENT_TREE），递归读取多层目录并逐个转成 JS File 对象；单个文件夹最多 300 个文件、单文件 20 MB、总计 40 MB，超出会提示截断。文件选择器使用 `*/*`，不再限制扩展名。
