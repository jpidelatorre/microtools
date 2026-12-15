# ROADMAP

- [Add more microtools](#future-microtools)
- [Add more formats to Data Format Studio](#data-format-studio-extended-formats)
- Move Workspace Tabs to Menu Bar
- Improve dialogs
  - Better font dialog
  - Add icons to Command Palette
- Keyboard shortcuts
  - Next/Prev Workspace Tab
  - Close Workspace Tab (prevent browser tab close)
  - ctrl + shift + K to delete line
  - ctrl + shift + J to join lines
  - alt + z to toggle **wrap**
- About/docs
  - Add About/Credits
  - Improve documentation
- Icons
  - Design favicon
  - Change emojis for different icons

## Future microtools

- Text Manipulation
  - [x] Data Format Studio
  - [x] Text Transformer and Decoder Studio
  - [x] Code and Text Diff Studio
  - [ ] Markdown Studio and Exporter
  - [ ] Regex Playground and Explainer
- Web Development
  - [ ] CSS Flexbox and Grid Generator
  - [ ] SVG Optimizer and Inspector
  - [ ] Color Lab
  - [ ] Cron Expression Inspector
  - [ ] HTTP Headers Workbench
- Media and File Studio
  - [ ] Image Studio
  - [ ] Audio Waveform and Tag Inspector
  - [ ] PDF Studio and Extractor
  - [ ] Binary Hex and Inspection Studio
- Data and Database Studio
  - [ ] SQLite Studio
  - [ ] SQL Query Playground
  - [ ] CSV and TSV Studio
  - [ ] Database Schema Studio
- Blockchain and Crypto Studio
  - [ ] Smart Contract Studio
  - [ ] Wallet Key Generator
  - [ ] Transaction Analyzer
  - [ ] Token Standard Studio

## Data Format Studio extended formats

- General data serialization
  > (*) Programmable
  - JSONC
  - JSON5
  - Jsonnet (*)
  - .properties
  - CUE (*) (Configure Unify Execute)
  - KDL (KDL Document Language)
- Simple key-value
  - .env
  - INI
- Devops
  - Terraform / HCL (*)
  - HOCON (*)
- Ecosystem specific
  - RON (Rust Object Notation)
  - NEON (Nette Object Notation)
  - PLIST (Apple / Property List)
- Proprietary (known/constrained properties/values)
  - Apache / .htaccess / httpd.conf
  - nginx.conf
  - Caddyfile
  - Groovy DSLs (Gradle, Jenkins pipeline, etc.)
