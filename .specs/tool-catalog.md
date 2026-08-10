# Microtools Suite Catalog Specification

This document provides a detailed breakdown of the initial developer-authored microtools catalog organized across four primary categories: **Text Manipulation**, **Web Development**, **File Previewing**, and **File Conversion**.

All tools implement `MicrotoolDefinition` and register their metadata with `ToolRegistryService`. Tools requiring heavy background processing manage their own internal Web Worker / WebAssembly instance.

---

## 1. Text Manipulation Category

| Tool Name | Tool ID | Primary Input | Primary Output | Monaco Integration | Worker Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **JSON / YAML / TOML Studio** | `text-json-studio` | Monaco Text Editor (JSON/YAML/TOML) | Formatted Monaco Code / Structural Tree | Yes (Validation & Format) | Direct Main Thread |
| **Regex Playground & Explainer** | `text-regex-playground` | Regex String + Target Text | Live Highlighted Matches + Group Table | Yes (Matches View) | Direct Main Thread |
| **Base64, URL & JWT Inspector** | `text-jwt-inspector` | Encoded String / JWT Token | Decoded JSON Payload + Header + Expiry | Yes (JSON Payload) | Direct Main Thread |
| **Code & Text Diff Studio** | `text-diff-studio` | Original Text + Modified Text | Monaco Side-by-Side / Unified Diff | Yes (Monaco Diff Editor) | Direct Main Thread |
| **Case & String Transformer** | `text-case-transformer` | Raw String | Camel, Snake, Kebab, Title, Slug, Sorted | No (Plain Inputs) | Direct Main Thread |
| **Markdown Studio** | `text-markdown-studio` | Markdown Text | Live Rendered HTML / Monaco HTML | Yes (Markdown Input) | Direct Main Thread |

### Key Tool Specifications

#### A. JSON / YAML / TOML Studio (`text-json-studio`)

- **Features**: Live formatting, minification, syntax error detection with inline line numbers, two-way conversion between JSON, YAML, and TOML formats.

- **Mobile UX**: Top tab bar switching between `Format`, `Minify`, `Convert to YAML`, and `Convert to TOML`. Options drawer for indentation size (2 or 4 spaces).

#### B. Base64, URL & JWT Inspector (`text-jwt-inspector`)

- **Features**: Paste a JWT token to instantly parse and validate header and payload. Highlights signature status, issuer (`iss`), subject (`sub`), and calculates expiration timestamp countdown (`exp`).

- **Mobile UX**: Responsive breakdown cards showing Header (blue card), Payload (green card), and Expiry status (red/green badge).

#### C. Code & Text Diff Studio (`text-diff-studio`)

- **Features**: Powered by Monaco Diff Editor (`<microtools-monaco-diff>`). Highlights line additions, deletions, modified words, and character diffs. Supports swapping left/right inputs.

---

## 2. Web Development Category

| Tool Name | Tool ID | Primary Input | Primary Output | Mobile Visual Controls | Worker Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CSS Flexbox & Grid Generator** | `web-flex-grid` | Layout Sliders / Select Controls | Visual Interactive Box + CSS Code | Yes (Visual Canvas) | Direct Main Thread |
| **SVG Optimizer & Cleaner** | `web-svg-optimizer` | Raw SVG Code / Uploaded File | Optimized SVG Preview + Clean Code | Yes (Visual Preview) | Plugin Worker (SVGO) |
| **Color Contrast & Palette Checker** | `web-color-palette` | Foreground & Background Color | WCAG Score (AA/AAA) + Shades Palette | Yes (Color Pickers) | Direct Main Thread |
| **Cron Expression Inspector** | `web-cron-inspector` | Cron Syntax String (`* * * * *`) | Human Explanation + Next 10 Times | Yes (Preset Buttons) | Direct Main Thread |
| **HTTP Headers & Status Lookup** | `web-http-lookup` | Status Code / Header Name | Comprehensive Spec Guide + Example | Yes (Search List) | Direct Main Thread |

### Key Tool Specifications

#### A. CSS Flexbox & Grid Visual Generator (`web-flex-grid`)

- **Features**: Interactive touch handles for adjusting `flex-direction`, `justify-content`, `align-items`, `gap`, `grid-template-columns`. Generates clean, vendor-prefix-free CSS and HTML structure.

#### B. SVG Optimizer & Cleaner (`web-svg-optimizer`)

- **Features**: Encapsulates an internal Web Worker running SVGO. Removes redundant metadata, hidden elements, empty attributes, and collapses paths without blocking the UI thread. Shows side-by-side file size savings (% reduction).

#### C. Color Contrast & Palette Checker (`web-color-palette`)

- **Features**: Calculates exact contrast ratio adhering to WCAG 2.1 standards. Displays pass/fail badges for Normal Text (AA/AAA) and Large Text (AA/AAA). Generates accessible color palettes with HSL adjustments.

---

## 3. File Previewing Category

| Tool Name | Tool ID | Primary Input | Primary Output | Touch Controls | Worker Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Image EXIF & Metadata Inspector** | `preview-exif-inspector` | Image File (JPEG, PNG, HEIC) | EXIF Metadata Cards + GPS Map Link | Yes (Pinch Zoom) | Plugin Worker (EXIF Parser) |
| **Audio Waveform Visualizer** | `preview-audio-waveform` | Audio File (MP3, WAV, OGG) | Dynamic Canvas Waveform + ID3 Tags | Yes (Touch Scrubber) | Plugin Worker (Audio Decode) |
| **PDF Inspector & Page Extractor** | `preview-pdf-inspector` | PDF File | Page Thumbnail Grid + Metadata | Yes (Page Swiper) | Plugin Worker (PDF.js) |
| **Hex & Binary Inspector** | `preview-hex-inspector` | Any File (Binary/Text) | Hexadecimal Grid + ASCII Sidebar | Yes (Virtual Scroll) | Direct Main Thread |

### Key Tool Specifications

#### A. Image EXIF & Metadata Inspector (`preview-exif-inspector`)

- **Features**: Plugin Worker parses camera model, lens parameters, ISO, aperture, shutter speed, creation timestamp, and embedded GPS coordinates off the main thread.

#### B. Hex & Binary Inspector (`preview-hex-inspector`)

- **Features**: Virtualized high-performance hex viewer displaying byte offsets, hex representation (`0x00 - 0xFF`), and printable ASCII characters. Allows searching for byte patterns or magic numbers (PNG header, ZIP header, PDF header).

---

## 4. File Conversion Category

| Tool Name | Tool ID | Primary Input | Primary Output | Technology | Worker Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Image Format Transcoder** | `convert-image-transcoder` | Image File (PNG, JPEG, WebP, GIF) | Converted Image Download (WebP/AVIF) | HTML5 Canvas / WASM | Plugin Worker (OffscreenCanvas/WASM) |
| **Data Converter (CSV/JSON/XML)** | `convert-data-converter` | CSV / JSON / XML File | Transformed Data File + Monaco Editor | Fast Parser | Direct Main Thread |
| **Markdown Document Exporter** | `convert-markdown-exporter` | Markdown Text | Styled PDF / HTML File | HTML5 Print / Canvas | Direct Main Thread |

### Key Tool Specifications

#### A. Image Format Transcoder (`convert-image-transcoder`)

- **Features**: Converts images locally between PNG, JPEG, WebP, and AVIF formats with quality adjustment slider (0% to 100%), dimension resizing, and side-by-side visual comparison preview.

- **Worker Encapsulation**: The plugin creates an internal Web Worker utilizing `OffscreenCanvas` or WebAssembly for zero-copy array buffer transfers and non-blocking image transcoding.

#### B. Data Converter (CSV <-> JSON <-> XML) (`convert-data-converter`)

- **Features**: Custom delimiter selection (comma, tab, pipe, semicolon), auto-detect headers, JSON array flattening, XML node parsing. Monaco Editor outputs converted structure for instant copying or file download.
