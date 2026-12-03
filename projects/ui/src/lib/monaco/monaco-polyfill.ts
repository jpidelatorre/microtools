export function ensureMonacoPolyfills(): void {
  if (
    typeof document !== 'undefined' &&
    typeof (document as any).queryCommandSupported !== 'function'
  ) {
    (document as any).queryCommandSupported = () => false;
  }

  if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }) as any;
  }
}

ensureMonacoPolyfills();
