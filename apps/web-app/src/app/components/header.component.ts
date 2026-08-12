import { UserSettingsService } from '@microtools/core';

export class AppHeaderElement extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
  }

  private render() {
    const settings = UserSettingsService.getSettings();
    const isStacked = settings.layoutMode === 'top-bottom';

    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
          background: var(--bg-surface, #1e1e2e);
          color: var(--text-primary, #cdd6f4);
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }
        .header-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 20px;
          max-width: 1400px;
          margin: 0 auto;
        }
        .brand {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 1.25rem;
          font-weight: 800;
          color: #89b4fa;
          text-decoration: none;
        }
        .actions {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .cmd-btn {
          background: rgba(255, 255, 255, 0.05);
          color: #a6adc8;
          border: 1px solid rgba(255, 255, 255, 0.15);
          padding: 6px 12px;
          border-radius: 8px;
          font-size: 0.85rem;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 8px;
          min-height: 40px;
        }
        .cmd-btn kbd {
          background: #313244;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 0.75rem;
        }
        .icon-btn {
          background: #313244;
          color: #cdd6f4;
          border: 1px solid rgba(255, 255, 255, 0.1);
          padding: 8px;
          border-radius: 8px;
          cursor: pointer;
          min-width: 40px;
          min-height: 40px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
      </style>

      <div class="header-bar">
        <a href="#/" class="brand">
          <span>🛠️ Microtools</span>
        </a>

        <div class="actions">
          <button class="cmd-btn" id="btn-cmd">
            <span>🔍 Search Tools...</span>
            <kbd>Cmd+K</kbd>
          </button>

          <button class="icon-btn" id="btn-layout" title="Toggle Layout Mode (Side-by-Side vs Stacked Up/Down)">
            ${isStacked ? '↕️ Stacked' : '↔️ Split'}
          </button>
        </div>
      </div>
    `;

    this.shadowRoot!.getElementById('btn-cmd')?.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('open-command-palette', { bubbles: true }));
    });

    this.shadowRoot!.getElementById('btn-layout')?.addEventListener('click', () => {
      const current = UserSettingsService.getSettings();
      const nextMode = current.layoutMode === 'side-by-side' ? 'top-bottom' : 'side-by-side';
      UserSettingsService.updateSettings({ layoutMode: nextMode });
      this.render();
      window.location.reload();
    });
  }
}

if (!customElements.get('microtools-header')) {
  customElements.define('microtools-header', AppHeaderElement);
}
