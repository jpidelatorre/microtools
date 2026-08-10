# Microtools Suite Catalog Specification

This document provides a detailed breakdown of the consolidated microtools catalog organized across three primary domain categories: **Text Manipulation**, **Web Development**, and **Media and File Studio**.

All tools implement `MicrotoolDefinition`, register their metadata with `ToolRegistryService`, and utilize **Internal Extensibility Registries** so developers can add new format providers, transformation handlers, syntax plugins, decoders, presets, and codecs without altering core view components.

---

## 1. Text Manipulation Category

### Data Format Studio

- **Tool ID**: `text-data-studio`
- **Primary Input**: Monaco Text Editor (JSON, YAML, TOML, CSV, XML)
- **Primary Output**: Formatted Code / Structural Tree / Converted Data Output
- **Monaco Integration**: Yes (Validation, Formatting, Syntax Highlighting)
- **Worker Usage**: Direct Main Thread (Optional Worker for large files)
- **Extensibility Point**: `DataFormatRegistry` & `DataConverterRegistry` (Allows registering custom format providers and parsers like HCL, INI, BSON, CBOR, MessagePack, Protobuf, and JSON-Lines).
- **Consolidated Features**: Combines JSON/YAML/TOML formatting, minification, syntax error detection, structural tree inspection, and two-way cross-format conversion with CSV and XML. Includes custom CSV delimiter options, auto-header detection, and array flattening.

### Markdown Studio and Exporter

- **Tool ID**: `text-markdown-studio`
- **Primary Input**: Markdown Text
- **Primary Output**: Live Rendered HTML / Monaco HTML / Downloadable PDF & HTML
- **Monaco Integration**: Yes (Markdown & HTML Editors)
- **Worker Usage**: Direct Main Thread (HTML Print/Canvas rendering)
- **Extensibility Point**: `MarkdownPluginRegistry` & `MarkdownThemeRegistry` (Allows registering custom Markdown syntax extensions, KaTeX math rendering, Mermaid diagram rendering, custom CSS themes, callouts, and PDF print stylesheets).
- **Consolidated Features**: Combines a feature-rich Markdown editor with GitHub Flavored Markdown (GFM) live HTML preview, table generation tools, and document export capabilities for generating styled HTML or printable PDF documents.

### Text Transformer and Decoder Studio

- **Tool ID**: `text-transformer-studio`
- **Primary Input**: Raw String / Encoded Token / JWT
- **Primary Output**: Transformed Text Cards / Decoded Payload / Expiry Status
- **Monaco Integration**: Yes (JSON Payload View)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `StringTransformerRegistry` & `TokenDecoderRegistry` (Allows registering custom string transformation handlers like ROT13, Morse Code, HTML Entity escaping, Base64/Hex encoding, and token decoders for SAML, OAuth2, PASETO, or CBOR CWT).
- **Consolidated Features**: Unified studio for batch text casing (camelCase, snake_case, kebab-case, Title Case, Slugifier, line sorting/deduplication) alongside encoding/decoding utilities (Base64, URL, HTML, Hex) and token payload inspectors (JWT header, payload, signature status, expiration countdown).

### Regex Playground and Explainer

- **Tool ID**: `text-regex-playground`
- **Primary Input**: Regex Pattern String + Target Text
- **Primary Output**: Live Highlighted Matches + Group Extraction Table
- **Monaco Integration**: Yes (Matches View)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `RegexPresetRegistry` & `MatchTransformerRegistry` (Allows registering custom regex patterns like Email, IPv4/IPv6, SemVer, UUID, and custom match replacement handlers).
- **Description**: Interactive regular expression tester featuring real-time pattern matching, regex flag controls (global, multiline, case-insensitive), match group extraction, and visual regex explanation breakdown.

### Code and Text Diff Studio

- **Tool ID**: `text-diff-studio`
- **Primary Input**: Original Text + Modified Text
- **Primary Output**: Monaco Side-by-Side / Unified Diff
- **Monaco Integration**: Yes (Monaco Diff Editor)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `DiffPreprocessingRegistry` (Allows registering text normalization rules, whitespace ignore filters, and language-specific AST diff preprocessors).
- **Description**: High-performance text and code comparison utility powered by Monaco Diff Editor (`<microtools-monaco-diff>`). Highlights line additions, deletions, modified words, and character-level diffs with left/right input swap actions.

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

### SVG Optimizer and Inspector

- **Tool ID**: `web-svg-optimizer`
- **Primary Input**: Raw SVG Code / Uploaded File
- **Primary Output**: Optimized SVG Preview + Clean SVG Code
- **Touch Controls**: Yes (Visual Preview)
- **Worker Usage**: Plugin Worker (SVGO)
- **Extensibility Point**: `SvgoPassRegistry` (Allows registering custom SVGO optimization plugins, path cleanup rules, and inline SVG component generators).
- **Description**: Encapsulates an internal Web Worker running SVGO to strip redundant metadata, hidden elements, empty attributes, and collapsed paths without blocking the UI thread. Provides side-by-side file size reduction statistics.

### Color Palette and Contrast Checker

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

### HTTP Headers and Status Guide

- **Tool ID**: `web-http-lookup`
- **Primary Input**: Status Code / Header Name
- **Primary Output**: Comprehensive Spec Guide + Example Header Format
- **Touch Controls**: Yes (Search List)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `HttpSpecRegistry` (Allows registering custom header specs, security policy templates like CSP/HSTS, or API framework mock response snippets).
- **Description**: Fast reference utility for HTTP response status codes (1xx, 2xx, 3xx, 4xx, 5xx) and standard request/response HTTP headers. Includes search indexing, specs summary, and header builder templates.

---

## 3. Media and File Studio Category

### Image Studio

- **Tool ID**: `media-image-studio`
- **Primary Input**: Image File (PNG, JPEG, WebP, AVIF, GIF)
- **Primary Output**: EXIF Metadata Cards + Converted Download (WebP / AVIF / PNG / JPEG)
- **Touch Controls**: Yes (Pinch Zoom & Drag-and-Drop Dropzone)
- **Worker Usage**: Plugin Worker (EXIF Parser & OffscreenCanvas/WASM Transcoder)
- **Extensibility Point**: `ImageCodecRegistry` & `MetadataTagParserRegistry` (Allows registering WebAssembly image codecs such as JPEG-XL, HEIC, TIFF, or WebP2, and metadata tag parsers for IPTC/XMP).
- **Consolidated Features**: Unified studio for inspecting camera EXIF metadata (lens, ISO, GPS map link, color profile) AND transcoding image formats (PNG, JPEG, WebP, AVIF) with quality adjustment sliders, dimension resizing, and visual comparison previews.

### Audio Waveform and Tag Inspector

- **Tool ID**: `media-audio-inspector`
- **Primary Input**: Audio File (MP3, WAV, OGG)
- **Primary Output**: Dynamic Canvas Waveform + ID3 Metadata
- **Touch Controls**: Yes (Touch Scrubber)
- **Worker Usage**: Plugin Worker (Audio Decode)
- **Extensibility Point**: `WaveformRendererRegistry` (Allows registering custom audio visualization renderers such as Spectrogram, Frequency Bars, Oscilloscope, or Circular visualizers).
- **Description**: Local audio file inspector that decodes audio buffers in a background Web Worker, renders an interactive dynamic canvas waveform, and extracts ID3 metadata tags (artist, album, title, year, cover art).

### PDF Studio and Extractor

- **Tool ID**: `media-pdf-studio`
- **Primary Input**: PDF File
- **Primary Output**: Page Thumbnail Grid + Metadata Breakdown + Page Extraction
- **Touch Controls**: Yes (Page Swiper)
- **Worker Usage**: Plugin Worker (PDF.js)
- **Extensibility Point**: `PdfProcessorRegistry` (Allows registering PDF annotation extractors, font inspectors, page rotation handlers, or text search indexers).
- **Description**: Client-side PDF studio powered by an internal PDF.js Web Worker. Displays page thumbnail previews, page count, document title/author metadata, and enables individual page extraction and page reordering.

### Binary Hex and Inspection Studio

- **Tool ID**: `media-hex-inspector`
- **Primary Input**: Any File (Binary / Text)
- **Primary Output**: Hexadecimal Grid + ASCII Sidebar
- **Touch Controls**: Yes (Virtual Scroll)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `BinaryMagicNumberRegistry` (Allows registering custom binary file magic numbers and structural file template decoders).
- **Description**: High-performance virtualized hex viewer displaying byte offsets, hex representations (`0x00`–`0xFF`), and printable ASCII sidebar. Supports searching for byte patterns or magic numbers (PNG, ZIP, PDF headers).
