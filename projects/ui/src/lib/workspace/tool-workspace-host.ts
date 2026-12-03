import { NgComponentOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  LayoutService,
  TabStateRegistryService,
  ToolExecutionRun,
  ToolExecutionService,
  WorkspaceSessionService,
} from '@microtools/core';
import { MicrotoolInputParam, resolveInputRole } from '@microtools/plugin-sdk';
import { MonacoEditor } from '../monaco/monaco-editor';
import { Shell, ShellOutputStatus } from '../shell/shell';
import { ResolvedOutputComponent, ToolUiRegistryService } from './tool-ui-registry.service';

@Component({
  selector: 'microtools-tool-workspace',
  imports: [NgComponentOutlet, Shell, MonacoEditor],
  templateUrl: './tool-workspace-host.html',
  styleUrl: './tool-workspace-host.css',
})
export class ToolWorkspaceHost {
  protected readonly execution = inject(ToolExecutionService);
  private readonly uiRegistry = inject(ToolUiRegistryService);
  private readonly layoutService = inject(LayoutService);
  protected readonly session = inject(WorkspaceSessionService);
  private readonly tabStateRegistry = inject(TabStateRegistryService);
  private readonly destroyRef = inject(DestroyRef);

  readonly inputEditor = viewChild<MonacoEditor>('inputEditor');
  private restoredTabId: string | null = null;

  readonly tool = this.execution.activeTool;
  readonly values = this.execution.values;
  readonly result = this.execution.result;

  readonly outputStatus = signal<ShellOutputStatus>('idle');

  private trackedToolId: string | null = null;
  private baselineRun: ToolExecutionRun | null = null;

  constructor() {
    const unregisterCapture = this.tabStateRegistry.registerActiveViewStateCapture(() => {
      const editor = this.inputEditor();
      if (!editor) return null;
      const viewState = editor.saveViewState();
      return viewState ? { editorViewState: viewState } : null;
    });

    effect(() => {
      const tabId = this.session.activeTabId();
      const editor = this.inputEditor();
      if (!tabId || !editor) {
        this.restoredTabId = null;
        return;
      }
      if (this.restoredTabId === tabId) {
        return;
      }
      const saved = this.tabStateRegistry.getTabState(tabId)?.editorViewState as
        Parameters<MonacoEditor['restoreViewState']>[0] | undefined;
      if (saved) {
        editor.restoreViewState(saved);
      }
      this.restoredTabId = tabId;
    });

    this.destroyRef.onDestroy(() => {
      unregisterCapture();
      if (this.restoredTabId) {
        const viewState = this.inputEditor()?.saveViewState();
        if (viewState) {
          this.tabStateRegistry.saveTabSnapshot(this.restoredTabId, {
            editorViewState: viewState,
          });
        }
      }
    });
    effect(() => {
      const currentToolId = this.tool()?.id ?? null;
      const run = this.execution.lastCompletedRun();

      if (currentToolId !== this.trackedToolId) {
        this.trackedToolId = currentToolId;
        this.baselineRun = run;
        this.outputStatus.set(run && !run.result.isValid ? 'error' : 'idle');
        return;
      }

      if (!run || run === this.baselineRun) {
        this.outputStatus.set(run && !run.result.isValid ? 'error' : 'idle');
        return;
      }

      if (!run.result.isValid) {
        this.outputStatus.set('error');
      } else if (untracked(() => this.layoutService.activeTab()) !== 'output') {
        this.outputStatus.set('updated');
      } else {
        this.outputStatus.set('idle');
      }
    });

    effect(() => {
      if (
        this.layoutService.activeTab() === 'output' &&
        untracked(() => this.outputStatus()) === 'updated'
      ) {
        this.outputStatus.set('idle');
      }
    });
  }

  readonly contribution = computed(() => {
    const t = this.tool();
    return t ? this.uiRegistry.get(t.id) : undefined;
  });

  readonly primaryParam = computed<MicrotoolInputParam | undefined>(() => {
    const t = this.tool();
    if (!t) return undefined;
    return t.inputs.find((p) => resolveInputRole(p, t.inputs, t.workspaceType) === 'primary');
  });

  readonly visibleOptionParams = computed<MicrotoolInputParam[]>(() => {
    const t = this.tool();
    const vals = this.values();
    if (!t) return [];
    return t.inputs.filter(
      (p) =>
        resolveInputRole(p, t.inputs, t.workspaceType) === 'option' &&
        (p.visibleWhen ? p.visibleWhen(vals) : true),
    );
  });

  readonly resolvedOutput = computed<ResolvedOutputComponent | null>(() => {
    return this.contribution()?.resolveOutputComponent?.(this.values(), this.result()) ?? null;
  });

  readonly optionsSummary = computed<string>(() => {
    const params = this.visibleOptionParams();
    const vals = this.values();
    const parts: string[] = [];

    for (const param of params) {
      const val = vals[param.id];
      if (param.type === 'select') {
        const opt = param.options?.find((o) => o.value === val);
        const label = opt?.label ?? (val !== undefined && val !== null ? String(val) : '');
        if (label) parts.push(label);
      } else if (param.type === 'boolean') {
        if (val) parts.push(param.label);
      } else if (val !== undefined && val !== null && String(val) !== '') {
        parts.push(`${param.label}: ${String(val)}`);
      }
    }

    return parts.join(' · ');
  });

  stringValue(paramId: string): string {
    const val = this.values()[paramId];
    if (val === null || val === undefined) return '';
    return typeof val === 'string' ? val : String(val);
  }

  onValueChange(paramId: string, value: string): void {
    this.execution.setValue(paramId, value);
  }

  onSelectChange(param: MicrotoolInputParam, event: Event): void {
    const select = event.target as HTMLSelectElement;
    const rawValue = select.value;
    const byIndex = select.selectedIndex >= 0 ? param.options?.[select.selectedIndex] : undefined;
    const matchedOption =
      byIndex && String(byIndex.value) === rawValue
        ? byIndex
        : param.options?.find((opt) => String(opt.value) === rawValue);

    if (matchedOption !== undefined) {
      this.execution.setValue(param.id, matchedOption.value);
      return;
    }

    const resolved = typeof param.defaultValue === 'number' ? Number(rawValue) : rawValue;
    this.execution.setValue(param.id, resolved);
  }

  onCheckboxChange(paramId: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.execution.setValue(paramId, checked);
  }

  onTextOptionChange(param: MicrotoolInputParam, event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    if (param.type === 'number') {
      const parsed = raw === '' ? 0 : Number(raw);
      this.execution.setValue(param.id, Number.isNaN(parsed) ? 0 : parsed);
      return;
    }
    this.execution.setValue(param.id, raw);
  }
}
