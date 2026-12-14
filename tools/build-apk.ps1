# 构建 Android debug APK（无需 Gradle / Android Studio）
#
# 前置：JDK 17+、Android SDK（platforms;android-34、build-tools;34.0.0）
#   $env:ANDROID_HOME 指向 SDK，或使用仓库内 .toolchain/android-sdk
#
# 用法：
#   powershell -ExecutionPolicy Bypass -File tools/build-apk.ps1
#   powershell -ExecutionPolicy Bypass -File tools/build-apk.ps1 -Asset dist/刷题台-单文件版.html -Out dist/刷题台-2.1-debug.apk

param(
  [string]$Asset = "dist\计算机网络-单文件版.html",
  [string]$Out = "dist\QRH-3.1.0-beta.apk",
  [int]$VersionCode = 24,
  [string]$VersionName = "3.1.0-beta"
)

$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$Shell = Join-Path $Root "mobile\android-shell"
$Work = Join-Path $Root ".toolchain\apk-build"

$Sdk = $env:ANDROID_HOME
if (-not $Sdk -or -not (Test-Path $Sdk)) {
  $Sdk = Join-Path $Root ".toolchain\android-sdk"
}
if (-not (Test-Path $Sdk)) {
  throw "找不到 Android SDK，请设置 ANDROID_HOME，或先安装到 .toolchain/android-sdk"
}

$Jdk = $env:JAVA_HOME
if (-not $Jdk -or -not (Test-Path (Join-Path $Jdk "bin\javac.exe"))) {
  $jdkDirs = Get-ChildItem "C:\Program Files\Java" -Directory -Filter "jdk-*" | Sort-Object Name -Descending
  $preferred = $jdkDirs | Where-Object { $_.Name -match "^jdk-(17|21)\." } | Select-Object -First 1
  if ($preferred) { $Jdk = $preferred.FullName }
  elseif ($jdkDirs) { $Jdk = $jdkDirs[0].FullName }
}
if (-not $Jdk) { throw "找不到 JDK，请设置 JAVA_HOME（推荐 JDK 17 或 21）" }

$BuildTools = Join-Path $Sdk "build-tools\34.0.0"
$AndroidJar = Join-Path $Sdk "platforms\android-34\android.jar"
foreach ($path in @($BuildTools, $AndroidJar, (Join-Path $Jdk "bin\javac.exe"))) {
  if (-not (Test-Path $path)) { throw "缺少构建组件：$path" }
}

$AssetPath = Join-Path $Root $Asset
if (-not (Test-Path $AssetPath)) { throw "找不到要打包的 HTML：$AssetPath" }

$env:JAVA_HOME = $Jdk
$env:PATH = (Join-Path $Jdk "bin") + ";" + $env:PATH

Write-Host "==> 准备构建目录"
if (Test-Path $Work) { Remove-Item $Work -Recurse -Force }
New-Item -ItemType Directory -Force -Path (Join-Path $Work "assets") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $Work "gen") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $Work "classes") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $Work "dex") | Out-Null
Copy-Item (Join-Path $Shell "AndroidManifest.xml") $Work -Force
$manifestPath = Join-Path $Work "AndroidManifest.xml"
$manifestText = [System.IO.File]::ReadAllText($manifestPath, [System.Text.Encoding]::UTF8)
$manifestText = [regex]::Replace($manifestText, 'android:versionCode="\d+"', 'android:versionCode="' + $VersionCode + '"')
$manifestText = [regex]::Replace($manifestText, 'android:versionName="[^"]*"', 'android:versionName="' + $VersionName + '"')
[System.IO.File]::WriteAllText($manifestPath, $manifestText, (New-Object System.Text.UTF8Encoding($true)))
Copy-Item (Join-Path $Shell "res") $Work -Recurse -Force
Copy-Item (Join-Path $Shell "java") $Work -Recurse -Force
Copy-Item $AssetPath (Join-Path $Work "assets\index.html") -Force

Write-Host "==> 编译资源"
& (Join-Path $BuildTools "aapt2.exe") compile --dir (Join-Path $Work "res") -o (Join-Path $Work "compiled.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile 失败" }

Write-Host "==> 链接 APK"
& (Join-Path $BuildTools "aapt2.exe") link -o (Join-Path $Work "unsigned.apk") `
  -I $AndroidJar `
  --manifest (Join-Path $Work "AndroidManifest.xml") `
  -A (Join-Path $Work "assets") `
  --java (Join-Path $Work "gen") `
  --min-sdk-version 23 --target-sdk-version 34 `
  --version-code $VersionCode --version-name $VersionName `
  --auto-add-overlay (Join-Path $Work "compiled.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 link 失败" }

Write-Host "==> 编译 Java"
$sources = @()
$sources += (Get-ChildItem (Join-Path $Work "java") -Recurse -Filter "*.java").FullName
$sources += (Get-ChildItem (Join-Path $Work "gen") -Recurse -Filter "*.java").FullName
& (Join-Path $Jdk "bin\javac.exe") -encoding UTF-8 -source 8 -target 8 -Xlint:-options `
  -classpath $AndroidJar -d (Join-Path $Work "classes") $sources
if ($LASTEXITCODE -ne 0) { throw "javac 失败" }

Write-Host "==> 打包 classes.jar"
& (Join-Path $Jdk "bin\jar.exe") cf (Join-Path $Work "classes.jar") -C (Join-Path $Work "classes") .
if ($LASTEXITCODE -ne 0) { throw "jar 打包失败" }

Write-Host "==> 生成 classes.dex"
& (Join-Path $BuildTools "d8.bat") --lib $AndroidJar --min-api 23 --output (Join-Path $Work "dex") (Join-Path $Work "classes.jar")
if ($LASTEXITCODE -ne 0) { throw "d8 失败" }

Write-Host "==> 写入 dex"
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$apk = Join-Path $Work "unsigned.apk"
$zip = [System.IO.Compression.ZipFile]::Open($apk, [System.IO.Compression.ZipArchiveMode]::Update)
try {
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
    $zip,
    (Join-Path $Work "dex\classes.dex"),
    "classes.dex",
    [System.IO.Compression.CompressionLevel]::Optimal
  ) | Out-Null
} finally {
  $zip.Dispose()
}

Write-Host "==> 对齐与签名"
& (Join-Path $BuildTools "zipalign.exe") -f 4 $apk (Join-Path $Work "aligned.apk")
if ($LASTEXITCODE -ne 0) { throw "zipalign 失败" }

$keystore = Join-Path $Root ".toolchain\debug.keystore"
New-Item -ItemType Directory -Force -Path (Split-Path $keystore) | Out-Null
if (-not (Test-Path $keystore)) {
  & (Join-Path $Jdk "bin\keytool.exe") -genkeypair -v `
    -keystore $keystore -storepass android -keypass android `
    -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 `
    -dname "CN=Android Debug,O=Android,C=US" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "生成 debug keystore 失败" }
}

$OutPath = Join-Path $Root $Out
New-Item -ItemType Directory -Force -Path (Split-Path $OutPath) | Out-Null
& (Join-Path $BuildTools "apksigner.bat") sign `
  --ks $keystore --ks-pass pass:android --key-pass pass:android `
  --ks-key-alias androiddebugkey --v4-signing-enabled false `
  --out $OutPath (Join-Path $Work "aligned.apk")
if ($LASTEXITCODE -ne 0) { throw "apksigner 签名失败" }

Write-Host "==> 校验"
& (Join-Path $BuildTools "apksigner.bat") verify --print-certs $OutPath
if ($LASTEXITCODE -ne 0) { throw "apksigner verify 失败" }

$size = [math]::Round((Get-Item $OutPath).Length / 1KB, 0)
Write-Host ""
Write-Host "APK 已生成：$OutPath（$size KB）"
Write-Host "安装：adb install -r `"$OutPath`""
exit 0
