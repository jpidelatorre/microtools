export type ToolCategory = 'text' | 'web' | 'media';

export interface MicrotoolInputParam<T = any> {
  id: string;
  label: string;
  type: 'text' | 'code' | 'file' | 'select' | 'boolean' | 'number';
  defaultValue?: T;
  options?: { label: string; value: any }[];
  placeholder?: string;
  language?: string;
}

export interface MicrotoolOutputParam<T = any> {
  id: string;
  label: string;
  type: 'text' | 'code' | 'image' | 'diff' | 'json' | 'binary' | 'html';
  language?: string;
}

export interface MicrotoolContext {
  signal?: AbortSignal;
  updateProgress?: (percent: number, message?: string) => void;
}

export interface MicrotoolDefinition<TInput = Record<string, any>, TOutput = Record<string, any>> {
  id: string;
  name: string;
  category: ToolCategory;
  description: string;
  icon: string;
  tags: string[];                        // Search keywords for multi-attribute indexing
  defaultSettings?: Record<string, any>; // Default per-tool settings
  inputs: MicrotoolInputParam[];
  outputs: MicrotoolOutputParam[];

  /**
   * Main execution handler called when inputs change.
   */
  execute(inputs: TInput, context?: MicrotoolContext): Promise<TOutput> | TOutput;

  /**
   * Optional cleanup lifecycle hook.
   */
  destroy?(): void;
}
