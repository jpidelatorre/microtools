export type { DiagnosticProblem } from '@microtools/plugin-sdk';

export type AuxiliaryTab = 'problems' | 'metrics' | 'output';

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
  status: 'success' | 'error' | 'info' | 'warning';
  details?: string;
}
