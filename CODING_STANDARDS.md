# Coding Standards

Review-time judgement calls for `microtools`. Mechanical formatting and typechecking are enforced by Prettier, `ngc`, and `@axe-core/playwright`.

## Angular Reactivity & Lifecycle

- Derive state with `computed()` and `linkedSignal()`. Do not use `effect()` to propagate state (`signal.set()` / `signal.update()` inside `effect()`).
- Use `afterRenderEffect()` for DOM measurements and focus management instead of `effect()` + `setTimeout(..., 0)`.

## Styling

- Use component-level CSS only. Never introduce Tailwind or external CSS frameworks.
- Use native CSS nesting (`&`, `&:hover`, nested child selectors) inside component stylesheets to keep related rules grouped, readable, and concise.

## Accessibility & Color Contrast

- **WCAG 2.5.3 (Label in Name)**: When a button has both visible text and an `aria-label`, the `aria-label` must include the visible text verbatim (e.g., `"Monaco — Switch to Plain Text Editor"`, `"1 Problems reported"`).
- **Hover Contrast**: Darken hover backgrounds (`rgba(0, 0, 0, ...)`) on colored bars with white foreground text rather than lightening them (`rgba(255, 255, 255, ...)`), so contrast stays `>= 4.5:1`.

## Monaco Editor

- Trigger `MonacoLoaderService.remeasureWhenFontLoaded(...)` when creating editors or changing `editorFont` so web fonts (`font-display: swap`) do not cause caret drift or word-wrap misalignment.

## Library Boundaries & Vocabulary

- Respect the dependency order: `@microtools/plugin-sdk` → `@microtools/core` → `@microtools/ui` → `@microtools/tools` → `microtools-app`. Use Angular DI `InjectionToken` seams (e.g., `provideMonacoLanguages`, `provideLanguageFormatValidators`) instead of upward imports.
- Use the canonical terms defined in [CONTEXT.md](CONTEXT.md).
