import { MicrotoolDefinition, MicrotoolExecutionResult } from '@microtools/plugin-sdk';
import { computeDiff, DiffFilterOptions } from './diff-engine';

export interface DiffStudioInput {
  originalText: string;
  modifiedText: string;
  ignoreWhitespace?: boolean;
  ignoreCase?: boolean;
  trimLines?: boolean;
  ignoreEmptyLines?: boolean;
  inlineView?: boolean;
}

export interface DiffStudioStats {
  added: number;
  removed: number;
  unchanged: number;
  similarity: number;
}

export interface DiffStudioData {
  original: string;
  modified: string;
  stats: DiffStudioStats;
}

const DEFAULT_ORIGINAL_SAMPLE = `function calculateTotal(items) {
  let sum = 0;
  for (let i = 0; i < items.length; i++) {
    sum += items[i].price;
  }
  return sum;
}`;

const DEFAULT_MODIFIED_SAMPLE = `function calculateTotal(items, taxRate = 0.05) {
  const subtotal = items.reduce((acc, item) => acc + item.price, 0);
  const tax = subtotal * taxRate;
  return subtotal + tax;
}`;

export const diffStudio: MicrotoolDefinition<
  DiffStudioInput,
  MicrotoolExecutionResult<DiffStudioData>
> = {
  id: 'diff-studio',
  name: 'Code & Text Diff Studio',
  category: 'text',
  description:
    'Compare two documents with customizable preprocessing filters (whitespace, casing, empty lines) and visual diff view.',
  icon: 'git-compare',
  tags: ['diff', 'compare', 'code', 'text', 'merge', 'changes', 'patch'],
  workspaceType: 'diff-editor',
  inputs: [
    {
      id: 'originalText',
      label: 'Original (Before)',
      type: 'code',
      role: 'primary',
      defaultValue: DEFAULT_ORIGINAL_SAMPLE,
      language: 'typescript',
      placeholder: 'Original text/code...',
    },
    {
      id: 'modifiedText',
      label: 'Modified (After)',
      type: 'code',
      role: 'secondary',
      defaultValue: DEFAULT_MODIFIED_SAMPLE,
      language: 'typescript',
      placeholder: 'Modified text/code...',
    },
    {
      id: 'ignoreWhitespace',
      label: 'Ignore Whitespace',
      type: 'boolean',
      role: 'option',
      defaultValue: false,
    },
    {
      id: 'ignoreCase',
      label: 'Ignore Casing',
      type: 'boolean',
      role: 'option',
      defaultValue: false,
    },
    {
      id: 'trimLines',
      label: 'Trim Lines',
      type: 'boolean',
      role: 'option',
      defaultValue: false,
    },
    {
      id: 'ignoreEmptyLines',
      label: 'Ignore Blank Lines',
      type: 'boolean',
      role: 'option',
      defaultValue: false,
    },
  ],
  outputs: [
    {
      id: 'summary',
      label: 'Comparison Summary',
      type: 'text',
    },
  ],
  execute: (inputs: DiffStudioInput): MicrotoolExecutionResult<DiffStudioData> => {
    const languages = { input: 'typescript', output: 'typescript' };

    try {
      const filters: DiffFilterOptions = {
        ignoreWhitespace: inputs.ignoreWhitespace ?? false,
        ignoreCase: inputs.ignoreCase ?? false,
        trimLines: inputs.trimLines ?? false,
        ignoreEmptyLines: inputs.ignoreEmptyLines ?? false,
      };

      const result = computeDiff(inputs.originalText ?? '', inputs.modifiedText ?? '', filters);

      const stats: DiffStudioStats = {
        added: result.addedCount,
        removed: result.removedCount,
        unchanged: result.unchangedCount,
        similarity: result.similarityPercent,
      };

      const summary = `Diff Analysis: +${stats.added} added, -${stats.removed} removed, ${stats.similarity}% similarity`;

      return {
        output: summary,
        isValid: true,
        data: {
          original: result.filteredOriginal,
          modified: result.filteredModified,
          stats,
        },
        languages,
      };
    } catch (e) {
      return {
        output: '',
        isValid: false,
        error: e instanceof Error ? e.message : String(e),
        data: {
          original: inputs.originalText ?? '',
          modified: inputs.modifiedText ?? '',
          stats: { added: 0, removed: 0, unchanged: 0, similarity: 0 },
        },
        languages,
      };
    }
  },
};
