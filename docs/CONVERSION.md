# 本地文件互转 / Local file conversion

The deployed website provides a separate PDF / DOCX / DOC conversion
page, `converter.html`, linked from the paper formatter's top navigation.
It does not apply an MLA/APA template, edit your original file, or replace the
paper formatter's current result. The website supports sequential batch
conversion, local ZIP download and optional OCR for scanned PDF pages.
Existing native installers are v2.5.0.

## 中文

### 扫描页本地识别

PDF 转 Word 时可以启用本地 OCR。选择 PDF 和 Word 目标格式后，
勾选“识别扫描页中的文字”，再选择英文、简体中文或中英混合并开始转换。
文字可提取的页面继续使用已有的文字重建流程；没有可提取文字的页面尝试
识别，并将结果写入可编辑的 Word。批量任务也可启用，逐个文件处理。

PDF 渲染、识别引擎和所选语言数据只在启用后按需下载，文稿内容不上传。
识别组件与语言数据将尝试在浏览器中缓存，清除缓存或浏览器拒绝保存时需要
重新下载。首次下载和识别需要时间及内存；离线使用取决于所需资源是否已
完整缓存。OCR 文字可能有错误，扫描图片也可能被保留在识别文字之后，
导致内容重复或增页；复杂版式、表格、公式、阅读顺序和文字都要人工核对。

识别界面列明开源项目和作者：[Tesseract.js](https://github.com/naptha/tesseract.js)
源码署名 Kevin Kwok、Guillermo Webster、Jerome Wu 及贡献者，底层使用
[Tesseract OCR](https://github.com/tesseract-ocr/tesseract)，PDF 页面由
[Mozilla PDF.js](https://github.com/mozilla/pdf.js) 及其贡献者的项目渲染。
项目及语言数据的完整许可与来源随构建一起提供。

### 已发布的转换功能

独立转换页支持一次选择多个文件，统一选择目标格式后依次转换。
每个文件分别显示状态、错误和转换提醒；与目标格式相同的文件会跳过。
成功的结果既可单独下载，也可在本机打包成 ZIP 一次下载；重名结果会
自动区分。取消会停止当前转换及后续任务，已完成的结果仍可下载。
批量最多 20 个文件，每个文件最多 20 MiB，输入和保留的结果分别最多
100 MiB。文件和结果始终在浏览器内处理。

静态网页版的“文件互转”支持六个方向：DOCX → PDF、DOCX → DOC、
DOC → PDF、DOC → DOCX、PDF → DOCX、PDF → DOC。
从首页顶部点击“PDF / Word 文件互转”，或直接打开 `converter.html`。
独立页面直接显示文件选择与“转换为”选项，无需展开，也不需要填写论文信息。
选取文件，选择目标格式，明确点击转换，再下载结果。文稿内容不上传。
文件上限为 20 MiB；PDF 上限为 200 页，并限制每页解压内容与总文字数。

Word 格式转换使用真正的 LibreOffice WebAssembly 引擎，不是修改扩展名。
转换组件附带开放许可的中文字体；没有原文字体时仍可能发生替换。
第一次 Word 格式转换需要下载较大的程序文件、分配较多内存，建议使用
内存充足的桌面浏览器。PDF → DOCX 只加载较小的本地 Python/PDF 引擎。
正式网站继续按需并发加载 gzip 分片，支持先前已缓存的原始分片；
没有 `DecompressionStream` 的浏览器使用原始分片。压缩字节和还原字节
分别验证大小与 SHA-256，取消仍会中止加载。性能样本与验收状态见
[v2.11.1 验证记录](TESTING-v2.11.1.md)。
页面与 Worker 必须通过 HTTPS 或 localhost 提供，并开启 COOP/COEP；
不支持的浏览器会显示提示。取消会销毁正在运行的引擎实例。

**PDF 转 Word 重建可编辑文字。** 提取出的文字可编辑，插入原 PDF 页间
分隔；原有栏位、表格结构、字体和复杂版式不会还原。扫描 PDF 没有可提取
的文字时可启用上文的本地 OCR。
部分无文字页面可能保留图片或留下空白页，并给出提醒。加密 PDF 不尝试解密。

**v2.12.0** 尝试保留符合条件的 JPEG 和 8 位 RGB／灰度
Flate 直接嵌入图片，放在对应页文字之后；图片会按空间
缩放，不保证原有位置或版式。同页多个互不重叠且没有后续绘制内容遮挡
的符合条件图片可尝试保留；很多图文混排、裁剪、透明、旋转、隐藏或覆盖
等情况可能跳过图片。其他格式、透明蒙版、Form 和内联图片等也可能遗漏；
检测到遗漏会提示核对，但不能保证识别所有情况。可见性检测无法覆盖 PDF
的所有语义，结果可能显示原 PDF 中被裁掉或隐藏的图片内容，分享前请
对照原文件检查。JPEG 仅检查部分结构和结束标记，不能保证发现内部
损坏。表格与复杂版式仍不还原，没有文字的扫描件仍需 OCR。请同时核对
文字、阅读顺序和布局。

**DOC/DOCX 转换也可能改变版式。** 缺失字体可能被替换，旧版 DOC
不能保留所有现代 Word 功能。请检查页数、表格、公式和页眉页脚。
转换器不执行宏，不更新文档外链；含外部资源的 DOCX 会被拒绝。

桌面源码中从“文件 → PDF / DOCX / DOC 文件互转”打开独立窗口。
PDF 文字重建需要 pypdf，Word 格式转换还需要在本机安装 LibreOffice；
可用 `FORMCAPY_SOFFICE` 指向 `soffice` 可执行文件。没有安装依赖时会
明确提示，不会改用云服务。现有 v2.5.0 安装包不含这个入口。

## English

### Local OCR for scanned pages

PDF-to-Word conversion supports optional local OCR.
After choosing a PDF and a Word output format, enable OCR and choose English,
Simplified Chinese, or both. Pages with extractable text use the existing
reconstruction path; pages without extractable text are sent to local OCR and
the recognized text is added to the editable Word result. Batch conversions
run sequentially. The checkbox controls whether OCR runs.

PDF rendering, recognition components and selected language data download
on demand only when enabled. Documents are not uploaded. The browser attempts
to cache these resources; clearing or rejecting the cache requires another
download, and offline use depends on a complete cache. The first run requires
time and memory. OCR text may be wrong; scanned images may also be retained
after the recognized text, duplicating content or adding pages. Review the text,
reading order, formulas, tables and layout.

The interface credits [Tesseract.js](https://github.com/naptha/tesseract.js),
whose source names Kevin Kwok, Guillermo Webster, Jerome Wu and contributors;
the underlying [Tesseract OCR](https://github.com/tesseract-ocr/tesseract)
project; and [Mozilla PDF.js](https://github.com/mozilla/pdf.js) and its
contributors. Full license and source notices for the projects and language
data accompany the build.

### Released converter

The standalone converter supports selecting up to 20 files and converting
them sequentially to one output format. Each item shows its own status, error
and warnings; files already in the selected format are skipped. Successful
outputs can be downloaded individually or collected in a locally generated
ZIP with unique names. Cancel stops the current and remaining conversions,
while completed outputs remain available. Each input is limited to 20 MiB;
the total inputs and retained outputs are each limited to 100 MiB. Documents
and outputs stay in the browser.

The independent converter supports all six directions between PDF, DOCX and
Word 97–2003 DOC. Select a file and a different output format, explicitly start
conversion, then download. The static website processes document bytes in the
browser. No conversion API, account or document upload is used.

Word conversion runs the real LibreOffice WASM filters. Its large pinned
runtime loads only after a conversion is requested; use a desktop browser with
ample memory. An open CJK font is included for Chinese text; missing source
fonts can still be substituted. PDF-to-DOCX uses the existing Pyodide worker and pypdf instead.
The page needs HTTPS/localhost and cross-origin isolation (COOP/COEP headers).
The office runtime is excluded from the initial app-shell precache.
The deployed website fetches gzip chunks with bounded concurrency;
previously cached uncompressed chunks remain usable. Browsers without
`DecompressionStream` use the original chunks. Both compressed and decoded
bytes are checked against pinned size and SHA-256. See [v2.11.1 verification](TESTING-v2.11.1.md)
for measured scope and passed local, public preview and production acceptance.

The PDF-to-Word converter reconstructs editable text with page breaks. It does
not reconstruct columns, tables, fonts or the original layout. v2.12.0 attempts to retain
eligible direct JPEG or 8-bit RGB/grayscale Flate embedded images after the
page's text. Multiple eligible images may be retained if they do not overlap
and have no later painting obscuring them. Many mixed layouts and cropped,
transparent, rotated, hidden or covered images may be skipped; other formats, transparency masks, Forms and
inline images can also be omitted. Detected omissions are disclosed, but not
every omission can be identified. Visibility checks cannot cover every PDF
visibility semantic; the result may reveal image content hidden or cropped in
the original, so compare it before sharing. JPEG checks inspect some structure
and the end marker but cannot guarantee detection of internal corruption.
Images may be scaled and original positions are not restored. Tables and complex
layouts are still not reconstructed. Enable local OCR for image-only documents.
Pages without extractable text are disclosed. Encrypted PDFs are rejected.
Word layouts can also change because of font substitution and legacy DOC
feature limits. Always review the result.

Input files are bounded at 20 MiB. PDF processing is limited to 200 pages,
bounded page content and bounded extracted text. Source files are not changed.
Changing the input or output format invalidates the previous download. Cancel
terminates the active engine and late results cannot replace a later result.

The native source app exposes the same conversion routes through its File
menu. It uses local pypdf and an installed LibreOffice executable. Set
`FORMCAPY_SOFFICE` if LibreOffice is outside its usual installation path;
`FORMCAPY_TEMP_DIR` can select a local work directory. No cloud fallback exists.

## Build and engine provenance

Run the existing static builder from the repository root:

```powershell
.venv\Scripts\python.exe scripts/build_browser_static.py --out dist/formcapy-v2.12.0-preview
```

The office preparer verifies the snapshot pinned in `browser/office-runtime.json`
and splits large WASM/data resources below the hosting file limit. Conversion
program files are served from the same origin as the app. The generated
`runtime/office/runtime.json` and `licenses/office/` record provenance, hashes,
original license texts and source links. Keep these with the build.

The generated `_headers` includes `Cross-Origin-Opener-Policy: same-origin` and
`Cross-Origin-Embedder-Policy: require-corp`. A generic `python -m http.server`
does not set these headers and cannot run the office engine. Use the local
preview script described in the verification record.

See [LibreOffice/ZetaJS](https://github.com/allotropia/zetajs),
[UNO document loading](https://api.libreoffice.org/docs/idl/ref/structcom_1_1sun_1_1star_1_1document_1_1MediaDescriptor.html),
and [pypdf text extraction limits](https://pypdf.readthedocs.io/en/stable/user/extract-text.html).
