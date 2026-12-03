import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { StatusBarLanguageState, fuzzyMatch } from '@microtools/core';
import { LanguagePickerOption } from '@microtools/plugin-sdk';
import { MonacoLoaderService } from '../monaco/monaco-loader';
import { BUILTIN_MONACO_LANGUAGES, getLanguageDisplayLabel } from './language-labels';

export interface LanguageSelectorItem {
  id: string;
  label: string;
  rawId?: string;
  isPinnedAuto?: boolean;
  isActive: boolean;
  score: number;
}

@Component({
  selector: 'microtools-language-selector-dialog',
  templateUrl: './language-selector-dialog.html',
  styleUrl: './language-selector-dialog.css',
})
export class LanguageSelectorDialog {
  private readonly monacoLoader = inject(MonacoLoaderService, { optional: true });

  readonly isOpen = input<boolean>(false);
  readonly target = input<'input' | 'output'>('input');
  readonly languageState = input<StatusBarLanguageState>({ mode: 'none' });

  readonly selectLanguage = output<string>();
  readonly close = output<void>();

  private readonly inputRef = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private previousFocus: HTMLElement | null = null;

  readonly query = linkedSignal<boolean, string>({
    source: this.isOpen,
    computation: () => '',
  });
  readonly selectedIndex = linkedSignal<{ open: boolean; query: string }, number>({
    source: () => ({ open: this.isOpen(), query: this.query() }),
    computation: () => 0,
  });

  readonly isDualOutput = computed<boolean>(
    () => this.languageState().mode === 'dual' && this.target() === 'output',
  );

  readonly placeholder = computed<string>(() =>
    this.isDualOutput() ? 'Select output format...' : 'Select language mode...',
  );

  readonly allOptions = computed<LanguageSelectorItem[]>(() => {
    const state = this.languageState();
    if (state.mode === 'none') return [];

    if (state.mode === 'dual') {
      if (this.target() === 'output') {
        const resolvedLabel = getLanguageDisplayLabel(state.inputResolved);
        return state.outputOptions.map((opt) => ({
          id: opt.id,
          label: opt.id === 'same' ? `Same as Input (${resolvedLabel})` : opt.label,
          rawId: opt.id,
          isActive: state.outputSelected === opt.id,
          score: 0,
        }));
      }

      return state.inputOptions.map((opt) => {
        const isAuto = opt.id === 'auto';
        const resolvedLabel = getLanguageDisplayLabel(state.inputResolved);
        return {
          id: opt.id,
          label: isAuto ? `⚡ Auto-Detect (${resolvedLabel})` : opt.label,
          rawId: isAuto ? undefined : opt.id,
          isPinnedAuto: isAuto,
          isActive: state.inputSelected === opt.id,
          score: 0,
        };
      });
    }

    // Single mode: pin Auto-Detect first, then all Monaco languages + custom contributions
    const resolvedLabel = getLanguageDisplayLabel(state.resolved);
    const items: LanguageSelectorItem[] = [
      {
        id: 'auto',
        label: `⚡ Auto-Detect (${resolvedLabel})`,
        isPinnedAuto: true,
        isActive: state.selected === 'auto',
        score: 0,
      },
    ];

    const seen = new Set<string>();
    const catalog: LanguagePickerOption[] = [];

    for (const lang of BUILTIN_MONACO_LANGUAGES) {
      if (!seen.has(lang.id)) {
        seen.add(lang.id);
        catalog.push(lang);
      }
    }

    for (const contrib of this.monacoLoader?.getLanguageContributions() ?? []) {
      if (!seen.has(contrib.id)) {
        seen.add(contrib.id);
        catalog.push({
          id: contrib.id,
          label: contrib.aliases?.[0] ?? getLanguageDisplayLabel(contrib.id),
        });
      }
    }

    for (const opt of catalog) {
      items.push({
        id: opt.id,
        label: opt.label,
        rawId: opt.id,
        isActive: state.selected === opt.id,
        score: 0,
      });
    }

    return items;
  });

  readonly filteredItems = computed<LanguageSelectorItem[]>(() => {
    const q = this.query().trim();
    const options = this.allOptions();
    if (!q) return options;

    const pinned = options.filter((o) => o.isPinnedAuto);
    const matches: LanguageSelectorItem[] = [];

    for (const opt of options) {
      if (opt.isPinnedAuto) {
        const autoMatch = fuzzyMatch(q, 'Auto-Detect');
        if (autoMatch) {
          matches.push({ ...opt, score: 10_000 + autoMatch.score });
        }
        continue;
      }

      const labelMatch = fuzzyMatch(q, opt.label);
      const idMatch = opt.rawId ? fuzzyMatch(q, opt.rawId) : null;
      if (labelMatch !== null || idMatch !== null) {
        const score = Math.max(labelMatch?.score ?? 0, idMatch?.score ?? 0);
        matches.push({ ...opt, score });
      }
    }

    if (matches.length === 0 && pinned.length > 0 && fuzzyMatch(q, 'auto')) {
      return pinned;
    }

    return matches.sort((a, b) => {
      if (a.isPinnedAuto && !b.isPinnedAuto) return -1;
      if (!a.isPinnedAuto && b.isPinnedAuto) return 1;
      return b.score - a.score;
    });
  });

  constructor() {
    afterRenderEffect(() => {
      const open = this.isOpen();
      const inputEl = this.inputRef()?.nativeElement;

      if (open && inputEl) {
        untracked(() => {
          if (
            typeof document !== 'undefined' &&
            document.activeElement instanceof HTMLElement &&
            document.activeElement !== inputEl
          ) {
            this.previousFocus = document.activeElement;
          }
          inputEl.focus();
        });
      } else if (!open && this.previousFocus) {
        const el = this.previousFocus;
        this.previousFocus = null;
        untracked(() => {
          if (el.isConnected) {
            el.focus();
          }
        });
      }
    });
  }

  onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query.set(value);
    this.selectedIndex.set(0);
  }

  onKeydown(event: KeyboardEvent): void {
    const items = this.filteredItems();

    if (event.key === 'ArrowDown') {
      if (items.length > 0) {
        this.selectedIndex.update((i) => (i + 1) % items.length);
      }
      event.preventDefault();
    } else if (event.key === 'ArrowUp') {
      if (items.length > 0) {
        this.selectedIndex.update((i) => (i - 1 + items.length) % items.length);
      }
      event.preventDefault();
    } else if (event.key === 'Enter') {
      if (items.length > 0) {
        const selected = items[this.selectedIndex()];
        if (selected) {
          this.choose(selected);
        }
      }
      event.preventDefault();
    } else if (event.key === 'Escape') {
      this.close.emit();
      event.preventDefault();
    }
  }

  choose(item: LanguageSelectorItem): void {
    this.selectLanguage.emit(item.id);
    this.close.emit();
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('lang-backdrop')) {
      this.close.emit();
    }
  }
}
