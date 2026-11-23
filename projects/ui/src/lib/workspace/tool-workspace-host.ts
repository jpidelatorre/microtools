import { NgComponentOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { ToolExecutionService } from '@microtools/core';
import { MicrotoolInputParam, resolveInputRole } from '@microtools/plugin-sdk';
import { MonacoDiffComponent } from '../monaco/monaco-diff.component';
import { MonacoEditorComponent } from '../monaco/monaco-editor.component';
import { Shell } from '../shell/shell';
import { ResolvedOutputComponent, ToolUiRegistryService } from './tool-ui-registry.service';

@Component({
  selector: 'microtools-tool-workspace',
  imports: [NgComponentOutlet, Shell, MonacoEditorComponent, MonacoDiffComponent],
  templateUrl: './tool-workspace-host.html',
  styleUrl: './tool-workspace-host.css',
})
export class ToolWorkspaceHost {
  protected readonly execution = inject(ToolExecutionService);
  private readonly uiRegistry = inject(ToolUiRegistryService);

  readonly tool = this.execution.activeTool;
  readonly values = this.execution.values;
  readonly result = this.execution.result;

  readonly contribution = computed(() => {
    const t = this.tool();
    return t ? this.uiRegistry.get(t.id) : undefined;
  });

  readonly primaryParam = computed<MicrotoolInputParam | undefined>(() => {
    const t = this.tool();
    if (!t) return undefined;
    return t.inputs.find((p) => resolveInputRole(p, t.inputs, t.workspaceType) === 'primary');
  });

  readonly secondaryParam = computed<MicrotoolInputParam | undefined>(() => {
    const t = this.tool();
    if (!t) return undefined;
    return t.inputs.find((p) => resolveInputRole(p, t.inputs, t.workspaceType) === 'secondary');
  });

  readonly diffInputParams = computed<MicrotoolInputParam[]>(() => {
    const primary = this.primaryParam();
    const secondary = this.secondaryParam();
    return primary && secondary ? [primary, secondary] : [];
  });

  readonly visibleOptionParams = computed<MicrotoolInputParam[]>(() => {
    const t = this.tool();
    const vals = this.values();
    if (!t) return [];
    return t.inputs.filter(
      (p) =>
        resolveInputRole(p, t.inputs, t.workspaceType) === 'option' &&
        (p.visibleWhen ? p.visibleWhen(vals) : true)
    );
  });

  readonly resolvedOutput = computed<ResolvedOutputComponent | null>(() => {
    return this.contribution()?.resolveOutputComponent?.(this.values(), this.result()) ?? null;
  });

  readonly diffData = computed<{ original?: string; modified?: string } | null>(() => {
    if (this.tool()?.workspaceType !== 'diff-editor') return null;
    const data = this.result().data;
    if (!data || typeof data !== 'object') return null;
    return data as { original?: string; modified?: string };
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
