import {
  EnvironmentProviders,
  Injectable,
  InjectionToken,
  Type,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import { MicrotoolExecutionResult } from '@microtools/plugin-sdk';

export interface ResolvedOutputComponent {
  component: Type<unknown>;
  inputs?: Record<string, unknown>;
}

export interface ToolUiContribution {
  toolId: string;
  workspaceComponent?: Type<unknown>;
  optionsExtraComponent?: Type<unknown>;
  optionsExtraAfterParamId?: string;
  resolveOutputComponent?: (
    values: Record<string, unknown>,
    result: MicrotoolExecutionResult
  ) => ResolvedOutputComponent | null;
}

export const TOOL_UI_CONTRIBUTIONS = new InjectionToken<ToolUiContribution[]>(
  'TOOL_UI_CONTRIBUTIONS'
);

@Injectable({
  providedIn: 'root',
})
export class ToolUiRegistryService {
  private readonly contributions = new Map<string, ToolUiContribution>();

  register(contribution: ToolUiContribution): void {
    this.contributions.set(contribution.toolId, contribution);
  }

  registerMany(contributions: readonly ToolUiContribution[]): void {
    for (const contribution of contributions) {
      this.register(contribution);
    }
  }

  get(toolId: string): ToolUiContribution | undefined {
    return this.contributions.get(toolId);
  }
}

export function provideToolUi(...contributions: ToolUiContribution[]): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: TOOL_UI_CONTRIBUTIONS, useValue: contributions, multi: true },
    provideAppInitializer(() => {
      const registry = inject(ToolUiRegistryService);
      const provided = inject(TOOL_UI_CONTRIBUTIONS, { optional: true }) as
        | readonly (ToolUiContribution | readonly ToolUiContribution[])[]
        | null;
      if (!provided) return;

      for (const entry of provided) {
        if (Array.isArray(entry)) {
          registry.registerMany(entry);
        } else {
          registry.register(entry as ToolUiContribution);
        }
      }
    }),
  ]);
}
