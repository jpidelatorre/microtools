# Microtools

An offline-first, privacy-focused developer workstation and micro-utility suite. All data processing, code manipulation, and file conversions occur directly inside your web browser with zero server transmission, zero latency, and complete privacy.

## Core Pillars

- **100% Client-Side Privacy**: Your code, sensitive data, tokens, and files never leave your device. All operations execute strictly in your local browser environment.

- **Offline-First & Installable**: Designed to work reliably without an active internet connection. Install it directly as an app on iOS, Android, macOS, Windows, or Linux.

- **Mobile-First & Responsive**: A flexible workspace interface featuring customizable single-pane, stacked, and side-by-side layouts tailored for smartphones, tablets, and wide desktop screens alike.

- **Accessible & Adaptive**: Built with high contrast support, light and dark themes, full keyboard navigation, and screen reader support.

## Built-in Tools

### Text Manipulation

- **Data Format Studio**: Format, validate, and convert structured data seamlessly across JSON, YAML, TOML, CSV, and XML formats.

- **Markdown Studio & Exporter**: Author rich markdown documents with live previews and export styled output to HTML and printable PDFs.

- **Text Transformer & Decoder**: Transform text casing styles, encode or decode common formats (such as Base64, URL, and Hex), and inspect token payloads with expiration indicators.

- **Regex Playground**: Test regular expressions in real time, extract captured match groups, and explore visual pattern breakdowns.

- **Code & Text Diff Studio**: Compare two snippets side-by-side or in a unified view, highlighting additions, deletions, and character-level edits.

### Web Development

- **CSS Flexbox & Grid Generator**: Visually construct responsive layouts and generate clean, modern CSS.

- **SVG Optimizer & Inspector**: Minify and clean vector assets by stripping redundant data while visually monitoring quality and file size savings.

- **Color Lab**: Explore an interactive 360-degree color wheel, convert between modern color spaces, simulate vision deficiencies, and evaluate WCAG contrast ratios.

- **Cron Expression Inspector**: Translate cron schedules into clear, human-readable explanations and review upcoming run times.

- **HTTP Headers Workbench**: Look up header specifications, parse User-Agent strings, inspect MIME types, and configure security policies.

### Media and File Studio

- **Image Studio**: Inspect camera metadata and convert or compress images across modern formats such as PNG, JPEG, WebP, and AVIF.

- **Audio Waveform & Tag Inspector**: Visualize audio tracks with an interactive waveform player and extract embedded metadata tags.

- **PDF Studio & Extractor**: View documents locally, extract text, and inspect page structures directly on-device.

## Getting Started

### Prerequisites

- Node.js (`>= 26.0.0`)
- npm (`11`)

### Running Locally

1. Install project dependencies:

   ```bash
   npm install
   ```

2. Start the local development server:

   ```bash
   npm start
   ```

3. Open your browser and navigate to `http://localhost:4200/`.

### Offline Installation

When visiting the application in any modern browser, select the **Install** or **Add to Home Screen** prompt in the address bar to use Microtools completely offline.

### Contributing & Toolchain

See [docs/toolchain.md](docs/toolchain.md) for local verification commands, workspace conventions, CI quality gates, automated maintenance workflows, and release conventions.
