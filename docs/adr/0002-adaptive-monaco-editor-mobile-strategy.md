# Adaptive Monaco Editor on Mobile Viewports

Mobile devices require lightweight text inputs, but maintaining separate `<textarea>` and Monaco implementations causes visual discrepancies and doubles feature maintenance. We decided to use Monaco Editor across all viewports with dynamic configuration overrides on screens under 768px (disabling minimaps, glyph margins, code folding, and hover widgets) alongside a manual fallback switch to a plain `<textarea>` for edge-case touch compatibility, surfaced in the **Status Bar** as a per-**Workspace Tab** toggle (`Monaco` / `Plain Text`).
