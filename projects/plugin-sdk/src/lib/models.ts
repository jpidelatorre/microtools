export type ToolCategory = 'text' | 'web' | 'media';
export type WorkspaceType = 'dual-editor' | 'diff-editor' | 'custom';

export interface DiagnosticProblem {
  id: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  line?: number;
  column?: number;
  source?: string;
}

export type MicrotoolInputRole = 'primary' | 'secondary' | 'option' | 'status-bar';

export interface LanguagePickerOption {
  id: string;
  label: string;
}

export type MicrotoolLanguageConfig =
  | { mode: 'single' }
  | { mode: 'dual'; inputParamId: string; outputParamId: string }
  | { mode: 'none' };

export interface MicrotoolInputParam<T = unknown> {
  id: string;
  label: string;
  type: 'text' | 'code' | 'file' | 'select' | 'boolean' | 'number';
  defaultValue?: T;
  options?: { label: string; value: unknown }[];
  placeholder?: string;
  language?: string;
  role?: MicrotoolInputRole;
  ariaLabel?: string;
  visibleWhen?: (values: Record<string, unknown>) => boolean;
}

export interface MicrotoolOutputParam {
  id: string;
  label: string;
  type: 'text' | 'code' | 'image' | 'diff' | 'json' | 'binary' | 'html' | 'number' | 'boolean';
  language?: string;
}

export interface MicrotoolExecutionResult<TData = unknown> {
  output: string;
  isValid: boolean;
  error?: string;
  diagnostics?: DiagnosticProblem[];
  data?: TData;
  languages?: { input?: string; output?: string };
  statusLabel?: string;
  metadata?: Record<string, unknown>;
}

export interface MicrotoolContext {
  signal?: AbortSignal;
  updateProgress?: (percent: number, message?: string) => void;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface MicrotoolDefinition<TInput = any, TOutput = MicrotoolExecutionResult> {
  id: string;
  name: string;
  category: ToolCategory;
  description: string;
  icon: string;
  tags: string[];
  workspaceType?: WorkspaceType;
  languageConfig?: MicrotoolLanguageConfig;
  debounceMs?: number;
  defaultSettings?: Record<string, unknown>;
  inputs: MicrotoolInputParam[];
  outputs: MicrotoolOutputParam[];
  execute(inputs: TInput, context?: MicrotoolContext): Promise<TOutput> | TOutput;
  destroy?(): void;
}

/**
 * Resolves the UI role of a microtool input parameter.
 * Uses explicit `param.role` when provided; otherwise infers `'primary'` for the
 * first `'code' | 'text'` input, `'secondary'` for the second in `'diff-editor'`,
 * and `'option'` for all other inputs.
 */
export function resolveInputRole(
  param: MicrotoolInputParam,
  inputs: readonly MicrotoolInputParam[],
  workspaceType?: WorkspaceType,
): MicrotoolInputRole {
  if (param.role) {
    return param.role;
  }

  if (param.type !== 'code' && param.type !== 'text') {
    return 'option';
  }

  const position = inputs
    .filter((p) => p.type === 'code' || p.type === 'text')
    .findIndex((p) => p === param || p.id === param.id);

  if (position === 0) {
    return 'primary';
  }
  if (position === 1 && workspaceType === 'diff-editor') {
    return 'secondary';
  }
  return 'option';
}

/**
 * Extracts a default input values map from a microtool's declared input schema.
 */
export function getDefaultToolValues(tool: MicrotoolDefinition): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const param of tool.inputs) {
    if (param.defaultValue !== undefined) {
      values[param.id] = param.defaultValue;
    } else if (param.type === 'boolean') {
      values[param.id] = false;
    } else if (param.type === 'number') {
      values[param.id] = 0;
    } else if (param.type === 'select' && param.options && param.options.length > 0) {
      values[param.id] = param.options[0].value;
    } else {
      values[param.id] = '';
    }
  }
  return values;
}
