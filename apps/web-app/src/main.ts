import { ToolRegistryService, UserSettingsService } from '@microtools/core';
import { DataFormatStudioPlugin } from '@microtools/tools/text';
import './app/components/header.component.js';
import './app/components/command-palette.component.js';

// 1. Initialize user settings
UserSettingsService.init();

// 2. Register MVP Plugins
const dataStudio = new DataFormatStudioPlugin();
ToolRegistryService.register(dataStudio);

// 3. Configure Monaco loader if require is available
if ((window as any).require) {
  (window as any).require.config({ paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.52.2/min/vs' } });
  (window as any).require(['vs/editor/editor.main'], () => {
    console.log('Monaco Editor loaded successfully');
  });
}

// 4. Main App Container Setup
const app = document.getElementById('app')!;

function renderApp() {
  app.innerHTML = `
    <microtools-header id="app-header"></microtools-header>
    <main style="flex: 1; height: calc(100vh - 65px); overflow: hidden;">
      <microtools-data-format-studio id="tool-view"></microtools-data-format-studio>
    </main>
    <microtools-command-palette id="cmd-palette"></microtools-command-palette>
  `;

  // Global keydown for Cmd+K / Ctrl+K
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      const palette = document.getElementById('cmd-palette') as any;
      if (palette) {
        if (palette.hasAttribute('open')) {
          palette.close();
        } else {
          palette.open();
        }
      }
    }
  });

  window.addEventListener('open-command-palette', () => {
    const palette = document.getElementById('cmd-palette') as any;
    if (palette) palette.open();
  });
}

renderApp();
