# Angular `@angular/build:library` Migration and Vitest ESM Config Options

- **Ticket:** [#101](https://github.com/jpidelatorre/microtools/issues/101) (Map: [#100](https://github.com/jpidelatorre/microtools/issues/100))
- **Date:** 2026-12-03
- **Toolchain observed:** `@angular/build@22.3.0`, `@angular/cli@22.3.0`, `ng-packagr@22.3.0`, `vitest@5.1.2`, `vite@8.3.8`, `typescript@6.0.3`, `node >=26.0.0`

---

## Summary

1. **`@angular/build:ng-packagr` → `@angular/build:library`:**
   - `@angular/build:ng-packagr` is deprecated as of `@angular/build@22.3.0` (`node_modules/@angular/build/builders.json`, `src/builders/ng-packagr/builder.js`).
   - `@angular/build:library` does **not** read `ng-package.json` and does **not** use `ng-packagr` (which is only an optional `peerDependency` of `@angular/build`). Once all four libraries (`plugin-sdk`, `core`, `ui`, `tools`) migrate, `ng-packagr` can be removed from root `package.json` `devDependencies` and all four `projects/*/ng-package.json` files can be deleted.
   - **Required config change:** Each library's `projects/<lib>/package.json` **must** define an `"exports"` field with a `"."` primary entry point (e.g. `"exports": { ".": { "default": "./src/public-api.ts" } }`), because `normalizeEntryPoints` in `node_modules/@angular/build/src/builders/library/pipeline/entry-points.js` throws if `exports` is missing.
   - Angular ships a first-party migration schematic (`ng g @schematics/angular:use-library-builder` in `@schematics/angular/migrations/use-library-builder/migration.js`) that automates these edits.
2. **`vitest-base.config.ts` ESM-in-CJS warning:**
   - **Recommended: Option A — Rename `vitest-base.config.ts` to `vitest-base.config.mts`** and update `package.json` `"test"` script to `ng test --watch=false --runner-config=vitest-base.config.mts`.
   - **Why Option A over Option B (`"type": "module"` in root `package.json`):** Renaming to `.mts` satisfies Vite 8's `isFilePathESM()` check in `bundleAndLoadConfigFile` (`node_modules/vite/dist/node/chunks/node.js`) with zero workspace-wide side effects. Adding `"type": "module"` to root `package.json` changes Node 26's default module resolution for all `.js`/`.ts` files at the workspace root and `e2e/` (where `e2e/*.spec.ts` currently use extensionless `./helpers` imports transformed by Playwright, not native Node ESM).

---

## 1. Migrating `@angular/build:ng-packagr` → `@angular/build:library`

### Primary Sources Inspected
- `node_modules/@angular/build/builders.json`
- `node_modules/@angular/build/package.json`
- `node_modules/@angular/build/src/builders/ng-packagr/schema.json` & `builder.js`
- `node_modules/@angular/build/src/builders/library/schema.json`, `builder.js`, `options.js`
- `node_modules/@angular/build/src/builders/library/pipeline/entry-points.js`, `compilation.js`, `package-manifests.js`, `build-action.js`
- `node_modules/@schematics/angular/migrations/use-library-builder/migration.js`
- Repo files: `angular.json`, `package.json`, `tsconfig.json`, `projects/{plugin-sdk,core,ui,tools}/{ng-package.json,package.json,tsconfig.lib.json,tsconfig.lib.prod.json}`

### Deprecation & `ng-packagr` Dependency
- `node_modules/@angular/build/builders.json` (lines 28–31) marks `ng-packagr` as:
  `"Build a library with ng-packagr. (Deprecated: Use '@angular/build:library' instead.)"`
- `node_modules/@angular/build/src/builders/ng-packagr/builder.js` (lines 56–60) logs the deprecation warning (`Deprecated since v22.3`) and dynamically `require('ng-packagr')`.
- `node_modules/@angular/build/src/builders/library/builder.js` never imports `ng-packagr`; it compiles with Angular's AOT compiler (`createAngularCompilation('aot', false)`) and bundles with `rolldown` + `rolldown-plugin-dts` (direct dependencies of `@angular/build@22.3.0`).
- In `node_modules/@angular/build/package.json` (lines 70, 106–108), `ng-packagr` is an **optional** `peerDependency`.
- **Conclusion:** Once all four libraries (`plugin-sdk`, `core`, `ui`, `tools`) migrate to `@angular/build:library`, `ng-packagr` (`"ng-packagr": "22.3.0"`) is **not** needed in root `package.json` `devDependencies` and can be removed.

### Schema Differences (`ng-packagr` vs `library`)
| Option | `@angular/build:ng-packagr` | `@angular/build:library` | Impact on `microtools` |
|---|---|---|---|
| `project` | Optional (`ng-package.json` path) | **Removed** (`additionalProperties: false`) | Not set in `angular.json`, so no removal needed; `projects/*/ng-package.json` are ignored and can be deleted. |
| `tsConfig` | Optional | **Required** (`"required": ["tsConfig"]`) | Currently set in `configurations.production` & `configurations.development` (with `defaultConfiguration: "production"`). Works as-is, or `development` `tsConfig` can be moved to `options.tsConfig` (as `use-library-builder` does). |
| `outputPath` | From `ng-package.json#dest` (`../../dist/<lib>`) | Optional; defaults to `dist/<projectName>` (`options.js:88`) | Matches `dist/{plugin-sdk,core,ui,tools}`; can be set explicitly in `angular.json` `options.outputPath` for clarity. |
| `assets` | From `ng-package.json#assets` | Builder option (`LICENSE*`, `README.md` copied by default in `options.js:67-70`) | None of the four `ng-package.json` files specify custom `assets`. |
| `allowedNonPeerDependencies` | From `ng-package.json#allowedNonPeerDependencies` | Builder option (default `[/^tslib$/]` in `options.js:57`) | All four `projects/*/package.json` only list `"tslib": "^2.3.0"` in `dependencies`, which is allowed by default. |
| `declarationMap`, `compilationMode` | From `tsConfig` | Optional builder overrides; otherwise read from `tsConfig` (`compilation.js:98-99`) | Existing `tsconfig.lib.json` (`declarationMap: true`) and `tsconfig.lib.prod.json` (`declarationMap: false`, `compilationMode: "partial"`) continue to work unchanged. |

### Required Changes per Library
Each of `projects/plugin-sdk`, `projects/core`, `projects/ui`, and `projects/tools` currently has:
- `ng-package.json` specifying `"dest": "../../dist/<lib>"` and `"lib": { "entryFile": "src/public-api.ts" }`.
- `package.json` with `name`, `version`, `peerDependencies`, `dependencies` (`tslib`), `sideEffects: false`, and **no `"exports"` field**.

Under `@angular/build:library`:
1. **`projects/<lib>/package.json` (REQUIRED):** Must add `"exports"` defining the primary entry point `"."`, e.g.:
   ```json
   "exports": {
     ".": {
       "default": "./src/public-api.ts"
     }
   }
   ```
   `normalizeEntryPoints` (`entry-points.js:102-148`) throws if `package.json` lacks `exports` or `"."`. During build, `generatePackageManifests` (`package-manifests.js:25-110`) rewrites the emitted `dist/<lib>/package.json` `exports` to point `"types"` to `./types/<bundle>.d.ts` and `"default"` to `./fesm2022/<bundle>.mjs` (plus `"type": "module"`, `"main"`, `"module"`, `"typings"`, `"types"`).
2. **`angular.json`:** Update `"builder": "@angular/build:ng-packagr"` → `"builder": "@angular/build:library"` for `plugin-sdk`, `core`, `ui`, and `tools` (optionally setting `"options": { "tsConfig": "projects/<lib>/tsconfig.lib.json", "outputPath": "dist/<lib>" }` and keeping `configurations.production`).
3. **Cleanup:** Delete `projects/{plugin-sdk,core,ui,tools}/ng-package.json` and remove `"ng-packagr": "22.3.0"` from root `package.json`.
4. **`tsconfig.lib.json` / `tsconfig.lib.prod.json`:** No changes required (`outDir`, `declaration`, `declarationMap`, `paths`, and `angularCompilerOptions.compilationMode` remain valid).
5. **Migration schematic:** `ng g @schematics/angular:use-library-builder` (`@schematics/angular@22.3.0`) performs steps 1–3 automatically.

---

## 2. Resolving the Vitest `configLoader: 'native'` ESM-in-CJS Warning

### Root Cause (Primary Source)
In `node_modules/vite/dist/node/chunks/node.js` (`vite@8.3.8`):
- `loadConfigFromFile` (line 38767) defaults to `configLoader = "bundle"`.
- `bundleAndLoadConfigFile` (lines 38822–38830) computes `isESM = typeof process.versions.deno === "string" || isFilePathESM(resolvedPath)` and runs `createNativeConfigCompatPlugin` (lines 36057–36092) to warn about features incompatible with `configLoader: 'native'` (planned to become the default in a future major Vite release).
- Because root `package.json` has no `"type"` field (defaulting to CommonJS) and `vitest-base.config.ts` uses `.ts` (not `.mts`), `isFilePathESM('.../vitest-base.config.ts')` is `false`. `findEsmSyntaxInCjs` detects `import`/`export default`/`import.meta.url` in `vitest-base.config.ts` and emits:
  `ESM syntax in a file loaded as CommonJS (vitest-base.config.ts:1:1). Use a .mjs extension or set "type": "module" in the closest package.json`.

### Comparison: Option A vs. Option B

#### Option A: Rename `vitest-base.config.ts` → `vitest-base.config.mts`
- **Mechanism:** `.mts` makes `isFilePathESM()` return `true` regardless of `package.json` `"type"`. Inside the `isESM` branch (`node.js:36080-36088`), `vitest-base.config.mts` only imports `'node:url'` and `'vitest/config'` and uses `import.meta.url` (no `__dirname`/`__filename`, no extensionless relative imports, no JSON imports), so `nativeIncompatibilities` is empty and the warning disappears.
- **Impact across repo:**
  - `package.json` `"test"` script: Update `--runner-config=vitest-base.config.ts` → `--runner-config=vitest-base.config.mts`.
  - `angular.json`: No `runnerConfig` is set in any project's `test` target (`microtools-app`, `plugin-sdk`, `core`, `ui`, `tools`), so no changes needed. Moreover, `@angular/build:unit-test`'s `findVitestBaseConfig` (`node_modules/@angular/build/src/builders/unit-test/runners/vitest/configuration.js:24-31`) explicitly includes `'vitest-base.config.mts'` in `POTENTIAL_CONFIGS`.
  - `test-setup.ts`: Referenced via `fileURLToPath(new URL('./test-setup.ts', import.meta.url))` and executed by Vitest's module runner, not Vite's config loader — unaffected.
  - `playwright.config.ts`, `e2e/*.spec.ts`, `commit-and-tag-version` (`.versionrc.json`), `lint-staged` (`.lintstagedrc`), `husky` (`.husky/pre-commit`), `tsconfig.json`: Completely unaffected.

#### Option B: Add `"type": "module"` to root `package.json`
- **Mechanism:** Marks all `.js` and `.ts` files under the workspace root (unless overridden by a closer `package.json`) as ESM, so `isFilePathESM('.../vitest-base.config.ts')` returns `true`.
- **Impact across repo:**
  - `vitest-base.config.ts`, `test-setup.ts`: No warning; `test-setup.ts` has no CJS globals or `require()`.
  - `angular.json` / `ng test --runner-config=vitest-base.config.ts`: Works without renaming.
  - `.lintstagedrc`, `.versionrc.json`: Pure JSON files; unaffected. `commit-and-tag-version@13.5.0` and `lint-staged@^17.6.3` run as external CLIs and are unaffected.
  - `playwright.config.ts` & `e2e/*.spec.ts`: `playwright.config.ts` uses ESM syntax (`import`/`export default`) and no CJS globals. However, five `e2e/*.spec.ts` files (`offline-and-build.spec.ts`, `accessibility-and-mobile.spec.ts`, `studios-full.spec.ts`, `workbench-chrome.spec.ts`, `microtool-transformation.spec.ts`) use extensionless relative imports (`import { attachErrorTrackers } from './helpers'`). Playwright's own TS loader handles this, **but** setting `"type": "module"` at the workspace root means Node 26's native TypeScript/ESM loader will treat any future root-level `.ts` or `.js` scripts as strict ESM (requiring `.ts`/`.js` extensions on relative imports and forbidding `require`/`__dirname` unless `.cjs`/`.cts` is used).
  - `projects/*/package.json`: Not affected (they only define library metadata, and `@angular/build:library` already emits `"type": "module"` into `dist/<lib>/package.json`).

### Recommendation
- **Choose Option A** (rename `vitest-base.config.ts` → `vitest-base.config.mts` and update `package.json` `"test"` script). It is a two-line, zero-risk change scoped strictly to Vitest configuration, aligned with `@angular/build:unit-test`'s `POTENTIAL_CONFIGS`, and avoids imposing workspace-wide Node ESM semantics on future scripts or tooling.
