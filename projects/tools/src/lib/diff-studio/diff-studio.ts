import { MicrotoolDefinition, MicrotoolExecutionResult } from '@microtools/plugin-sdk';
import { Change } from 'diff';
import { computeDiff } from './diff-engine';
import { defaultDiffPreprocessingRegistry } from './diff-preprocessing-registry';

export interface DiffStudioInput {
  originalText: string;
  modifiedText: string;
  language?: string;
  inlineView?: boolean;
  ignoreTrimWhitespace?: boolean;
  collapseWhitespace?: boolean;
  ignoreWhitespace?: boolean;
  ignoreCase?: boolean;
  ignoreEmptyLines?: boolean;
  [key: string]: unknown;
}

export interface DiffStudioStats {
  added: number;
  removed: number;
  unchanged: number;
  hunks: number;
  similarity: number;
}

export interface DiffStudioData {
  original: string;
  modified: string;
  activeFilters: string[];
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

function countHunks(changes: readonly Change[]): number {
  let hunks = 0;
  let inChange = false;
  for (const change of changes) {
    if (change.added || change.removed) {
      if (!inChange) {
        hunks++;
        inChange = true;
      }
    } else {
      inChange = false;
    }
  }
  return hunks;
}

export const diffStudio: MicrotoolDefinition<
  DiffStudioInput,
  MicrotoolExecutionResult<DiffStudioData>
> = {
  id: 'diff-studio',
  name: 'Code & Text Diff Studio',
  category: 'text',
  description:
    'Compare two documents in a bidirectional editable diff workspace with language highlighting, hunk navigation, non-destructive preprocessing filters, and unified .patch export.',
  icon: 'git-compare',
  tags: ['diff', 'compare', 'code', 'text', 'merge', 'changes', 'patch'],
  workspaceType: 'custom',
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
      id: 'language',
      label: 'Language',
      type: 'select',
      role: 'option',
      defaultValue: 'typescript',
    },
    {
      id: 'inlineView',
      label: 'Inline View',
      type: 'boolean',
      role: 'option',
      defaultValue: false,
    },
    {
      id: 'ignoreTrimWhitespace',
      label: 'Ignore Trim Whitespace',
      type: 'boolean',
      role: 'option',
      defaultValue: false,
    },
    ...defaultDiffPreprocessingRegistry.getAll().map((ext) => ({
      id: ext.id,
      label: ext.label,
      type: 'boolean' as const,
      role: 'option' as const,
      defaultValue: false,
    })),
  ],
  outputs: [
    {
      id: 'summary',
      label: 'Comparison Summary',
      type: 'text',
    },
  ],
  execute: (inputs: DiffStudioInput): MicrotoolExecutionResult<DiffStudioData> => {
    const language = typeof inputs.language === 'string' && inputs.language ? inputs.language : 'typescript';
    const languages = { input: language, output: language };

    try {
      const rawOriginal = inputs.originalText ?? '';
      const rawModified = inputs.modifiedText ?? '';

      const activeFilters = defaultDiffPreprocessingRegistry
        .getAll()
        .filter((ext) => {
          if (ext.id === 'collapseWhitespace') {
            return Boolean(inputs.collapseWhitespace ?? inputs.ignoreWhitespace);
          }
          return Boolean(inputs[ext.id]);
        })
        .map((ext) => ext.id);

      const filteredOriginal = defaultDiffPreprocessingRegistry.apply(rawOriginal, activeFilters);
      const filteredModified = defaultDiffPreprocessingRegistry.apply(rawModified, activeFilters);

      const result = computeDiff(filteredOriginal, filteredModified);

      const stats: DiffStudioStats = {
        added: result.addedCount,
        removed: result.removedCount,
        unchanged: result.unchangedCount,
        hunks: countHunks(result.changes),
        similarity: result.similarityPercent,
      };

      const summary = `Diff Analysis: +${stats.added} added, -${stats.removed} removed, ${stats.similarity}% similarity`;

      return {
        output: summary,
        isValid: true,
        data: {
          original: filteredOriginal,
          modified: filteredModified,
          activeFilters,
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
          activeFilters: [],
          stats: { added: 0, removed: 0, unchanged: 0, hunks: 0, similarity: 0 },
        },
        languages,
      };
    }
  },
};
