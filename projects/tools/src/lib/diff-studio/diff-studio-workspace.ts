import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  LayoutService,
  TabStateRegistryService,
  ToolExecutionService,
  WorkspaceSessionService,
} from '@microtools/core';
import {
  MonacoDiff,
  MonacoDiffViewState,
  MonacoLoaderService,
  DiffMetrics,
  ToolUiContribution,
} from '@microtools/ui';
import {
  copyPatchToClipboard,
  downloadPatchFile,
  generateUnifiedPatch,
} from './diff-engine';
import { defaultDiffPreprocessingRegistry } from './diff-preprocessing-registry';
import { DiffStudioData, DiffStudioStats, diffStudio } from './diff-studio';

export interface DiffLanguageOption {
  id: string;
  label: string;
}

const CURATED_LANGUAGES: readonly DiffLanguageOption[] = [
  { id: 'plaintext', label: 'Plain Text' },
  { id: 'typescript', label: 'TypeScript' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'json', label: 'JSON' },
  { id: 'yaml', label: 'YAML' },
  { id: 'toml', label: 'TOML' },
  { id: 'xml', label: 'XML' },
  { id: 'html', label: 'HTML' },
  { id: 'css', label: 'CSS' },
  { id: 'markdown', label: 'Markdown' },
  { id: 'sql', label: 'SQL' },
  { id: 'python', label: 'Python' },
  { id: 'shell', label: 'Shell' },
];

/**
 * Full-height bidirectional editable Diff Studio workspace (`workspaceType: 'custom'`).
 */
@Component({
  selector: 'microtools-diff-studio-workspace',
  imports: [MonacoDiff],
  templateUrl: './diff-studio-workspace.html',
  styleUrl: './diff-studio-workspace.css',
  host: {
    '(window:keydown)': 'onWindowKeyDown($event)',
  },
})
export class DiffStudioWorkspace {
  private readonly execution = inject(ToolExecutionService);
  private readonly layoutService = inject(LayoutService);
  private readonly monacoLoader = inject(MonacoLoaderService);
  private readonly session = inject(WorkspaceSessionService);
  private readonly tabStateRegistry = inject(TabStateRegistryService);
  private readonly destroyRef = inject(DestroyRef);

  readonly monacoDiff = viewChild(MonacoDiff);

  readonly isMobile = this.layoutService.isMobile;
  readonly filterExtensions = defaultDiffPreprocessingRegistry.getAll();

  readonly languageOptions = computed<DiffLanguageOption[]>(() => {
    const seen = new Set(CURATED_LANGUAGES.map((l) => l.id));
    const merged = [...CURATED_LANGUAGES];
    for (const contrib of this.monacoLoader.getLanguageContributions()) {
      if (!seen.has(contrib.id)) {
        seen.add(contrib.id);
        merged.push({
          id: contrib.id,
          label: contrib.aliases?.[0] ?? contrib.id,
        });
      }
    }
    return merged;
  });

  readonly values = this.execution.values;
  readonly resultData = computed<DiffStudioData | null>(
    () => (this.execution.result().data as DiffStudioData | undefined) ?? null
  );

  readonly language = computed<string>(() => {
    const lang = this.values()['language'];
    return typeof lang === 'string' && lang.length > 0 ? lang : 'typescript';
  });

  readonly inlineView = computed<boolean>(() => Boolean(this.values()['inlineView']));
  readonly renderSideBySide = computed<boolean>(() => !this.inlineView() && !this.isMobile());

  readonly ignoreTrimWhitespace = computed<boolean>(() =>
    Boolean(this.values()['ignoreTrimWhitespace'])
  );

  readonly activeFilterIds = computed<string[]>(() => this.resultData()?.activeFilters ?? []);
  readonly activeFilterLabels = computed<string[]>(() =>
    this.activeFilterIds()
      .map((id) => defaultDiffPreprocessingRegistry.get(id)?.label ?? id)
  );
  readonly isFilteredView = computed<boolean>(() => this.activeFilterIds().length > 0);

  readonly displayedOriginal = computed<string>(() => {
    if (this.isFilteredView()) {
      return this.resultData()?.original ?? '';
    }
    const raw = this.values()['originalText'];
    return typeof raw === 'string' ? raw : '';
  });

  readonly displayedModified = computed<string>(() => {
    if (this.isFilteredView()) {
      return this.resultData()?.modified ?? '';
    }
    const raw = this.values()['modifiedText'];
    return typeof raw === 'string' ? raw : '';
  });

  private readonly monacoMetrics = signal<DiffMetrics>({
    added: 0,
    removed: 0,
    changesCount: 0,
  });
  private readonly hasMonacoMetrics = signal<boolean>(false);

  private readonly useMonacoMetrics = computed<boolean>(
    () => this.hasMonacoMetrics() && !(this.monacoDiff()?.useNativeFallback() ?? false)
  );

  readonly engineStats = computed<DiffStudioStats | null>(
    () => this.resultData()?.stats ?? null
  );

  readonly addedCount = computed<number>(() =>
    this.useMonacoMetrics() ? this.monacoMetrics().added : (this.engineStats()?.added ?? 0)
  );

  readonly removedCount = computed<number>(() =>
    this.useMonacoMetrics() ? this.monacoMetrics().removed : (this.engineStats()?.removed ?? 0)
  );

  readonly similarityPercent = computed<number>(
    () => this.engineStats()?.similarity ?? 100
  );

  readonly totalHunks = computed<number>(() =>
    this.useMonacoMetrics()
      ? this.monacoMetrics().changesCount
      : (this.engineStats()?.hunks ?? 0)
  );

  private readonly _activeChangeIndex = signal<number>(1);
  readonly activeChangeIndex = computed<number>(() => {
    const total = this.totalHunks();
    if (total === 0) return 0;
    return Math.min(Math.max(1, this._activeChangeIndex()), total);
  });

  readonly filtersExpanded = signal<boolean>(false);
  readonly announcement = signal<string>('');
  readonly activeFilterCount = computed<number>(
    () => this.activeFilterIds().length + (this.ignoreTrimWhitespace() ? 1 : 0)
  );

  private restoredTabId: string | null = null;

  constructor() {
    const unregisterCapture = this.tabStateRegistry.registerActiveViewStateCapture(() => {
      const viewState = this.monacoDiff()?.saveViewState();
      return viewState ? { diffEditorViewState: viewState } : null;
    });

    effect(() => {
      const tabId = this.session.activeTabId();
      const diffComp = this.monacoDiff();
      if (!tabId || !diffComp || this.restoredTabId === tabId) {
        return;
      }
      const saved = this.tabStateRegistry.getTabState(tabId)?.diffEditorViewState as
        | MonacoDiffViewState
        | undefined;
      if (saved) {
        diffComp.restoreViewState(saved);
      }
      this.restoredTabId = tabId;
    });

    this.destroyRef.onDestroy(() => {
      unregisterCapture();
      const tabId = this.restoredTabId ?? this.session.activeTabId();
      const viewState = this.monacoDiff()?.saveViewState();
      if (tabId && viewState) {
        this.tabStateRegistry.saveTabSnapshot(tabId, { diffEditorViewState: viewState });
      }
    });
  }

  onWindowKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'F7') {
      return;
    }
    event.preventDefault();
    if (event.shiftKey) {
      this.prevChange();
    } else {
      this.nextChange();
    }
  }

  onOriginalChange(value: string): void {
    if (this.isFilteredView()) {
      return;
    }
    if (this.values()['originalText'] !== value) {
      this.execution.setValue('originalText', value);
    }
  }

  onModifiedChange(value: string): void {
    if (this.isFilteredView()) {
      return;
    }
    if (this.values()['modifiedText'] !== value) {
      this.execution.setValue('modifiedText', value);
    }
  }

  onDiffMetricsChange(metrics: DiffMetrics): void {
    this.hasMonacoMetrics.set(true);
    this.monacoMetrics.set(metrics);
    if (metrics.changesCount === 0) {
      this._activeChangeIndex.set(0);
    } else if (this._activeChangeIndex() < 1 || this._activeChangeIndex() > metrics.changesCount) {
      this._activeChangeIndex.set(1);
    }
  }

  onLanguageChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.execution.setValue('language', value);
  }

  toggleInlineView(): void {
    const next = !this.inlineView();
    this.execution.setValue('inlineView', next);
    this.announce(next ? 'Switched to inline diff view' : 'Switched to side-by-side diff view');
  }

  nextChange(): void {
    const total = this.totalHunks();
    if (total === 0) return;

    this.monacoDiff()?.nextChange();
    const current = this.activeChangeIndex();
    const next = current >= total ? 1 : current + 1;
    this._activeChangeIndex.set(next);
    this.announce(`Change ${next} of ${total}`);
  }

  prevChange(): void {
    const total = this.totalHunks();
    if (total === 0) return;

    this.monacoDiff()?.prevChange();
    const current = this.activeChangeIndex();
    const prev = current <= 1 ? total : current - 1;
    this._activeChangeIndex.set(prev);
    this.announce(`Change ${prev} of ${total}`);
  }

  swap(): void {
    this.execution.swapPrimarySecondaryInputs();
    this.announce('Swapped original and modified texts');
  }

  clear(): void {
    this.execution.clearPrimaryInputs();
    this.announce('Cleared original and modified texts');
  }

  onIgnoreTrimWhitespaceChange(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.execution.setValue('ignoreTrimWhitespace', checked);
    this.announce(
      checked ? 'Ignore trim whitespace enabled' : 'Ignore trim whitespace disabled'
    );
  }

  onFilterToggle(filterId: string, label: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.execution.setValue(filterId, checked);
    this.announce(`${label} ${checked ? 'enabled' : 'disabled'}`);
  }

  clearFilters(): void {
    const patch: Record<string, unknown> = {};
    for (const ext of this.filterExtensions) {
      patch[ext.id] = false;
    }
    patch['ignoreWhitespace'] = false;
    this.execution.patchValues(patch);
    this.announce('Filters cleared, editor is now editable');
    this.monacoDiff()?.focus();
  }

  toggleMobileFilters(): void {
    this.filtersExpanded.update((open) => !open);
  }

  async copyPatch(): Promise<void> {
    const patch = generateUnifiedPatch(this.displayedOriginal(), this.displayedModified(), {
      oldFileName: 'original',
      newFileName: 'modified',
    });
    const ok = await copyPatchToClipboard(patch);
    this.announce(
      ok ? 'Unified patch copied to clipboard' : 'Failed to copy unified patch to clipboard'
    );
  }

  downloadPatch(): void {
    const patch = generateUnifiedPatch(this.displayedOriginal(), this.displayedModified(), {
      oldFileName: 'original',
      newFileName: 'modified',
    });
    const ok = downloadPatchFile(patch, 'changes.patch');
    this.announce(ok ? 'Downloaded changes.patch' : 'Failed to download changes.patch');
  }

  private announce(message: string): void {
    if (this.announcement() === message) {
      this.announcement.set(`${message}\u200B`);
    } else {
      this.announcement.set(message);
    }
  }
}

/**
 * Custom UI contribution for Diff Studio: hosts the full bidirectional DiffStudioWorkspace.
 */
export const diffStudioUi: ToolUiContribution = {
  toolId: diffStudio.id,
  workspaceComponent: DiffStudioWorkspace,
};
