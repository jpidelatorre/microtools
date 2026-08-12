import { ToolRegistryService } from '@microtools/core';

export class CommandPaletteElement extends HTMLElement {
  static get observedAttributes() {
    return ['open'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
  }

  attributeChangedCallback(name: string, oldValue: string, newValue: string) {
    if (name === 'open') {
      this.render();
      if (this.hasAttribute('open')) {
        setTimeout(() => {
          const input = this.shadowRoot?.getElementById('search-input') as HTMLInputElement;
          if (input) input.focus();
        }, 50);
      }
    }
  }

  private render() {
    const isOpen = this.hasAttribute('open');
    if (!isOpen) {
      this.shadowRoot!.innerHTML = '';
      return;
    }

    const tools = ToolRegistryService.getAll();

    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          position: fixed;
          inset: 0;
          z-index: 10000;
          display: flex;
          align-items: flex-start;
          justify-content: center;
          padding-top: 80px;
        }
        .backdrop {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.7);
          backdrop-filter: blur(4px);
        }
        .modal {
          position: relative;
          width: 90%;
          max-width: 600px;
          background: var(--bg-surface, #1e1e2e);
          color: var(--text-primary, #cdd6f4);
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.15);
          box-shadow: 0 16px 48px rgba(0, 0, 0, 0.6);
          overflow: hidden;
        }
        .search-box {
          display: flex;
          align-items: center;
          padding: 14px 18px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }
        input {
          width: 100%;
          background: none;
          border: none;
          color: #cdd6f4;
          font-size: 1.1rem;
          outline: none;
        }
        .results {
          max-height: 360px;
          overflow-y: auto;
          padding: 8px;
        }
        .tool-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 14px;
          border-radius: 8px;
          cursor: pointer;
          text-decoration: none;
          color: inherit;
        }
        .tool-item:hover {
          background: #313244;
        }
        .tool-name {
          font-weight: 600;
        }
        .tool-category {
          font-size: 0.75rem;
          background: #45475a;
          padding: 2px 8px;
          border-radius: 4px;
          color: #bac2de;
        }
      </style>

      <div class="backdrop" id="backdrop"></div>
      <div class="modal" role="dialog" aria-modal="true" aria-label="Command Palette">
        <div class="search-box">
          <input type="text" id="search-input" placeholder="Type a tool name or tag (e.g. json, yaml)..." />
        </div>
        <div class="results" id="results-list">
          ${tools.map(tool => `
            <a href="#/tools/${tool.id}" class="tool-item" data-id="${tool.id}">
              <div>
                <div class="tool-name">${tool.name}</div>
                <div style="font-size: 0.8rem; color: #a6adc8;">${tool.description}</div>
              </div>
              <span class="tool-category">${tool.category}</span>
            </a>
          `).join('')}
        </div>
      </div>
    `;

    this.shadowRoot!.getElementById('backdrop')?.addEventListener('click', () => this.close());
    const input = this.shadowRoot!.getElementById('search-input') as HTMLInputElement;

    if (input) {
      input.addEventListener('input', () => {
        const query = input.value;
        const filtered = ToolRegistryService.search(query);
        const list = this.shadowRoot!.getElementById('results-list');
        if (list) {
          list.innerHTML = filtered.map(tool => `
            <a href="#/tools/${tool.id}" class="tool-item" data-id="${tool.id}">
              <div>
                <div class="tool-name">${tool.name}</div>
                <div style="font-size: 0.8rem; color: #a6adc8;">${tool.description}</div>
              </div>
              <span class="tool-category">${tool.category}</span>
            </a>
          `).join('');
          this.bindItems();
        }
      });
    }

    this.bindItems();
  }

  private bindItems() {
    const items = this.shadowRoot!.querySelectorAll('.tool-item');
    items.forEach(item => {
      item.addEventListener('click', () => {
        this.close();
      });
    });
  }

  close() {
    this.removeAttribute('open');
  }

  open() {
    this.setAttribute('open', '');
  }
}

if (!customElements.get('microtools-command-palette')) {
  customElements.define('microtools-command-palette', CommandPaletteElement);
}
