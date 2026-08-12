export class CopyButtonElement extends HTMLElement {
  private button: HTMLButtonElement;

  static get observedAttributes() {
    return ['text', 'label'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
      :host {
        display: inline-block;
      }
      button {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: var(--bg-surface, #313244);
        color: var(--text-primary, #cdd6f4);
        border: 1px solid rgba(255, 255, 255, 0.1);
        padding: 6px 12px;
        border-radius: 6px;
        font-size: 0.85rem;
        font-weight: 500;
        cursor: pointer;
        min-height: 36px;
        min-width: 44px;
        transition: all 0.15s ease;
      }
      button:hover {
        background: var(--accent-color, #89b4fa);
        color: #11111b;
      }
      button.copied {
        background: #a6e3a1;
        color: #11111b;
      }
    `;

    this.button = document.createElement('button');
    this.button.type = 'button';
    this.button.innerHTML = `<span>Copy</span>`;
    this.button.addEventListener('click', () => this.copyToClipboard());

    this.shadowRoot!.appendChild(style);
    this.shadowRoot!.appendChild(this.button);
  }

  attributeChangedCallback(name: string, oldValue: string, newValue: string) {
    if (name === 'label' && this.button) {
      this.button.innerHTML = `<span>${newValue || 'Copy'}</span>`;
    }
  }

  private async copyToClipboard() {
    const textToCopy = this.getAttribute('text') || '';
    if (!textToCopy) return;

    try {
      await navigator.clipboard.writeText(textToCopy);
      const label = this.getAttribute('label') || 'Copy';
      this.button.classList.add('copied');
      this.button.innerHTML = `<span>Copied!</span>`;

      setTimeout(() => {
        this.button.classList.remove('copied');
        this.button.innerHTML = `<span>${label}</span>`;
      }, 1500);

      this.dispatchEvent(new CustomEvent('copy-success', { detail: { text: textToCopy }, bubbles: true }));
    } catch (err) {
      console.error('Failed to copy text', err);
    }
  }
}

if (!customElements.get('microtools-copy-button')) {
  customElements.define('microtools-copy-button', CopyButtonElement);
}
