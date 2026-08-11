# Microtools Suite Catalog Specification

This document provides a detailed breakdown of the consolidated microtools catalog organized across three primary domain categories: **Text Manipulation**, **Web Development**, and **Media and File Studio**.

All tools implement `MicrotoolDefinition`, register their metadata with `ToolRegistryService`, and utilize **Internal Extensibility Registries**. Crucially, **all default features** (such as JSON, YAML, TOML, CSV, and XML parsing in Data Format Studio, or camelCase, Base64, and JWT decoding in Text Transformer Studio) are implemented as **built-in extension modules** registered to their respective tool registries at application startup.

---

## 1. Text Manipulation Category

### Data Format Studio

- **Tool ID**: `text-data-studio`
- **Primary Input**: Monaco Text Editor (JSON, YAML, TOML, CSV, XML)
- **Primary Output**: Formatted Code / Structural Tree / Converted Data Output
- **Monaco Integration**: Yes (Validation, Formatting, Syntax Highlighting)
- **Worker Usage**: Direct Main Thread (Optional Worker for large files)
- **Extensibility Point**: `DataFormatRegistry` & `DataConverterRegistry`. Default formats (JSON, YAML, TOML, CSV, XML) are implemented as built-in extensions. Allows registering custom format providers like HCL, INI, BSON, CBOR, MessagePack, Protobuf, and JSON-Lines.
- **Consolidated Features**: Combines JSON/YAML/TOML formatting, minification, syntax error detection, structural tree inspection, and two-way cross-format conversion with CSV and XML. Includes custom CSV delimiter options, auto-header detection, and array flattening.

### Markdown Studio and Exporter

- **Tool ID**: `text-markdown-studio`
- **Primary Input**: Markdown Text
- **Primary Output**: Live Rendered HTML / Monaco HTML / Downloadable PDF & HTML
- **Monaco Integration**: Yes (Markdown & HTML Editors)
- **Worker Usage**: Direct Main Thread (HTML Print/Canvas rendering)
- **Extensibility Point**: `MarkdownPluginRegistry` & `MarkdownThemeRegistry`. Default rendering plugins (GFM tables, KaTeX math, Mermaid diagrams) are implemented as built-in extensions. Allows registering custom syntax plugins, CSS themes, callouts, and PDF print stylesheets.
- **Consolidated Features**: Combines a feature-rich Markdown editor with GitHub Flavored Markdown (GFM) live HTML preview, table generation tools, and document export capabilities for generating styled HTML or printable PDF documents.

### Text Transformer and Decoder Studio

- **Tool ID**: `text-transformer-studio`
- **Primary Input**: Raw String / Encoded Token / JWT
- **Primary Output**: Transformed Text Cards / Decoded Payload / Expiry Status
- **Monaco Integration**: Yes (JSON Payload View)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `StringTransformerRegistry` & `TokenDecoderRegistry`. Default transformers (camelCase, snake_case, Base64, URL, Hex) and payload decoders (JWT) are implemented as built-in extensions. Allows registering custom string handlers like ROT13, Morse Code, or token decoders for SAML, OAuth2, PASETO, or CBOR CWT.
- **Consolidated Features**: Unified studio for batch text casing (camelCase, snake_case, kebab-case, Title Case, Slugifier, line sorting/deduplication) alongside encoding/decoding utilities (Base64, URL, HTML, Hex) and token payload inspectors (JWT header, payload, signature status, expiration countdown).

### Regex Playground and Explainer

- **Tool ID**: `text-regex-playground`
- **Primary Input**: Regex Pattern String + Target Text
- **Primary Output**: Live Highlighted Matches + Group Extraction Table
- **Monaco Integration**: Yes (Matches View)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `RegexPresetRegistry` & `MatchTransformerRegistry`. Default regex preset rules (Email, IPv4/IPv6, SemVer, UUID) are implemented as built-in extensions. Allows registering custom pattern presets and match replacement handlers.
- **Description**: Interactive regular expression tester featuring real-time pattern matching, regex flag controls (global, multiline, case-insensitive), match group extraction, and visual regex explanation breakdown.

### Code and Text Diff Studio

- **Tool ID**: `text-diff-studio`
- **Primary Input**: Original Text + Modified Text
- **Primary Output**: Monaco Side-by-Side / Unified Diff
- **Monaco Integration**: Yes (Monaco Diff Editor)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `DiffPreprocessingRegistry`. Default whitespace and line normalization filters are implemented as built-in extensions. Allows registering AST diff preprocessors and custom normalization rules.
- **Description**: High-performance text and code comparison utility powered by Monaco Diff Editor (`<microtools-monaco-diff>`). Highlights line additions, deletions, modified words, and character-level diffs with left/right input swap actions.

---

## 2. Web Development Category

### CSS Flexbox and Grid Generator

- **Tool ID**: `web-flex-grid`
- **Primary Input**: Layout Sliders & Select Controls
- **Primary Output**: Visual Interactive Preview + CSS Code
- **Touch Controls**: Yes (Visual Canvas Controls)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `CssLayoutPresetRegistry`. Default CSS layout templates are implemented as built-in extensions. Allows registering custom framework exporters (Tailwind/Bootstrap) and responsive layout components.
- **Description**: Visual layout builder with touch-friendly controls for configuring `flex-direction`, `justify-content`, `align-items`, `gap`, and `grid-template-columns`. Generates clean, vendor-prefix-free CSS and HTML code ready for copy/export.

### SVG Optimizer and Inspector

- **Tool ID**: `web-svg-optimizer`
- **Primary Input**: Raw SVG Code / Uploaded File
- **Primary Output**: Optimized SVG Preview + Clean SVG Code
- **Touch Controls**: Yes (Visual Preview)
- **Worker Usage**: Plugin Worker (SVGO)
- **Extensibility Point**: `SvgoPassRegistry`. Standard SVGO optimization passes are implemented as built-in extensions. Allows registering custom path cleanup rules and SVG component generators.
- **Description**: Encapsulates an internal Web Worker running SVGO to strip redundant metadata, hidden elements, empty attributes, and collapsed paths without blocking the UI thread. Provides side-by-side file size reduction statistics.

### Color Lab

- **Tool ID**: `web-color-lab`
- **Primary Input**: Color Picker / HEX / RGB / HSL / OKLCH notation string
- **Primary Output**: 360° Interactive Color Wheel + Color Spaces Grid + Vision Deficiency Simulator Cards + WCAG Contrast Matrix
- **Touch Controls**: Yes (Touch-enabled Color Wheel & Swatch Pickers)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `ColorSpaceRegistry`, `ColorBlindnessFilterRegistry`, & `ColorHarmoniesRegistry`. Default color spaces (RGB, HSL, HSV, HWB, LAB, LCH, OKLAB, OKLCH, CMYK), color vision deficiency matrices (Protanopia, Deuteranopia, Tritanopia, Achromatopsia), and color harmonies (Monochromatic, Analogous, Complementary, Triadic, Tetradic) are implemented as built-in extensions.
- **Consolidated Features**: Comprehensive color engineering studio merging an interactive 360° color wheel with multi-space color notation converters (HEX, RGB, HSL, HSV, HWB, OKLCH, CMYK), color vision deficiency (color blindness) simulation previews, WCAG 2.1 AA/AAA contrast ratio scoring (normal text vs large text pass/fail badges), and accessible palette design token generation.

### Cron Expression Inspector

- **Tool ID**: `web-cron-inspector`
- **Primary Input**: Cron Syntax String (`* * * * *`)
- **Primary Output**: Human Explanation + Next 10 Execution Times
- **Touch Controls**: Yes (Preset Buttons & Sliders)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `CronDialectRegistry`. Standard 5-part and 6-part Unix cron dialects are implemented as built-in extensions. Allows registering support for AWS EventBridge, Quartz, or Jenkins cron syntaxes.
- **Description**: Parses 5-part and 6-part cron expressions into plain English descriptions. Displays a preview grid of the next 10 scheduled execution timestamps alongside an interactive visual cron expression builder.

### HTTP Headers Workbench

- **Tool ID**: `web-http-workbench`
- **Primary Input**: HTTP Header String / Raw User-Agent / Security Policy String / File Byte Count
- **Primary Output**: Interactive Security Policy Tree + User-Agent Engine Breakdown + MIME Type Directory + Human-Readable Size Cards + Header Spec Reference
- **Touch Controls**: Yes (Category Tabs & Spec Search Filters)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `HttpHeaderDocRegistry`, `UserAgentParserRegistry`, `MimeTypeRegistry`, & `SecurityPolicyParserRegistry`. Default header documentation (Authentication, CORS, Caching, Security), UA engine parsers, MIME type mappings, and security policies (CSP, HSTS, Referrer-Policy, Permissions-Policy) are implemented as built-in extensions.
- **Consolidated Features**: All-in-one HTTP developer workbench containing documentation and specification references for well-known HTTP headers (Authentication, CORS, Caching, Security), a client-side User-Agent parser (detecting browser, OS version, device model, engine, bot flags), searchable MIME types reference table with file extension links, human-readable file size calculator (converting between Bytes, KB, MB, GB, TB with SI decimal vs IEC binary byte options), and an interactive Content Security Policy (CSP) & HSTS security policy parser and generator.

---

## 3. Media and File Studio Category

### Image Studio

- **Tool ID**: `media-image-studio`
- **Primary Input**: Image File (PNG, JPEG, WebP, AVIF, GIF)
- **Primary Output**: EXIF Metadata Cards + Converted Download (WebP / AVIF / PNG / JPEG)
- **Touch Controls**: Yes (Pinch Zoom & Drag-and-Drop Dropzone)
- **Worker Usage**: Plugin Worker (EXIF Parser & OffscreenCanvas/WASM Transcoder)
- **Extensibility Point**: `ImageCodecRegistry` & `MetadataTagParserRegistry`. Default image codecs (PNG, JPEG, WebP, AVIF) and EXIF parsers are implemented as built-in extensions. Allows registering WebAssembly codecs (JPEG-XL, HEIC, TIFF) and metadata tag parsers (IPTC/XMP).
- **Consolidated Features**: Unified studio for inspecting camera EXIF metadata (lens, ISO, GPS map link, color profile) AND transcoding image formats (PNG, JPEG, WebP, AVIF) with quality adjustment sliders, dimension resizing, and visual comparison previews.

### Audio Waveform and Tag Inspector

- **Tool ID**: `media-audio-inspector`
- **Primary Input**: Audio File (MP3, WAV, OGG)
- **Primary Output**: Dynamic Canvas Waveform + ID3 Metadata
- **Touch Controls**: Yes (Touch Scrubber)
- **Worker Usage**: Plugin Worker (Audio Decode)
- **Extensibility Point**: `WaveformRendererRegistry`. Default waveform canvas renderers and ID3 v1/v2 tag decoders are implemented as built-in extensions. Allows registering Spectrogram, Oscilloscope, or Circular visualizer extensions.
- **Description**: Local audio file inspector that decodes audio buffers in a background Web Worker, renders an interactive dynamic canvas waveform, and extracts ID3 metadata tags (artist, album, title, year, cover art).

### PDF Studio and Extractor

- **Tool ID**: `media-pdf-studio`
- **Primary Input**: PDF File
- **Primary Output**: Page Thumbnail Grid + Metadata Breakdown + Page Extraction
- **Touch Controls**: Yes (Page Swiper)
- **Worker Usage**: Plugin Worker (PDF.js)
- **Extensibility Point**: `PdfProcessorRegistry`. Standard page rendering and thumbnail generators are implemented as built-in extensions. Allows registering annotation extractors, font inspectors, page rotators, or text indexers.
- **Description**: Client-side PDF studio powered by an internal PDF.js Web Worker. Displays page thumbnail previews, page count, document title/author metadata, and enables individual page extraction and page reordering.

### Binary Hex and Inspection Studio

- **Tool ID**: `media-hex-inspector`
- **Primary Input**: Any File (Binary / Text)
- **Primary Output**: Hexadecimal Grid + ASCII Sidebar
- **Touch Controls**: Yes (Virtual Scroll)
- **Worker Usage**: Direct Main Thread
- **Extensibility Point**: `BinaryMagicNumberRegistry`. Standard file signature magic numbers (PNG, ZIP, PDF, ELF, PE) are implemented as built-in extensions. Allows registering custom file signature decoders and binary template inspectors.
- **Description**: High-performance virtualized hex viewer displaying byte offsets, hex representations (`0x00`–`0xFF`), and printable ASCII sidebar. Supports searching for byte patterns or magic numbers (PNG, ZIP, PDF headers).
