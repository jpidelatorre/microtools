export type MonacoThemeName = 'vs' | 'vs-dark' | 'hc-black';

/**
 * Maps the application's effective theme token to a Monaco Editor theme name.
 */
export function toMonacoTheme(effectiveTheme: string): MonacoThemeName {
  if (effectiveTheme === 'vs-light') {
    return 'vs';
  }
  if (effectiveTheme === 'hc-black') {
    return 'hc-black';
  }
  return 'vs-dark';
}
