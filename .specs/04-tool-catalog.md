# Microtools Suite Catalog Specification

This document provides a detailed breakdown of the built-in microtools catalog organized across four primary categories: **Text Manipulation**, **Web Development**, **File Previewing**, and **File Conversion**.

All tools implement `MicrotoolDefinition` and register their metadata with `ToolRegistryService`. Tools are designed with **Internal Extensibility Registries** so developers can add new format providers, transformation handlers, syntax plugins, decoders, presets, and codecs without altering core view components.

---

## 1. Text Manipulation Category

### JSON / YAML / TOML Studio

- **Tool ID**: `text-json-studio`
- **Primary Input**: Monaco Text Editor (JSON / YAML / TOML)
- **Primary Output**: Formatted Monaco Code / Structural Tree
- **Monaco Integration**: Yes (Validation & Format)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `DataFormatRegistry` (Allows registering custom format providers such as XML, HCL, INI, BSON, CBOR, and MessagePack).
- **Description**: Provides live formatting, minification, syntax error detection with inline line numbers, and seamless two-way conversion between JSON, YAML, and TOML formats. Features mobile tab bar switching (`Format`, `Minify`, `Convert to YAML`, `Convert to TOML`) and a bottom options drawer for indentation settings.

### Regex Playground and Explainer

- **Tool ID**: `text-regex-playground`
- **Primary Input**: Regex Pattern String + Target Text
- **Primary Output**: Live Highlighted Matches + Group Extraction Table
- **Monaco Integration**: Yes (Matches View)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `RegexPresetRegistry` & `MatchTransformerRegistry` (Allows registering custom regex patterns like Email, IPv4/IPv6, SemVer, UUID, and custom match replacement handlers).
- **Description**: Interactive regular expression tester featuring real-time pattern matching, regex flag controls (global, multiline, case-insensitive), match group extraction, and visual regex explanation breakdown.

### Base64, URL and JWT Inspector

- **Tool ID**: `text-jwt-inspector`
- **Primary Input**: Encoded String / JWT Token
- **Primary Output**: Decoded JSON Payload + Header + Expiry Status
- **Monaco Integration**: Yes (JSON Payload)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `TokenDecoderRegistry` (Allows registering custom token payload decoders for SAML, OAuth2 Introspection, PASETO, Protobuf payloads, or CBOR Web Tokens).
- **Description**: Instantly parses and validates JWT tokens, Base64 strings, and URL-encoded strings. Displays token header and payload breakdown cards with signature verification status, issuer (`iss`), subject (`sub`), and expiration countdown (`exp`).

### Code and Text Diff Studio

- **Tool ID**: `text-diff-studio`
- **Primary Input**: Original Text + Modified Text
- **Primary Output**: Monaco Side-by-Side / Unified Diff
- **Monaco Integration**: Yes (Monaco Diff Editor)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `DiffPreprocessingRegistry` (Allows registering text normalization rules, whitespace ignore filters, and language-specific AST diff preprocessors).
- **Description**: High-performance text and code comparison utility powered by Monaco Diff Editor (`<microtools-monaco-diff>`). Highlights line additions, deletions, modified words, and character-level diffs with left/right input swap actions.

### Case and String Transformer

- **Tool ID**: `text-case-transformer`
- **Primary Input**: Raw String
- **Primary Output**: Transformed Text (Camel, Snake, Kebab, Title, Slug, Sorted)
- **Monaco Integration**: No (Plain Inputs)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `StringTransformerRegistry` (Allows registering custom transformation handlers like ROT13, Morse Code, HTML Entity Encode/Decode, Base64, Hex transform, and custom Regex replacers).
- **Description**: String utility for batch text transformations including camelCase, snake_case, kebab-case, Title Case, URL slugifier, line sorting, duplicate line removal, and line trimming.

### Markdown Studio

- **Tool ID**: `text-markdown-studio`
- **Primary Input**: Markdown Text
- **Primary Output**: Live Rendered HTML / Monaco HTML
- **Monaco Integration**: Yes (Markdown Input)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `MarkdownPluginRegistry` (Allows registering custom Markdown syntax extensions, KaTeX math rendering, Mermaid diagram rendering, footnotes, callouts, and shortcode expansion).
- **Description**: Feature-rich Markdown editor with GitHub Flavored Markdown (GFM) support, live HTML preview split-view, raw HTML export, and table generator tools.

---

## 2. Web Development Category

### CSS Flexbox and Grid Generator

- **Tool ID**: `web-flex-grid`
- **Primary Input**: Layout Sliders & Select Controls
- **Primary Output**: Visual Interactive Preview + CSS Code
- **Touch Controls**: Yes (Visual Canvas Controls)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `CssLayoutPresetRegistry` (Allows registering custom responsive layout templates, CSS framework exporter snippets like Tailwind/Bootstrap, and layout component presets).
- **Description**: Visual layout builder with touch-friendly controls for configuring `flex-direction`, `justify-content`, `align-items`, `gap`, and `grid-template-columns`. Generates clean, vendor-prefix-free CSS and HTML code ready for copy/export.

### SVG Optimizer and Cleaner

- **Tool ID**: `web-svg-optimizer`
- **Primary Input**: Raw SVG Code / Uploaded File
- **Primary Output**: Optimized SVG Preview + Clean SVG Code
- **Touch Controls**: Yes (Visual Preview)
- **Worker Usage**: Plugin Worker (SVGO)
- **Extensibility Point**: `SvgoPassRegistry` (Allows registering custom SVGO optimization plugins, path cleanup rules, and inline SVG component generators).
- **Description**: Encapsulates an internal Web Worker running SVGO to strip redundant metadata, hidden elements, empty attributes, and collapsed paths without blocking the UI thread. Provides side-by-side file size reduction statistics.

### Color Contrast and Palette Checker

- **Tool ID**: `web-color-palette`
- **Primary Input**: Foreground & Background Color
- **Primary Output**: WCAG Score (AA/AAA) + Accessible Shades Palette
- **Touch Controls**: Yes (Color Pickers)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `ColorHarmoniesRegistry` (Allows registering custom color harmony algorithms like Monochromatic, Analogous, Triadic, Split-Complementary, and custom theme token exports).
- **Description**: Calculates exact color contrast ratios adhering to WCAG 2.1 standards. Displays clear pass/fail compliance badges for Normal Text (AA/AAA) and Large Text (AA/AAA), along with an accessible shade palette generator.

### Cron Expression Inspector

- **Tool ID**: `web-cron-inspector`
- **Primary Input**: Cron Syntax String (`* * * * *`)
- **Primary Output**: Human Explanation + Next 10 Execution Times
- **Touch Controls**: Yes (Preset Buttons & Sliders)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `CronDialectRegistry` (Allows registering support for non-standard cron dialects such as AWS EventBridge, Quartz Cron, or Jenkins Cron).
- **Description**: Parses 5-part and 6-part cron expressions into plain English descriptions. Displays a preview grid of the next 10 scheduled execution timestamps alongside an interactive visual cron expression builder.

### HTTP Headers and Status Lookup

- **Tool ID**: `web-http-lookup`
- **Primary Input**: Status Code / Header Name
- **Primary Output**: Comprehensive Spec Guide + Example Header Format
- **Touch Controls**: Yes (Search List)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `HttpSpecRegistry` (Allows registering custom header specs, security policy templates like CSP/HSTS, or API framework mock response snippets).
- **Description**: Fast reference utility for HTTP response status codes (1xx, 2xx, 3xx, 4xx, 5xx) and standard request/response HTTP headers. Includes search indexing, specs summary, and header builder templates.

---

## 3. File Previewing Category

### Image EXIF and Metadata Inspector

- **Tool ID**: `preview-exif-inspector`
- **Primary Input**: Image File (JPEG, PNG, HEIC)
- **Primary Output**: EXIF Metadata Cards + GPS Map Link
- **Touch Controls**: Yes (Pinch Zoom & Touch Cards)
- **Worker Usage**: Plugin Worker (EXIF Parser)
- **Extensibility Point**: `MetadataTagParserRegistry` (Allows registering custom image metadata tag parsers for IPTC, XMP, DICOM medical imaging, or camera maker notes).
- **Description**: Uses an internal Web Worker to parse camera model, lens parameters, ISO, aperture, shutter speed, creation timestamp, color profile, and embedded GPS coordinates off the main thread with complete client-side privacy.

### Audio Waveform Visualizer

- **Tool ID**: `preview-audio-waveform`
- **Primary Input**: Audio File (MP3, WAV, OGG)
- **Primary Output**: Dynamic Canvas Waveform + ID3 Metadata
- **Touch Controls**: Yes (Touch Scrubber)
- **Worker Usage**: Plugin Worker (Audio Decode)
- **Extensibility Point**: `WaveformRendererRegistry` (Allows registering custom audio visualization renderers such as Spectrogram, Frequency Bars, Oscilloscope, or Circular visualizers).
- **Description**: Local audio file inspector that decodes audio buffers in a background Web Worker, renders an interactive dynamic canvas waveform, and extracts ID3 metadata tags (artist, album, title, year, cover art).

### PDF Inspector and Page Extractor

- **Tool ID**: `preview-pdf-inspector`
- **Primary Input**: PDF File
- **Primary Output**: Page Thumbnail Grid + Metadata Breakdown
- **Touch Controls**: Yes (Page Swiper)
- **Worker Usage**: Plugin Worker (PDF.js)
- **Extensibility Point**: `PdfProcessorRegistry` (Allows registering PDF annotation extractors, font inspectors, page rotation handlers, or text search indexers).
- **Description**: Client-side PDF inspector powered by an internal PDF.js Web Worker. Displays page thumbnail previews, page count, document title/author metadata, and enables individual page extraction.

### Hex and Binary Inspector

- **Tool ID**: `preview-hex-inspector`
- **Primary Input**: Any File (Binary / Text)
- **Primary Output**: Hexadecimal Grid + ASCII Sidebar
- **Touch Controls**: Yes (Virtual Scroll)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `BinaryMagicNumberRegistry` (Allows registering custom binary file magic numbers and structural file template decoders).
- **Description**: High-performance virtualized hex viewer displaying byte offsets, hex representations (`0x00`–`0xFF`), and printable ASCII sidebar. Supports searching for byte patterns or magic numbers (PNG, ZIP, PDF headers).

---

## 4. File Conversion Category

### Image Format Transcoder

- **Tool ID**: `convert-image-transcoder`
- **Primary Input**: Image File (PNG, JPEG, WebP, GIF)
- **Primary Output**: Converted Image Download (WebP / AVIF / PNG / JPEG)
- **Technology**: HTML5 Canvas / WebAssembly
- **Worker Usage**: Plugin Worker (OffscreenCanvas / WASM)
- **Extensibility Point**: `ImageCodecRegistry` (Allows registering WebAssembly image codecs such as JPEG-XL, HEIC/HEIF, TIFF, or WebP2).
- **Description**: Converts images locally between PNG, JPEG, WebP, and AVIF formats with quality adjustment sliders (0% to 100%), dimension resizing, and visual comparison previews. Uses an internal Web Worker with `OffscreenCanvas` or WebAssembly for zero-copy array buffer transfers.

### Data Converter (CSV / JSON / XML)

- **Tool ID**: `convert-data-converter`
- **Primary Input**: CSV / JSON / XML File
- **Primary Output**: Transformed Data File + Monaco Editor Output
- **Technology**: Fast Parser
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `DataConverterRegistry` (Allows registering new data format parsers/generators like Protobuf, JSON-Lines, Fixed-Width text, or Excel/TSV).
- **Description**: Two-way data format converter supporting CSV, JSON, and XML. Includes custom delimiter selection (comma, tab, pipe, semicolon), automatic header detection, JSON array flattening, and XML node structure parsing.

### Markdown Document Exporter

- **Tool ID**: `convert-markdown-exporter`
- **Primary Input**: Markdown Text
- **Primary Output**: Styled PDF / HTML File
- **Technology**: HTML5 Print / Canvas
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `MarkdownThemeRegistry` (Allows registering custom CSS stylesheets, print templates, header/footer generators, and export formatters).
- **Description**: Converts Markdown documents into beautifully styled HTML or printable PDF documents. Supports custom CSS themes, code block syntax highlighting, and embedded images.
