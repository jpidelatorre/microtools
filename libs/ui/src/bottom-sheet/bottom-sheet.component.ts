export class BottomSheetElement extends HTMLElement {
  static get observedAttributes() {
    return ['open', 'title'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
      :host {
        display: none;
        position: fixed;
        inset: 0;
        z-index: 9999;
      }
      :host([open]) {
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
      }
      .backdrop {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.6);
        backdrop-filter: blur(4px);
        animation: fadeIn 0.2s ease;
      }
      .sheet {
        position: relative;
        background: var(--bg-surface, #1e1e2e);
        color: var(--text-primary, #cdd6f4);
        border-top-left-radius: 16px;
        border-top-right-radius: 16px;
        padding: 20px;
        max-height: 80vh;
        overflow-y: auto;
        border-top: 1px solid rgba(255, 255, 255, 0.1);
        box-shadow: 0 -8px 32px rgba(0, 0, 0, 0.5);
        animation: slideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      }
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 16px;
      }
      .title {
        font-size: 1.1rem;
        font-weight: 600;
        margin: 0;
      }
      .close-btn {
        background: none;
        border: none;
        color: var(--text-secondary, #a6adc8);
        font-size: 1.5rem;
        cursor: pointer;
        min-width: 44px;
        min-height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes slideUp {
        from { transform: translateY(100%); }
        to { transform: translateY(0); }
      }
    `;

    const backdrop = document.createElement('div');
    backdrop.className = 'backdrop';
    backdrop.addEventListener('click', () => this.close());

    const sheet = document.createElement('div');
    sheet.className = 'sheet';

    const header = document.createElement('div');
    header.className = 'header';

    const title = document.createElement('h3');
    title.className = 'title';
    title.id = 'sheet-title';

    const closeBtn = document.createElement('button');
    closeBtn.className = 'close-btn';
    closeBtn.innerHTML = '&times;';
    closeBtn.setAttribute('aria-label', 'Close sheet');
    closeBtn.addEventListener('click', () => this.close());

    header.appendChild(title);
    header.appendChild(closeBtn);

    const slot = document.createElement('slot');

    sheet.appendChild(header);
    sheet.appendChild(slot);

    this.shadowRoot!.appendChild(style);
    this.shadowRoot!.appendChild(backdrop);
    this.shadowRoot!.appendChild(sheet);
  }

  attributeChangedCallback(name: string, oldValue: string, newValue: string) {
    if (name === 'title' && this.shadowRoot) {
      const titleEl = this.shadowRoot.getElementById('sheet-title');
      if (titleEl) titleEl.textContent = newValue;
    }
  }

  close() {
    this.removeAttribute('open');
    this.dispatchEvent(new CustomEvent('sheet-close', { bubbles: true }));
  }

  open() {
    this.setAttribute('open', '');
  }
}

if (!customElements.get('microtools-bottom-sheet')) {
  customElements.define('microtools-bottom-sheet', BottomSheetElement);
}
