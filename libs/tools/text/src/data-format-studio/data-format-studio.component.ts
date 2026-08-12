import { DataFormatStudioPlugin } from './data-format-studio.plugin.js';
import { UrlCompressorService, UserSettingsService } from '@microtools/core';
import '@microtools/ui';

export class DataFormatStudioElement extends HTMLElement {
  private plugin = new DataFormatStudioPlugin();
  private inputFormat: 'json' | 'yaml' = 'json';
  private outputFormat: 'json' | 'yaml' = 'json';
  private indentSize: number = 2;
  private inputData: string = '';
  private activeTab: 'input' | 'output' = 'input';

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    const defaultInput = '{\n  "name": "Microtools",\n  "version": "0.1.0",\n  "description": "Mobile-First PWA Utility Suite",\n  "features": [\n    "Offline PWA",\n    "Signals Reactivity",\n    "JSON & YAML Conversion"\n  ]\n}';
    this.inputData = defaultInput;
    this.render();
  }

  private render() {
    const settings = UserSettingsService.getSettings();
    const result = this.plugin.execute({
      inputData: this.inputData,
      inputFormat: this.inputFormat,
      outputFormat: this.outputFormat,
      indentSize: this.indentSize,
      mode: this.inputFormat !== this.outputFormat ? 'convert' : 'format'
    });

    const isStacked = settings.layoutMode === 'top-bottom';

    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: flex;
          flex-direction: column;
          height: 100%;
          width: 100%;
          box-sizing: border-box;
          background: var(--bg-primary, #11111b);
          color: var(--text-primary, #cdd6f4);
          font-family: var(--font-family-ui, sans-serif);
        }
        .toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 16px;
          background: var(--bg-surface, #1e1e2e);
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
          flex-wrap: wrap;
          gap: 10px;
        }
        .tool-title {
          font-size: 1.1rem;
          font-weight: 700;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .controls {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }
        select, input[type="number"], button {
          background: #313244;
          color: #cdd6f4;
          border: 1px solid rgba(255, 255, 255, 0.15);
          padding: 6px 10px;
          border-radius: 6px;
          font-size: 0.85rem;
          min-height: 36px;
          cursor: pointer;
        }
        button.action-btn {
          background: #89b4fa;
          color: #11111b;
          font-weight: 600;
        }
        button.action-btn:hover {
          background: #b4befe;
        }
        .tabs {
          display: none;
          background: #181825;
          padding: 4px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }
        .tab-btn {
          flex: 1;
          background: none;
          border: none;
          padding: 8px;
          color: #a6adc8;
          font-weight: 600;
        }
        .tab-btn.active {
          background: #313244;
          color: #cdd6f4;
          border-radius: 6px;
        }
        .workspace {
          display: flex;
          flex: 1;
          height: calc(100% - 60px);
          overflow: hidden;
          flex-direction: ${isStacked ? 'column' : 'row'};
        }
        .pane {
          flex: 1;
          display: flex;
          flex-direction: column;
          min-height: 200px;
          position: relative;
          border-right: 1px solid rgba(255, 255, 255, 0.1);
        }
        .pane-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 8px 12px;
          background: #181825;
          font-size: 0.8rem;
          font-weight: 600;
          text-transform: uppercase;
          color: #a6adc8;
        }
        .error-bar {
          background: #f38ba8;
          color: #11111b;
          padding: 8px 12px;
          font-size: 0.85rem;
          font-weight: 600;
        }
        @media (max-width: 767px) {
          .tabs {
            display: flex;
          }
          .pane {
            display: none;
          }
          .pane.active-pane {
            display: flex;
          }
        }
      </style>

      <div class="toolbar">
        <div class="tool-title">
          <span>⚡ Data Format Studio</span>
        </div>
        <div class="controls">
          <label>From:
            <select id="select-input-format">
              <option value="json" ${this.inputFormat === 'json' ? 'selected' : ''}>JSON</option>
              <option value="yaml" ${this.inputFormat === 'yaml' ? 'selected' : ''}>YAML</option>
            </select>
          </label>
          <label>To:
            <select id="select-output-format">
              <option value="json" ${this.outputFormat === 'json' ? 'selected' : ''}>JSON</option>
              <option value="yaml" ${this.outputFormat === 'yaml' ? 'selected' : ''}>YAML</option>
            </select>
          </label>
          <button id="btn-format" class="action-btn">Format</button>
          <button id="btn-minify">Minify</button>
          <button id="btn-swap">Swap</button>
          <button id="btn-share">Share Micro-URL</button>
        </div>
      </div>

      <div class="tabs">
        <button class="tab-btn ${this.activeTab === 'input' ? 'active' : ''}" id="tab-input">Input (${this.inputFormat.toUpperCase()})</button>
        <button class="tab-btn ${this.activeTab === 'output' ? 'active' : ''}" id="tab-output">Output (${this.outputFormat.toUpperCase()})</button>
      </div>

      ${result.error ? `<div class="error-bar">⚠️ ${result.error}</div>` : ''}

      <div class="workspace">
        <div class="pane ${this.activeTab === 'input' ? 'active-pane' : ''}">
          <div class="pane-header">
            <span>Input (${this.inputFormat.toUpperCase()})</span>
            <button id="btn-clear" style="padding: 2px 6px; font-size: 0.75rem;">Clear</button>
          </div>
          <microtools-monaco-editor id="input-editor" language="${this.inputFormat}" value="${this.escapeHtml(this.inputData)}"></microtools-monaco-editor>
        </div>

        <div class="pane ${this.activeTab === 'output' ? 'active-pane' : ''}">
          <div class="pane-header">
            <span>Output Result (${this.outputFormat.toUpperCase()})</span>
            <microtools-copy-button text="${this.escapeHtml(result.outputData)}"></microtools-copy-button>
          </div>
          <microtools-monaco-editor id="output-editor" language="${this.outputFormat}" readonly="true" value="${this.escapeHtml(result.outputData)}"></microtools-monaco-editor>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  private bindEvents() {
    const root = this.shadowRoot!;

    const selectIn = root.getElementById('select-input-format') as HTMLSelectElement;
    if (selectIn) {
      selectIn.addEventListener('change', () => {
        this.inputFormat = selectIn.value as any;
        this.render();
      });
    }

    const selectOut = root.getElementById('select-output-format') as HTMLSelectElement;
    if (selectOut) {
      selectOut.addEventListener('change', () => {
        this.outputFormat = selectOut.value as any;
        this.render();
      });
    }

    const inputEditor = root.getElementById('input-editor');
    if (inputEditor) {
      inputEditor.addEventListener('editor-change', (e: any) => {
        this.inputData = e.detail.value;
      });
    }

    root.getElementById('btn-format')?.addEventListener('click', () => {
      this.render();
    });

    root.getElementById('btn-minify')?.addEventListener('click', () => {
      const provider = DataFormatRegistry.getProvider(this.inputFormat);
      if (provider) {
        const minified = provider.minify(this.inputData);
        if (minified.data) {
          this.inputData = minified.data;
        }
      }
      this.render();
    });

    root.getElementById('btn-swap')?.addEventListener('click', () => {
      const tempFormat = this.inputFormat;
      this.inputFormat = this.outputFormat;
      this.outputFormat = tempFormat;
      this.render();
    });

    root.getElementById('btn-clear')?.addEventListener('click', () => {
      this.inputData = '';
      this.render();
    });

    root.getElementById('btn-share')?.addEventListener('click', () => {
      const shareUrl = UrlCompressorService.generateShareUrl(window.location.origin, this.plugin.id, {
        inputData: this.inputData,
        inputFormat: this.inputFormat,
        outputFormat: this.outputFormat
      });
      navigator.clipboard.writeText(shareUrl);
      alert('Shareable Micro-URL copied to clipboard!');
    });

    root.getElementById('tab-input')?.addEventListener('click', () => {
      this.activeTab = 'input';
      this.render();
    });

    root.getElementById('tab-output')?.addEventListener('click', () => {
      this.activeTab = 'output';
      this.render();
    });
  }

  private escapeHtml(str: string): string {
    return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}

if (!customElements.get('microtools-data-format-studio')) {
  customElements.define('microtools-data-format-studio', DataFormatStudioElement);
}
