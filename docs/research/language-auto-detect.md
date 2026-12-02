# Client-Side Language Auto-Detection for Monaco Languages

- **Ticket:** [jpidelatorre/microtools#93](https://github.com/jpidelatorre/microtools/issues/93) (part of map [#92](https://github.com/jpidelatorre/microtools/issues/92))
- **Context:** [ADR-0007](../../docs/adr/0007-monaco-workers-and-language-extensions.md), [`format-registry.ts`](../../projects/tools/src/lib/data-format/format-registry.ts), [`monaco-loader.ts`](../../projects/ui/src/lib/monaco/monaco-loader.ts)

## Recommendation

Adopt a **two-stage, zero-dependency, parser-first + heuristic pipeline** layered on top of Microtools' existing `DataFormatRegistry.detect()` (`detectFormat` in `projects/tools/src/lib/data-format/format-registry.ts`), emitting canonical Monaco language IDs directly and falling back to `'plaintext'` when confidence is below threshold:

1. **Stage 1 — Deterministic Structured-Data & Markup Detection (reusing existing parsers):**
   - Check HTML doctype/root tags (`<!doctype html>`, `<html`, `<head`, `<body`, `<div`, `<span`, `<script`, `<style`) → `'html'` before XML so HTML is not misclassified as `'xml'`.
   - Run strict parser-backed checks using the already-bundled parsers (`JSON.parse`, `fast-xml-parser` `XMLValidator`, `smol-toml` `parse`, `yaml` `YAML.parse` — with a multi-line/document-marker guard for YAML so single-line `key: value` in JS/TS/CSS is not misclassified as `'yaml'`, and without `detectFormat`'s `'json'` fallback).
2. **Stage 2 — Lightweight Heuristic Language Scorer (~3–6 KB minified, 0 new npm dependencies):**
   - Shebang check (`#!/usr/bin/env ...`, `#!/bin/sh`, `#!/bin/bash`, `#!/usr/bin/env python3`, etc.) for instant, high-confidence script detection.
   - Weighted token/pattern scoring across high-frequency Monaco languages (TypeScript, JavaScript, Python, Rust, Go, Java, C#, C/C++, CSS/SCSS/LESS, SQL, Shell/Bash, PowerShell, Dockerfile, Markdown, GraphQL, PHP, Ruby, INI, etc.), capped to a bounded prefix (e.g., first 4–16 KB) for constant-time `< 1–3 ms` execution.
   - Minimum confidence threshold with `'plaintext'` fallback (never guessing wildly on 1–2 word inputs), plus validation against registered Monaco language IDs (`monaco.languages.getLanguages()` + `MonacoLoaderService.getLanguageContributions()`, which includes custom `'toml'`).

> **Why not ML or full-grammar highlighters?** Microtools' [`ngsw-config.json`](../../projects/microtools-app/ngsw-config.json) configures `"installMode": "prefetch"` for all `/*.js` chunks (even lazy-loaded `import()` chunks), and [`angular.json`](../../angular.json) sets a `1MB` warning / `2MB` error initial bundle budget. Adding `@vscode/vscode-languagedetection` (~1.81 MB unpacked, ~959 KB model files, no JSON/YAML/TOML/XML) or full `highlight.js` (~886 KB minified / ~279 KB gzipped) directly undermines ADR-0007's lean offline PWA budget while still failing on short structured-data snippets.

---

## Candidate Comparison

| Criterion | `@vscode/vscode-languagedetection` (`v1.0.23`) | `highlight.js` `highlightAuto` (`v11.12.0`) | `flourite` (`v1.4.0`) | **Parser-First (`detectFormat`) + Heuristic Scorer** |
| :--- | :--- | :--- | :--- | :--- |
| **Bundle / Package Size** | **1,811,325 B** (~1.81 MB unpacked); bundles `@tensorflow/tfjs-{core,converter,backend-cpu}` + `model.json` (242,642 B) + `group1-shard1of1.bin` (715,908 B) | **5,503,982 B** (~5.50 MB unpacked); full bundle ~886 KB min (~279 KB gz); `lib/common` (~37 langs) ~30–40 KB gz | **167,356 B** (~167 KB unpacked in `1.3.0`); `1.4.0` `package.json` erroneously lists `@vitest/coverage-v8` in `dependencies` | **0 new dependencies**; reuses `fast-xml-parser`, `smol-toml`, `yaml`, `JSON.parse`; ~3–6 KB min (<2 KB gz) |
| **PWA Prefetch Impact (ADR-0007)** | **Severe** — TF.js runtime JS is prefetched by NGSW (`/*.js`); ~959 KB model assets must be hosted & fetched | **High** (full) / **Moderate** (`lib/common` ~30–40 KB gz prefetched in `/*.js`) | **Low** (if `@vitest/coverage-v8` bug is avoided), but incomplete coverage | **Negligible** (<2 KB gz in `/*.js`, zero extra static assets) |
| **Structured Data (JSON, YAML, TOML, XML)** | **Missing** — Guesslang model covers ~30 programming languages; README output omits `json`, `yaml`, `toml`, `xml` | **Ambiguous** — `ini.js` handles both TOML & INI (`'ini'`); `xml.js` handles both HTML & XML (`'xml'`); JSON collides with JS/YAML | **Partial** — Supports JSON and YAML only; **no XML, no TOML** | **Deterministic** — 100% parser-validated on valid JSON, XML, TOML, YAML of any length |
| **Short Snippets (< 20 chars)** | **Fails** — `DEFAULT_MIN_CONTENT_SIZE = 20` returns `[]` for `< 20` chars (`{"a":1}`, `<a/>`, etc.) | **Weak** — Low `relevance` scores cause ties or `'plaintext'` fallback on short snippets | **Fair** — Line-based regex points; lacks syntax validation for short data | **Strong** — Parsers validate even 2–4 char data (`{}`, `<a/>`); shebangs & strong tokens handle short code |
| **Runtime Latency & Offline / Browser** | Async model load + TF.js CPU init; default loaders use Node `fs` & `path` (requires custom `modelJsonLoaderFunc` / `weightsLoaderFunc`) | Sync, browser-native, offline; `O(N * L)` across all registered languages (`_highlight` per grammar) | Sync, browser-native, offline; caps sampling at 500 lines (`heuristic: true`) | Sync, `< 1–3 ms` with bounded prefix + fast-start guards; 100% browser-native & offline |
| **Monaco Language ID Mapping** | **Requires full mapping** — returns extensions (`ts`, `js`, `rs`, `cs`, `py`, `sh`, `ps1`, `rb`, `md`, `pl`, `mm`, `tex`, etc.) | **Requires disambiguation** — `'ini'` vs `'toml'`, `'xml'` vs `'html'`, plus subset aliases | **Requires mapping** — returns display names (`"Javascript"`, `"C++"`) or Shiki IDs (`shiki: true`), only 25 languages | **Native 1:1** — emits canonical Monaco IDs directly (`typescript`, `toml`, `shell`, `csharp`, etc.) |

---

## Primary-Source Findings

### 1. `@vscode/vscode-languagedetection` (`v1.0.23`)
- **Repository & Package:** [`microsoft/vscode-languagedetection`](https://github.com/microsoft/vscode-languagedetection), npm `dist.unpackedSize: 1,811,325` bytes.
- **Model Assets:** [`model/`](https://api.github.com/repos/microsoft/vscode-languagedetection/contents/model) contains `model.json` (`242,642` bytes) and `group1-shard1of1.bin` (`715,908` bytes) — **958,550 bytes** of model data alone.
- **Browser & Short-Snippet Constraints ([`lib/index.ts`](https://raw.githubusercontent.com/microsoft/vscode-languagedetection/main/lib/index.ts)):**
  - `DEFAULT_MIN_CONTENT_SIZE = 20`: `runModel(content)` immediately returns `[]` when `content.length < 20`.
  - `NODE_MODEL_JSON_FUNC` and `NODE_WEIGHTS_FUNC` dynamically `import('fs')` and `import('path')`; browser consumers must supply `modelJsonLoaderFunc` and `weightsLoaderFunc` and serve the model files as static assets.
  - Bundles `@tensorflow/tfjs-core`, `@tensorflow/tfjs-converter`, and `@tensorflow/tfjs-backend-cpu` via webpack.
  - Trained on Guesslang's 30 programming languages (`ts`, `rs`, `js`, `c`, `lua`, `cpp`, `cs`, `mm`, `html`, `sql`, `swift`, `pl`, `md`, `java`, `ps1`, `php`, `go`, `tex`, `scala`, `py`, `r`, `matlab`, `css`, `sh`, `ipynb`, `bat`, `hs`, `erl`, `coffee`, `rb`) — **omits JSON, YAML, TOML, and XML**, and uses short extension IDs rather than Monaco's full IDs (`typescript`, `javascript`, `rust`, `csharp`, `python`, `shell`, `powershell`, `ruby`, `markdown`, `perl`).

### 2. `highlight.js` (`v11.12.0`)
- **Repository & Package:** [`highlightjs/highlight.js`](https://github.com/highlightjs/highlight.js), npm `dist.unpackedSize: 5,503,982` bytes; full minified browser bundle is ~886 KB (~279 KB gzipped), while `highlight.js/lib/common` (~37 languages) is ~30–40 KB gzipped.
- **Auto-Detection Algorithm ([`src/highlight.js`](https://raw.githubusercontent.com/highlightjs/highlight.js/main/src/highlight.js#L691-L728)):**
  - `highlightAuto(code, languageSubset)` iterates over every language in `languageSubset` (defaulting to all registered languages), runs `_highlight(name, code, false)` to compute `relevance`, and sorts descending.
  - Evaluating all 81+ Monaco-equivalent grammars per keystroke or paste is `O(N * L)` and wasteful on short snippets.
- **Language ID Collisions ([`src/languages/ini.js`](https://raw.githubusercontent.com/highlightjs/highlight.js/main/src/languages/ini.js)):**
  - `ini.js` is titled `"Language: TOML, also INI"` — so `highlightAuto` cannot distinguish TOML from INI (`'ini'`), and `xml.js` handles both HTML and XML (`'xml'`).

### 3. `flourite` (`v1.4.0`)
- **Repository & Package:** [`teknologi-umum/flourite`](https://github.com/teknologi-umum/flourite), npm `1.3.0` `dist.unpackedSize: 167,356` bytes. Note: [`package.json`](https://raw.githubusercontent.com/teknologi-umum/flourite/master/package.json) in `1.4.0` lists `"@vitest/coverage-v8": "^4.1.6"` under `dependencies` rather than `devDependencies`.
- **Language Coverage ([`src/index.ts`](https://raw.githubusercontent.com/teknologi-umum/flourite/master/src/index.ts)):**
  - Supports **25 languages**: `C`, `Clojure`, `C++`, `C#`, `CSS`, `Dart`, `Dockerfile`, `Elixir`, `Go`, `HTML`, `Java`, `Javascript`, `Julia`, `JSON`, `Kotlin`, `Lua`, `Markdown`, `Pascal`, `PHP`, `Python`, `Ruby`, `Rust`, `SQL`, `YAML`, `Typescript`.
  - **Missing** XML, TOML, Shell/Bash, PowerShell, SCSS/LESS, GraphQL, INI, and ~56 other Monaco languages.

### 4. Monaco Editor (`0.58.0`) & Existing Microtools Infrastructure
- **Registered Languages:** `monaco-editor@0.58.0` (`esm/vs/languages/definitions/register.all.js`) registers **81** Monarch basic languages (`abap`, `apex`, `azcli`, `bat`, `bicep`, `cameligo`, `clojure`, `coffee`, `cpp`, `csharp`, `csp`, `css`, `cypher`, `dart`, `dockerfile`, `ecl`, `elixir`, `flow9`, `fsharp`, `freemarker2`, `go`, `graphql`, `handlebars`, `hcl`, `html`, `ini`, `java`, `javascript`, `julia`, `kotlin`, `less`, `lexon`, `lua`, `liquid`, `m3`, `markdown`, `mdx`, `mips`, `msdax`, `mysql`, `objective-c`, `pascal`, `pascaligo`, `perl`, `pgsql`, `php`, `pla`, `postiats`, `powerquery`, `powershell`, `protobuf`, `pug`, `python`, `qsharp`, `r`, `razor`, `redis`, `redshift`, `restructuredtext`, `ruby`, `rust`, `sb`, `scala`, `scheme`, `scss`, `shell`, `solidity`, `sophia`, `sparql`, `sql`, `st`, `swift`, `systemverilog`, `tcl`, `twig`, `typescript`, `typespec`, `vb`, `wgsl`, `xml`, `yaml`), plus `json` and `plaintext` built-in, plus custom `MonacoLanguageContribution`s via `provideMonacoLanguages(...)` (currently `'toml'` in [`toml-language.ts`](../../projects/tools/src/lib/data-format/formats/toml-language.ts)).
- **Existing `detectFormat` ([`format-registry.ts`](../../projects/tools/src/lib/data-format/format-registry.ts)):**
  - Runs `xml` (priority 10, `trimmed.startsWith('<') && XMLValidator.validate(trimmed) === true`), `json` (priority 20, `{`/`[` prefix + `JSON.parse`), `toml` (priority 30, `TOML_HINT_REGEX` + `parseToml`), `yaml` (priority 50, `YAML.parse` returning non-null object), defaulting to `'json'` fallback.
  - For general-purpose code auto-detection (outside Data Format Studio), `detectFormat` must be wrapped so it: (a) does **not** fall back to `'json'` on unmatched text, (b) disambiguates HTML from XML before `XMLValidator`, and (c) requires multi-line `key: value` / `- item` / `---` for YAML so single-line `foo: bar` in JS/TS/CSS is not misclassified.

---

## Implementation Notes for Follow-Up Tickets

1. **Tool-Scoped vs. General Auto-Detection:**
   - **Data Format Studio** (scoped to `json`, `yaml`, `toml`, `xml` per map [#92](https://github.com/jpidelatorre/microtools/issues/92)) can continue using `DataFormatRegistry.detect()` directly.
   - **General Editors (e.g., Diff Studio & Status Bar Language Selector)** should use the two-stage detector (strict structured-data pass → shebang/heuristic scorer → `'plaintext'` fallback), validated against registered Monaco language IDs.
2. **Debounce & Prefix Cap:**
   - Run auto-detection only when the editor's language is set to `Auto-Detect`, debounced on user input (e.g., 150–250 ms) and immediately on paste/load, inspecting at most the first 4–16 KB to guarantee `< 1–3 ms` latency.
