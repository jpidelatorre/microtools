export interface MonacoAdaptiveConfigParams {
  isMobile: boolean;
  language?: string;
  readOnly?: boolean;
  theme?: string;
}

export interface MonacoEditorOptions {
  language: string;
  theme: string;
  readOnly: boolean;
  automaticLayout: boolean;
  fontSize: number;
  lineNumbers: 'on' | 'off';
  minimap: { enabled: boolean };
  folding: boolean;
  glyphMargin: boolean;
  scrollBeyondLastLine: boolean;
  wordWrap: 'on' | 'off';
  scrollbar: {
    verticalScrollbarSize: number;
    horizontalScrollbarSize: number;
  };
  quickSuggestions: boolean;
  contextmenu: boolean;
}

export function getAdaptiveMonacoOptions(
  params: MonacoAdaptiveConfigParams
): MonacoEditorOptions {
  const isMobile = params.isMobile;
  return {
    language: params.language ?? 'plaintext',
    theme: params.theme ?? 'vs-dark',
    readOnly: params.readOnly ?? false,
    automaticLayout: true,
    fontSize: isMobile ? 13 : 14,
    lineNumbers: 'on',
    minimap: { enabled: !isMobile },
    folding: !isMobile,
    glyphMargin: !isMobile,
    scrollBeyondLastLine: false,
    wordWrap: 'on',
    scrollbar: {
      verticalScrollbarSize: isMobile ? 6 : 10,
      horizontalScrollbarSize: isMobile ? 6 : 10,
    },
    quickSuggestions: !isMobile,
    contextmenu: !isMobile,
  };
}
