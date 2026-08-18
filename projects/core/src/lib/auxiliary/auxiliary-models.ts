export type AuxiliaryTab = 'problems' | 'metrics' | 'output';

export interface DiagnosticProblem {
  id: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  line?: number;
  column?: number;
  source?: string;
}

export interface ExecutionMetric {
  durationMs: number;
  inputChars: number;
  inputLines: number;
  inputBytes: number;
  outputChars: number;
  outputLines: number;
  outputBytes: number;
  changePercent: number;
  timestamp: number;
}

export interface OutputLogEntry {
  id: string;
  timestamp: number;
  operation: string;
  toolId: string;
  status: 'success' | 'error' | 'info';
  details?: string;
}
