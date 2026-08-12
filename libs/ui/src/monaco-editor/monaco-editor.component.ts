export class MonacoEditorElement extends HTMLElement {
  private editorInstance: any = null;
  private textareaFallback: HTMLTextAreaElement | null = null;
  private container: HTMLDivElement;

  static get observedAttributes() {
    return ['language', 'readonly', 'value', 'theme'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
      :host {
        display: block;
        width: 100%;
        height: 100%;
        min-height: 200px;
        position: relative;
      }
      .editor-container {
        width: 100%;
        height: 100%;
        min-height: 200px;
        box-sizing: border-box;
      }
      textarea.fallback-textarea {
        width: 100%;
        height: 100%;
        min-height: 200px;
        box-sizing: border-box;
        background: #1e1e1e;
        color: #d4d4d4;
        font-family: var(--font-family-editor, 'Fira Code', monospace);
        font-size: var(--font-size-editor, 14px);
        line-height: 1.5;
        padding: 12px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 6px;
        resize: none;
        outline: none;
      }
    `;

    this.container = document.createElement('div');
    this.container.className = 'editor-container';

    this.shadowRoot!.appendChild(style);
    this.shadowRoot!.appendChild(this.container);
  }

  connectedCallback() {
    this.initEditor();
  }

  disconnectedCallback() {
    if (this.editorInstance) {
      this.editorInstance.dispose();
      this.editorInstance = null;
    }
  }

  attributeChangedCallback(name: string, oldValue: string, newValue: string) {
    if (oldValue === newValue) return;

    if (this.editorInstance) {
      if (name === 'language') {
        const monaco = (window as any).monaco;
        if (monaco) {
          monaco.editor.setModelLanguage(this.editorInstance.getModel(), newValue);
        }
      } else if (name === 'value') {
        if (this.editorInstance.getValue() !== newValue) {
          this.editorInstance.setValue(newValue || '');
        }
      } else if (name === 'readonly') {
        this.editorInstance.updateOptions({ readOnly: newValue !== null && newValue !== 'false' });
      }
    } else if (this.textareaFallback && name === 'value') {
      if (this.textareaFallback.value !== newValue) {
        this.textareaFallback.value = newValue || '';
      }
    }
  }

  get value(): string {
    if (this.editorInstance) {
      return this.editorInstance.getValue();
    }
    return this.textareaFallback ? this.textareaFallback.value : (this.getAttribute('value') || '');
  }

  set value(val: string) {
    this.setAttribute('value', val);
    if (this.editorInstance) {
      if (this.editorInstance.getValue() !== val) {
        this.editorInstance.setValue(val || '');
      }
    } else if (this.textareaFallback) {
      this.textareaFallback.value = val || '';
    }
  }

  private initEditor() {
    const monaco = (window as any).monaco;
    const initialValue = this.getAttribute('value') || '';
    const language = this.getAttribute('language') || 'json';
    const isReadOnly = this.hasAttribute('readonly') && this.getAttribute('readonly') !== 'false';

    if (monaco && monaco.editor) {
      this.container.innerHTML = '';
      this.editorInstance = monaco.editor.create(this.container, {
        value: initialValue,
        language: language,
        theme: this.getAttribute('theme') || 'vs-dark',
        automaticLayout: true,
        readOnly: isReadOnly,
        fontSize: 14,
        minimap: { enabled: false },
        wordWrap: 'on',
        scrollBeyondLastLine: false
      });

      this.editorInstance.onDidChangeModelContent(() => {
        const val = this.editorInstance.getValue();
        this.dispatchEvent(new CustomEvent('editor-change', { detail: { value: val }, bubbles: true }));
      });
    } else {
      // Fallback native code textarea if Monaco isn't loaded yet
      this.container.innerHTML = '';
      this.textareaFallback = document.createElement('textarea');
      this.textareaFallback.className = 'fallback-textarea';
      this.textareaFallback.value = initialValue;
      this.textareaFallback.readOnly = isReadOnly;
      this.textareaFallback.setAttribute('placeholder', `Enter ${language.toUpperCase()} content...`);

      this.textareaFallback.addEventListener('input', () => {
        const val = this.textareaFallback!.value;
        this.dispatchEvent(new CustomEvent('editor-change', { detail: { value: val }, bubbles: true }));
      });

      this.container.appendChild(this.textareaFallback);
    }
  }
}

if (!customElements.get('microtools-monaco-editor')) {
  customElements.define('microtools-monaco-editor', MonacoEditorElement);
}
