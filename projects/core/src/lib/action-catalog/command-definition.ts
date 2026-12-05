export type CommandCategory = 'View' | 'Workspace' | 'Tools' | 'Settings' | 'Help';
export type CommandScope = 'global' | 'workspace' | 'tool';

export interface CommandDefinition {
  /** Unique command identifier (e.g. 'workbench.action.toggleSidebar') */
  id: string;

  /** Human-readable command title (e.g. 'Toggle Primary Side Bar') */
  title: string;

  /** Functional category for grouping and display */
  category: CommandCategory;

  /** Default hotkey chord string (e.g. 'Mod+B', 'Mod+Shift+P', 'Mod+,') */
  defaultHotkey?: string;

  /** Scope determining where the command is applicable */
  scope: CommandScope;

  /** Associated tool ID when scope is 'tool' */
  toolId?: string;

  /** Optional predicate evaluating if the command is currently executable/enabled */
  isEnabled?: () => boolean;

  /** Execution handler invoked when the command is triggered */
  handler: (context?: unknown) => void | Promise<void>;
}

export interface ResolvedCommand extends CommandDefinition {
  /** Normalized effective hotkey chord (custom override or normalized defaultHotkey) */
  hotkey?: string;

  /** Whether a custom keybinding override is active for this command */
  isCustomized: boolean;
}
