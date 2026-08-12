export type OperationStatus = 'queued' | 'running' | 'paused' | 'completed' | 'cancelled' | 'failed';

export interface OperationProgress {
  id: string;
  toolId: string;
  toolTitle: string;
  toolRoute: string;
  taskName: string;
  status: OperationStatus;
  progressPercent: number;
  startTime: number;
  elapsedTimeMs: number;
  estimatedRemainingMs: number;
  resultData?: any;
  error?: string;
}

export class OperationTrackerService {
  private static operations = new Map<string, OperationProgress>();
  private static listeners = new Set<(ops: OperationProgress[]) => void>();

  static startOperation(toolId: string, toolTitle: string, toolRoute: string, taskName: string): OperationProgress {
    const id = `op_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const op: OperationProgress = {
      id,
      toolId,
      toolTitle,
      toolRoute,
      taskName,
      status: 'running',
      progressPercent: 0,
      startTime: Date.now(),
      elapsedTimeMs: 0,
      estimatedRemainingMs: 0
    };

    this.operations.set(id, op);
    this.notify();
    return op;
  }

  static updateProgress(id: string, progressPercent: number, remainingMs?: number): void {
    const op = this.operations.get(id);
    if (!op || op.status !== 'running') return;

    op.progressPercent = Math.min(100, Math.max(0, progressPercent));
    op.elapsedTimeMs = Date.now() - op.startTime;
    op.estimatedRemainingMs = remainingMs ?? (op.progressPercent > 0 ? (op.elapsedTimeMs / (op.progressPercent / 100)) - op.elapsedTimeMs : 0);

    if (op.progressPercent >= 100) {
      op.status = 'completed';
    }

    this.notify();
  }

  static completeOperation(id: string, resultData?: any): void {
    const op = this.operations.get(id);
    if (!op) return;

    op.status = 'completed';
    op.progressPercent = 100;
    op.elapsedTimeMs = Date.now() - op.startTime;
    op.estimatedRemainingMs = 0;
    op.resultData = resultData;
    this.notify();
  }

  static failOperation(id: string, error: string): void {
    const op = this.operations.get(id);
    if (!op) return;

    op.status = 'failed';
    op.error = error;
    this.notify();
  }

  static getActiveOperations(): OperationProgress[] {
    return Array.from(this.operations.values());
  }

  static subscribe(fn: (ops: OperationProgress[]) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private static notify(): void {
    const ops = this.getActiveOperations();
    for (const fn of this.listeners) {
      fn(ops);
    }
  }
}
