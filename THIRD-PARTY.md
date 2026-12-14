# Third-party notices

QRH 使用以下浏览器端第三方库。它们以独立文件放在 `vendor/`，不经过构建步骤；许可证原文随库保留。

| 库 | 版本 | 用途 | 许可证 |
| --- | --- | --- | --- |
| [KaTeX](https://katex.org/) | 0.16.11 | 渲染 LaTeX 公式为 MathML | MIT |
| [PDF.js](https://mozilla.github.io/pdf.js/) | 3.11.174 | 从 PDF 提取文字 | Apache-2.0 |
| [fflate](https://github.com/101arrowz/fflate) | 0.8.2 | 解压 DOCX（ZIP） | MIT |

对应许可证：

- `vendor/katex/LICENSE`
- `vendor/pdfjs/LICENSE`
- `vendor/fflate/LICENSE`

QRH 自身代码以 MIT 发布，详见根目录 `LICENSE`。第三方库仍归各自作者所有。

- [7z-wasm](https://github.com/use-strict/7z-wasm) 1.2.0 · 7z/RAR extraction · LGPL-2.1 / unRAR license
  - `vendor/7z/License.txt`, `vendor/7z/unRarLicense.txt`
