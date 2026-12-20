# QRH · Quick Review Helper

[简体中文](README.md) | **English**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**Live demo**: <https://charaers.github.io/qrh-player/> · [GitHub Releases](https://github.com/Charaers/qrh-player/releases)

> The main site is **3.1 Beta (Pre-release)**. **3.0 remains the latest stable**; 3.1 Beta is never marked as latest.

**QRH is a local-first practice player for custom question banks.** Import a QBF / JSON / CSV bank and practice by chapter, type or topic; QRH tracks wrong answers, schedules review and shows mastery. It runs in the browser, as an offline PWA, and as an Android APK. Data stays on your device.

QRH also publishes **QBF 2.1 (Question Bank Format)**, an open bank format that models, scripts and authors can generate. The player only imports, grades, schedules and reports; you can switch players, generators or devices without rewriting the bank.

![Home](_preview/home.png)

## 30-second start

1. Open `index.html` (Chrome / Edge / Firefox; no install needed).
2. Click **Load sample banks**, or drag a `.qbf.json` / `.json` / `.csv` file onto the page.
3. Pick a practice mode. Wrong answers enter the wrong book; due questions appear in **Due today**.

> Shortcuts: `index.html?demo=1` loads samples; `index.html?demo=1&practice=1` starts a random session.

> See [CHANGELOG.md](CHANGELOG.md) for release notes.

## Ways to use QRH

| Form | How | Status |
| --- | --- | --- |
| Browser / single file | Open `index.html`, or a file in `dist/` | ✅ |
| PWA | Host on HTTPS → Add to Home Screen | ✅ |
| Android APK | Install [`dist/QRH-3.0.apk`](dist/QRH-3.0.apk) (latest stable; QBF 2.1 media, settings, bilingual) | ✅ Stable |
| 3.1 Beta | [v3.1-beta Release](https://github.com/Charaers/qrh-player/releases/tag/v3.1-beta) (pre-release; Advanced Intelligence) | 🧪 Pre-release |
| iOS IPA | Requires macOS + Xcode + Apple signing | ⛔ Not included; see [mobile/README.md](mobile/README.md) |

The APK uses a **debug signature** and can be sideloaded for personal use. Rebuild with:

```powershell
powershell -ExecutionPolicy Bypass -File tools/build-apk.ps1
```

Requires JDK 17/21 and Android SDK (`platforms;android-34`, `build-tools;34.0.0`). The script uses `aapt2 / javac / d8 / zipalign / apksigner` directly; no Gradle or Android Studio required.

**iOS**: an installable IPA must be built with Apple's iOS SDK and signed with a developer certificate and provisioning profile. Windows cannot produce an installable IPA. Use the PWA in Safari for now, or follow the Xcode steps in [mobile/README.md](mobile/README.md) on a Mac.

## PWA

The deployable PWA is in `dist/pwa/` (3.1 Beta); the zip is [`dist/QRH-3.1-beta-PWA.zip`](dist/QRH-3.1-beta-PWA.zip) (approx. 2223 KB, includes PDF.js / KaTeX). The stable 3.0 PWA is in `dist/pwa-3.0/`:

- **Deploy**: upload `dist/pwa` to any HTTPS static host (use `dist/pwa-3.0` for stable) (Netlify Drop, GitHub Pages, Vercel, Cloudflare Pages).
- **Preview locally**: `node tools/serve.js 8080 --dir dist/pwa` (use `dist/pwa-3.0` for stable) (Service Workers only work on `localhost`, not LAN HTTP).
- **Install**: iPhone Safari → Share → Add to Home Screen; Android Chrome → menu → Install app / Add to Home Screen.
- **Offline**: the Service Worker caches all assets after the first visit.
- Rebuild with `node tools/build-pwa.js`; bump `CACHE` in `sw.js` when assets change.

## AI-generated banks (DeepSeek / any OpenAI-compatible API)

On Android, QRH uses a native HTTP bridge for the configured API, avoiding WebView CORS; both https and http are supported (only use cleartext http on a trusted network). Android's file picker accepts any type, and Add folder uses the system document-tree picker recursively.

Open **Import bank** and use the AI section:

- **Download the QBF kit**: [题库规则一键包.md](题库规则一键包.md) (one file; upload it to a model)
- **Open DeepSeek**: pre-fills a strict JSON prompt and copies it to the clipboard; the kit and material still need manual upload because of browser security
- **Material adaptation skill**: built-in rules for question banks, exams, textbooks, notes, slides, tables, JSON/CSV, PDFs, scans, images, audio/video transcripts, archives and mixed materials, including answer-key alignment, type preservation/mapping, sub-question splitting, stem/option normalization, chapter sources and full coverage.
- **Structured JSON direct read**: QBF, legacy questions, and compact {course,count,q:[...]} banks are converted and imported in full, without AI rewriting, preventing 1600+ question truncation.
- **Generate with API**: choose a provider, Base URL, model and API key, add any files or whole folders (RAR / 7z archives, video frames and audio transcription) (text, PDF, Word, PPT, Excel, EPUB, ZIP, images, audio, etc.; with DeepSeek, audio is transcribed through its ASR endpoint); QRH detects the count, generates QBF, validates, repairs and imports. Supports DeepSeek, OpenAI, Qwen, Moonshot, OpenRouter and Ollama-compatible endpoints
- **Copy the kit**: copies the full Markdown for pasting into any model

The API key is optional to remember and is stored only in the local browser; it is never written into the bank or backups. Full configuration and troubleshooting: [standard/ai-api.md](standard/ai-api.md).

The kit makes “JSON only” the highest-priority rule: no preamble, no code fences, no headings, lists, tables, multiple JSON documents, comments, ellipses or placeholders. It repeats “first character `{`, last character `}`” at the end. The importer can also extract JSON from surrounding text or code fences.

Kit contents: QBF 2.1 fields, five question types, grading rules, IDs/tags/important conventions, material rules, a self-check list, a complete example and a machine-readable schema.

Source: [standard/llm-kit.md](standard/llm-kit.md); generator: `node tools/build-llm-kit.js`.

## Built-in guide and language switch

Every major surface has a **?** button:

- Top bar **? Guide**: home, practice modes and learning overview
- Import, AI, practice, answer sheet, browse, notes, tag groups, report, editor and backup each have a contextual guide
- **API key help** in the AI dialog links to DeepSeek / OpenAI / Qwen / Moonshot / OpenRouter / Ollama consoles, Base URLs and model examples
- **Advanced Intelligence guide** covers consent, data scope, manual analysis and starting a plan

Use the **EN / 中文** button in the top bar to switch the interface and guides instantly. The choice is saved; bank content (stems, options, notes) stays in its original language.

## Settings

Use the **⚙ Settings** button in the top bar:

- Chinese / English
- Learning overview follows filters
- Practice timer
- Advanced Intelligence (3.1 Beta only)
- Backup / restore / reset progress
- Version, QBF 2.1 standard and format help

## Advanced Intelligence (Beta)

**Advanced Intelligence Beta** lives in the Settings page and is available only in the 3.1 Beta pre-release; 3.0 stable does not include it. It is off by default.

- **Master switch off by default**: no data is sent, no API call is made, and grading, the wrong book, mastery, smart selection and the 3.0 workflow are unchanged
- **Explicit consent page**: data scope, third-party API, cost and copyright notice must be read and accepted before enabling
- **Granular switches**: error diagnosis, study plan, auto-analysis after practice, plus data scope for stems, options, answers, explanations and notes
- **Manual constraints**: AI only suggests; you must click Analyze and generate plan and Start AI plan; it never changes grading, mastery, the wrong book or bank content
- **Limits**: 5–50 questions per run and 1–10 calls per day; results are cached and no new request is made after disabling. A default-off "Remove all call limits" switch removes daily, per-analysis and per-question limits; API costs may increase
- **Phase 2 scope**: AI error diagnosis plus a personalized plan; no automatic variant-question generation yet
- **API key**: local only; use a remembered key or a temporary key that is never written to state or backups

With the master switch off, the existing workflow is the same as 3.0 apart from the new Settings entry.

## Import from an API / URL

Besides files and paste, QRH can import from any HTTP(S) endpoint that returns QBF / JSON / CSV:

- Import dialog → **Import from API / URL**
- Auto-import on load: `index.html?import=<URL-encoded address>`; add `practice=1` to start immediately
- In-page: `window.QRH.importBank(data, { force: true })` or `window.QRH.importFromUrl(url)`
- A zero-dependency server is included:

```bash
node tools/qbf-api-server.js --port 8787 --data ./data/banks --token my-secret
```

It exposes `POST /api/banks` and returns an `importUrl` for QRH. See [standard/api.md](standard/api.md) for CORS, tokens and automation.

## QBF 2.1

QBF = **Q**uestion **B**ank **F**ormat, designed for player/bank separation and reliable model generation:

- Explicit types (`single / multiple / judge / fill / short`)
- Stable IDs for banks and questions, so progress survives updates and device changes
- One canonical shape per type: boolean judge answer, array for multiple choice, accepted-answer array for fill
- Three-level tags: `type` → `chapter` + `tags` → `important` (default false, shown only when true)
- Sub-banks grouped by `chapter`, or merged with `meta.groups` as `{title, chapters}`; the player supports multi-select
- Strict validation with error codes (`QBF001`…), JSON paths, and machine-readable schema
- Multi-blank fill: `blanks` array plus `{{1}}` / `{{2}}` placeholders in the stem
- Figures and media: `images` (up to 9 with `alt` / `caption`), legacy `image`, Markdown images, and inline `{{media:image|URL|alt}}`, `{{media:audio|URL|title}}`, `{{media:video|URL|title}}` directives that freely mix with text and formulas
- Text fields support safe Markdown and LaTeX; unknown fields are warnings; 1.x stays backward compatible
- Fill supports multiple blanks through `blanks`, with `{{1}}`, `{{2}}` placeholders in the stem

Minimal example:

```json
{
  "format": "qbf",
  "version": "2.0",
  "id": "bank.demo.minimal",
  "meta": { "title": "Minimal bank" },
  "questions": [
    {
      "id": "q001",
      "type": "single",
      "stem": "1 + 1 = ?",
      "options": ["1", "2", "3"],
      "answer": "B"
    }
  ]
}
```

| Resource | Location |
| --- | --- |
| Specification | [standard/QBF-2.1.md](standard/QBF-2.1.md) |
| JSON Schema | [standard/qbf-2.1.schema.json](standard/qbf-2.1.schema.json) |
| LLM prompt | [standard/llm-prompt.md](standard/llm-prompt.md) |
| Examples | [standard/examples/](standard/examples/) |

### Generate → validate → repair

```bash
# 1. Save model output as bank.qbf.json
node tools/qbf-cli.js validate bank.qbf.json

# 2. Send the error list back and ask the model to fix only those fields

# 3. Pack a single-file player for students
node tools/qbf-cli.js pack bank.qbf.json -o dist/my-bank.html
```

More commands:

```bash
node tools/qbf-cli.js stats bank.qbf.json
node tools/qbf-cli.js convert legacy.json --to qbf -o new.qbf.json
node tools/qbf-cli.js convert bank.qbf.json --to legacy -o legacy.json
```

## Player features

- **Five types**: single choice, multiple choice, true/false, fill-in (single or multiple blanks), short answer (self-assessed with keyword hints)
- **Click to answer**: single choice and true/false grade immediately; multiple choice, fill and short answer use Submit
- **Type filters**: independent switches with live counts; practice and smart recommendations follow the selection
- **Smart practice**: wrong > due > weak > learning > new > familiar, with important questions weighted; default 20 per round
- **Mastery**: new → weak / learning → familiar (≥2 correct, ≥70%) → mastered (≥4 correct, 3 in a row, ≥80%, not in wrong book); wrong answers drop back to weak
- **Three-level tags**: type (automatic) → topic (`chapter` + `tags`) → important (`important`)
- **Sub-banks**: automatic by chapter or custom via `meta.groups`; multi-select sub-banks and chapters
- **Import**: QBF 2.1, legacy JSON, CSV / TSV (Excel paste), drag and drop, multiple files, API / URL; UTF-8 and GBK
- **AI generation**: QBF kit, DeepSeek shortcut, or any OpenAI-compatible API; any file or folder input; auto count, batched generation, validation, repair and import
- **Seven modes**: smart, in order, random, wrong answers, due today, bookmarks, new only; chapter / topic / mastery filters and per-round count
- **Review schedule**: 1 day → 3 days → ease-based intervals (simplified SM-2); wrong answers return the same day and enter the wrong book; two correct in a row removes them
- **Stats**: accuracy overall and by chapter, weak topics, mastery breakdown, daily practice, streak
- **Export**: QBF 2.1, full backup and restore
- **UI**: responsive desktop/mobile, dark mode, keyboard shortcuts (`A–D` / `1–9`, `Enter`, `←` `→`, `S`)
- **Figure and media questions**: QBF 2.1 `images` (up to 9, `alt` / `caption`), legacy `image`, Markdown images, and inline `{{media:audio|URL|title}}` / `{{media:video|URL|title}}` media in stems / options / explanations; the player includes audio/video controls and captions, and the editor supports figures
- **Rich text**: safe Markdown in stems, options, answers, explanations and notes; raw HTML is forbidden
- **LaTeX**: `$...$`, `$$...$$`, `\(...\)`, `\[...\]` rendered locally with KaTeX
- **Language switch**: switch in Settings; the choice is saved. Bank content stays in its original language
- **Advanced Intelligence (Beta)**: 3.1 Beta only; off by default, consent required, and manually started only; never changes grading or mastery
- **Version footer**: PWA, single-file and Android builds show `QRH 3.0` or `QRH 3.1 Beta` plus the edition at the bottom; Android hides keyboard shortcut tips

## Project layout

```text
qrh/
├─ index.html                  # Player entry
├─ styles.css                  # Light / dark / responsive styles
├─ core.js                     # Parsing, grading, scheduling, mastery, selection, stats
├─ qbf.js                      # QBF 2.1 reference validator / converter / exporter
├─ llm-kit.js                  # Inlined QBF kit (generated)
├─ 题库规则一键包.md             # Uploadable QBF kit
├─ app.js                      # UI logic
├─ vendor/i18n.js              # English UI layer
├─ samples.js                  # Inlined sample banks (generated)
├─ manifest.webmanifest        # PWA manifest
├─ sw.js                       # Service Worker
├─ vendor/                     # KaTeX / PDF.js / fflate (offline)
├─ standard/                   # QBF spec, schema, prompt, examples
├─ tools/                      # Build, CLI, API server, tests
├─ mobile/                     # Android WebView shell / build guide
├─ dist/                       # Prebuilt APK + single-file players
└─ tests/                      # Unit + headless browser tests
```

## Data and privacy

- All data lives in browser `localStorage` (key `qrh.state.v1`); QRH does not upload it.
- Advanced Intelligence is off by default; only after consent and a manual analysis does QRH send the selected data to your configured third-party API.
- Bank files contain no progress and can be shared safely.
- Clearing browser data or uninstalling the app removes progress; use **Back up all data** before switching devices.
- Multi-device sync means manually moving QBF banks + backup files; object storage sync can be added later.

## Development

```bash
node tests/core.test.js        # Core logic
node tests/qbf.test.js         # QBF standard / reference implementation
node tests/api-server.test.js  # QBF API server
node tests/ui-smoke.js         # Headless browser: import, grading, PWA, single file
node tools/build-samples.js    # Regenerate samples / QBF examples / CSV templates
node tools/build-llm-kit.js    # Regenerate the QBF kit
node tools/build-pwa.js        # Build dist/pwa

# Android APK (JDK 17/21 + Android SDK 34; see mobile/README.md)
powershell -ExecutionPolicy Bypass -File tools/build-apk.ps1
```

- `core.js` and `qbf.js` are zero-dependency UMD modules (`window.QuizCore` / `window.QBF`; `require` in Node).
- `tests/ui-smoke.js` drives Chrome via CDP and writes screenshots to `_preview/`.
- Only edit player files at the repo root; `mobile/www` is generated by `tools/build-mobile.js`.
- The APK combines the native WebView shell in `mobile/android-shell` with a single-file player from `dist/`.

## Known limitations

- Multi-blank fill, LaTeX and safe Markdown are supported; raw HTML and a visual formula editor are not.
- Advanced Intelligence Beta only diagnoses and plans; it does not generate variant questions yet and needs network/API access.
- No accounts or cloud sync; PWA install requires HTTPS.
- No built-in timed mock exam yet.
- Possible next steps: OCR import, richer Word/Excel import, class/parent reports and automatic filesystem backup.

## Content licensing

- Sample banks are for demonstration only; their content remains with the original authors.
- When redistributing third-party banks, follow the original license and record it in QBF `meta.source` / `meta.license`.

## Legacy versions

<details>
<summary>Show 2.9 / 2.8 and legacy QBF specifications</summary>

- [2.8.0](https://github.com/Charaers/qrh-player/releases/tag/v2.8.0): previous stable
- [2.9.0 Beta](https://github.com/Charaers/qrh-player/releases/tag/v2.9.0-beta): early Advanced Intelligence beta
- Legacy protocols: [QBF 2.0](standard/QBF-2.0.md), [QBF 1.1](standard/QBF-1.1.md), [QBF 1.0](standard/QBF-1.0.md)

</details>

## License

QRH code is released under the **MIT License**, `Copyright (c) 2026 QRH contributors`; see [LICENSE](LICENSE). MIT covers QRH code only, not third-party bank content.

Bundled KaTeX, PDF.js and fflate remain under their respective licenses; see [THIRD-PARTY.md](THIRD-PARTY.md).
