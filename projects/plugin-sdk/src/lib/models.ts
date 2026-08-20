export type ToolCategory = 'text' | 'web' | 'media';
export type WorkspaceType = 'dual-editor' | 'diff-editor' | 'custom';

export interface MicrotoolInputParam<T = unknown> {
  id: string;
  label: string;
  type: 'text' | 'code' | 'file' | 'select' | 'boolean' | 'number';
  defaultValue?: T;
  options?: { label: string; value: unknown }[];
  placeholder?: string;
  language?: string;
}

export interface MicrotoolOutputParam {
  id: string;
  label: string;
  type: 'text' | 'code' | 'image' | 'diff' | 'json' | 'binary' | 'html' | 'number' | 'boolean';
  language?: string;
}

export interface MicrotoolContext {
  signal?: AbortSignal;
  updateProgress?: (percent: number, message?: string) => void;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface MicrotoolDefinition<TInput = any, TOutput = any> {
  id: string;
  name: string;
  category: ToolCategory;
  description: string;
  icon: string;
  tags: string[];
  workspaceType?: WorkspaceType;
  defaultSettings?: Record<string, unknown>;
  inputs: MicrotoolInputParam[];
  outputs: MicrotoolOutputParam[];
  execute(inputs: TInput, context?: MicrotoolContext): Promise<TOutput> | TOutput;
  destroy?(): void;
}
