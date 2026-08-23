import { ensureMonacoPolyfills } from './monaco-polyfill';

let monacoPromise: Promise<typeof import('monaco-editor')> | null = null;

export async function loadMonaco(): Promise<typeof import('monaco-editor')> {
  ensureMonacoPolyfills();
  if (!monacoPromise) {
    monacoPromise = (async () => {
      if (typeof window !== 'undefined' && !(window as any).MonacoEnvironment) {
        (window as any).MonacoEnvironment = {
          getWorker: function () {
            const blob = new Blob(['self.onmessage = function () {};'], {
              type: 'application/javascript',
            });
            return new Worker(URL.createObjectURL(blob));
          },
        };
      }
      return await import('monaco-editor');
    })();
  }
  return monacoPromise;
}

/** Testing helper to inject a mock Monaco instance or reset */
export function setMonacoLoaderPromise(
  promise: Promise<typeof import('monaco-editor')> | null
): void {
  monacoPromise = promise;
}
