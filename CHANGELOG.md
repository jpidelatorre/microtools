# Changelog

All notable changes to this project will be documented in this file. See [commit-and-tag-version](https://github.com/absolute-version/commit-and-tag-version) for commit guidelines.

## 0.0.0 (2026-08-18)

### Features

- add Matt Pocock agent skills and update skills-lock.json ([5139669](https://github.com/jpidelatorre/microtools/commit/51396694341bfa9aad4b44b03c9ba74fac75c3d2))
- add playwright-cli skill with comprehensive documentation and reference guides ([302ea2b](https://github.com/jpidelatorre/microtools/commit/302ea2bbb14351425d5f769d9d9d477b875abd91))
- add skill documentation and references for Angular, Vitest, and Playwright ([b00b854](https://github.com/jpidelatorre/microtools/commit/b00b85473c11fbceb8e24f0d55ae358ce88be14a))
- automate CHANGELOG.md generation from Conventional Commits ([#19](https://github.com/jpidelatorre/microtools/issues/19)) ([e930f3e](https://github.com/jpidelatorre/microtools/commit/e930f3eb924860a32d367c57d6cc1c4fa1399677))
- implement Code and Text Diff Studio with preprocessing filters and visual comparison ([#7](https://github.com/jpidelatorre/microtools/issues/7)) ([d564801](https://github.com/jpidelatorre/microtools/commit/d564801c61f89c0933ebdb55d2ead5cff83c13a5))
- implement Data Format Studio with multi-format providers and tree view ([#5](https://github.com/jpidelatorre/microtools/issues/5)) ([d454ba2](https://github.com/jpidelatorre/microtools/commit/d454ba2ed8cdf7c36966bdcda646509194600d2e))
- implement local state persistence with Dexie.js and micro-URL hash sharing ([#4](https://github.com/jpidelatorre/microtools/issues/4)) ([a4f7b6a](https://github.com/jpidelatorre/microtools/commit/a4f7b6ade8fdf77178aab72d9d0e2614e96ed06a))
- implement Microtools MVP with Data Format Studio supporting JSON and YAML ([8378b6f](https://github.com/jpidelatorre/microtools/commit/8378b6fa1fd10e66dcb699910173afbd5c9c3d24))
- implement mobile-first responsive shell and adaptive Monaco editor wrappers ([#3](https://github.com/jpidelatorre/microtools/issues/3)) ([eb9aa71](https://github.com/jpidelatorre/microtools/commit/eb9aa7156d35db19a0cf6f44b12075ead6267586))
- implement PWA offline suite with Service Worker, web manifest, and offline indicator ([#8](https://github.com/jpidelatorre/microtools/issues/8)) ([bf6bee9](https://github.com/jpidelatorre/microtools/commit/bf6bee9cf9b39e618b4cf8cca71846b2a2d831c6))
- implement Text Transformer and Decoder Studio with case, codecs, and JWT inspector ([#6](https://github.com/jpidelatorre/microtools/issues/6)) ([187d983](https://github.com/jpidelatorre/microtools/commit/187d9831223a3d0b5bbce87db7e40f0477629699))
- scaffold Angular 22 workspace with plugin architecture and tracer tool ([#2](https://github.com/jpidelatorre/microtools/issues/2)) ([246f121](https://github.com/jpidelatorre/microtools/commit/246f12157dd1e4417b3c9cd098f6b6e9f1fe4698))
- **specs:** add internal tool extensibility model and extension registries ([acd8010](https://github.com/jpidelatorre/microtools/commit/acd80104d066610dfee1bd6bbb4a073d6b30d289))
- **testing:** configure Playwright E2E testing and add tests for tool registry and transformation seams ([11b75db](https://github.com/jpidelatorre/microtools/commit/11b75dbef1ca4e41315b3d48317ac73422c75ecb))
- **tools:** add format auto-detection and output format selection in Data Format Studio ([#9](https://github.com/jpidelatorre/microtools/issues/9)) ([6a56d77](https://github.com/jpidelatorre/microtools/commit/6a56d774a9a5e823b7f1249356211c8e170d6387))
- **ui:** display shell options toolbar across desktop layout ([64b2da1](https://github.com/jpidelatorre/microtools/commit/64b2da1840c82d228907b6add7781ae25f45d19a))

### Bug Fixes

- **data-format:** preserve target format during minification and compact YAML and XML ([#11](https://github.com/jpidelatorre/microtools/issues/11)) ([8e7d341](https://github.com/jpidelatorre/microtools/commit/8e7d3417a4a8a4b67e8f3758fe711f1fa0b7fa89))
- **diff-studio:** prevent horizontal layout growth on initialization of split Monaco inputs ([#10](https://github.com/jpidelatorre/microtools/issues/10)) ([4454ba8](https://github.com/jpidelatorre/microtools/commit/4454ba81725487312d9d8ea52fcdfca464ac7cd3))
- **ui:** instantiate dynamic Monaco Editor and Diff Editor with lazy loading and esbuild loader support ([3a7dfa2](https://github.com/jpidelatorre/microtools/commit/3a7dfa226526c19cef36aed8adf79b1318140efb))

### Code Refactoring

- **specs:** consolidate overlapping tools into unified studios ([48a97c9](https://github.com/jpidelatorre/microtools/commit/48a97c93369ffdb751a063e0046974492a51e81f))

### Documentation

- add accessibility, ARIA, themes, and reduced motion specifications ([c43f879](https://github.com/jpidelatorre/microtools/commit/c43f8793cdaf08593e826e2e3effaa522ad26215))
- add Action Catalog and Hotkey Registry terms to domain model ([b7a07d9](https://github.com/jpidelatorre/microtools/commit/b7a07d954cc2d4b33aaabcf74da55e3cbdb88dc7))
- add advanced tool management, favorites, tag search, and per-tool settings specifications ([c14baca](https://github.com/jpidelatorre/microtools/commit/c14baca1e257763ed0b8e0a90ad88150ad4824eb))
- add agent rules and format markdown specifications ([297f6d9](https://github.com/jpidelatorre/microtools/commit/297f6d90a9d2d2362ba5638146674843838d7de7))
- add Color Lab and HTTP Headers Workbench tool specifications ([6812adc](https://github.com/jpidelatorre/microtools/commit/6812adc8a7467464b347bf1cdcafd6b7dce1a0d7))
- add command palette and shareable micro-urls architecture specifications ([58a1072](https://github.com/jpidelatorre/microtools/commit/58a10722dcaa60dd65081f361bbc2cc7ce311633))
- add long-running operation notifications and progress architecture specifications ([77ddb6f](https://github.com/jpidelatorre/microtools/commit/77ddb6ff6102bf395d7140d5c8ba22deb60f7d30))
- add mobile UI layout toggle spec for stacked up/down vs single pane mode ([14289a9](https://github.com/jpidelatorre/microtools/commit/14289a9b1bb8ec77a9353ccd77ee551e63783027))
- add System View Tab to domain model ([bc2f1a4](https://github.com/jpidelatorre/microtools/commit/bc2f1a426f8665bd0fdf6ad026ab31853030f44d))
- add user settings, layout modes, monaco themes, and google fonts typography specifications ([1485408](https://github.com/jpidelatorre/microtools/commit/148540814f767569be7511139a0773706b4293a6))
- adjust spec relative links and mermaid flowchart orientation ([83fd314](https://github.com/jpidelatorre/microtools/commit/83fd3149be4fc905002e38bd8c65721b41ee0f4f))
- explicitly document default features as built-in extension modules ([bf4a904](https://github.com/jpidelatorre/microtools/commit/bf4a904aec77fc6638794cf6bb42a17f2bf24578))
- explicitly specify Vitest for unit testing and Playwright for E2E testing ([2cbc3b9](https://github.com/jpidelatorre/microtools/commit/2cbc3b94e8c244b263a5b3d325bfbee6a50f9a1c))
- rename spec files with logical numbering ([3bbf1b6](https://github.com/jpidelatorre/microtools/commit/3bbf1b68a68c17e5ed18e8236cce0fe37704b8b7))
- replace tables with tool section headings in 04-tool-catalog.md ([4fd2ed8](https://github.com/jpidelatorre/microtools/commit/4fd2ed82b943353cc648a612d9cae891cbbbc784))
- rewrite README with self-contained product overview and tool catalog ([7998c2f](https://github.com/jpidelatorre/microtools/commit/7998c2f6f90e25e119d010a38d56c00594b66e0c))
- **spec:** add comprehensive IDE redesign specification document ([2b0fb9f](https://github.com/jpidelatorre/microtools/commit/2b0fb9fd1c0f45c8798d3c2e0739f9d05109833c))
- switch to Angular Workspace architecture and configure Angular CLI MCP server ([98a364a](https://github.com/jpidelatorre/microtools/commit/98a364ab8c20d1419a5c8f743e9498447a9cc0a8))
- update domain model with IDE viewport and workspace tab terms ([b53f32d](https://github.com/jpidelatorre/microtools/commit/b53f32d981a7e7cfd5da6fac2f8f6eb405335a13))
- update git workflow instructions and add node_modules to gitignore ([1423a6e](https://github.com/jpidelatorre/microtools/commit/1423a6ebcbff5d7557c6f883dae4a83aa5281010))
- update issue-tracker conventions to use github-mcp-server ([6803c1d](https://github.com/jpidelatorre/microtools/commit/6803c1db6811b054e16a0242db4df2ae59f5eca1))
