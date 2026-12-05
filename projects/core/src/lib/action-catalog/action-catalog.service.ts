import { Injectable, signal, computed, Signal } from '@angular/core';
import {
  CommandCategory,
  CommandDefinition,
  CommandScope,
  ResolvedCommand,
} from './command-definition';
import { normalizeChord } from './hotkey-chord';

@Injectable({
  providedIn: 'root',
})
export class ActionCatalogService {
  private readonly commandsMap = signal<Map<string, CommandDefinition>>(new Map());
  private readonly hotkeyOverrides = signal<Record<string, string>>({});

  /** All currently registered commands as a computed array */
  readonly allCommands = computed<CommandDefinition[]>(() =>
    Array.from(this.commandsMap().values()),
  );

  /** All registered commands paired with their normalized effective hotkey */
  readonly resolvedCommands = computed<ResolvedCommand[]>(() => {
    const overrides = this.hotkeyOverrides();
    return this.allCommands().map((command) => this.resolveCommand(command, overrides));
  });

  /** Register a single command definition */
  registerCommand(command: CommandDefinition): void {
    const current = new Map(this.commandsMap());
    if (current.has(command.id)) {
      console.warn(`Command "${command.id}" is already registered. Overwriting definition.`);
    }
    current.set(command.id, command);
    this.commandsMap.set(current);
  }

  /** Register multiple command definitions in bulk */
  registerCommands(commands: CommandDefinition[]): void {
    const current = new Map(this.commandsMap());
    for (const command of commands) {
      current.set(command.id, command);
    }
    this.commandsMap.set(current);
  }

  /** Unregister a command by its ID */
  unregisterCommand(commandId: string): void {
    const current = new Map(this.commandsMap());
    if (current.delete(commandId)) {
      this.commandsMap.set(current);
    }
  }

  /** Retrieve a command definition by ID */
  getCommand(commandId: string): CommandDefinition | undefined {
    return this.commandsMap().get(commandId);
  }

  /** Sync custom keybinding overrides from HotkeyRegistryService without circular DI */
  setHotkeyOverrides(overrides: Record<string, string>): void {
    this.hotkeyOverrides.set({ ...overrides });
  }

  /** Retrieve a command definition resolved with its normalized effective hotkey */
  getResolvedCommand(commandId: string): ResolvedCommand | undefined {
    const command = this.getCommand(commandId);
    if (!command) return undefined;
    return this.resolveCommand(command, this.hotkeyOverrides());
  }

  /** Get the normalized effective hotkey for a command ID */
  getHotkeyForCommand(commandId: string): string | undefined {
    const custom = this.hotkeyOverrides()[commandId];
    if (custom) return normalizeChord(custom);

    const command = this.getCommand(commandId);
    return command?.defaultHotkey ? normalizeChord(command.defaultHotkey) : undefined;
  }

  private resolveCommand(
    command: CommandDefinition,
    overrides: Record<string, string>,
  ): ResolvedCommand {
    const custom = overrides[command.id];
    const hotkey = custom
      ? normalizeChord(custom)
      : command.defaultHotkey
        ? normalizeChord(command.defaultHotkey)
        : undefined;
    return {
      ...command,
      hotkey,
      isCustomized: Boolean(custom),
    };
  }

  /** Returns a computed signal of commands filtered by scope */
  getCommandsByScope(scope: CommandScope): Signal<CommandDefinition[]> {
    return computed(() => this.allCommands().filter((c) => c.scope === scope));
  }

  /** Returns a computed signal of commands filtered by functional category */
  getCommandsByCategory(category: CommandCategory): Signal<CommandDefinition[]> {
    return computed(() => this.allCommands().filter((c) => c.category === category));
  }

  /**
   * Execute a command by its ID.
   * Evaluates `isEnabled` if provided; returns false if disabled or not found.
   */
  async executeCommand(commandId: string, context?: unknown): Promise<boolean> {
    const command = this.getCommand(commandId);
    if (!command) {
      console.warn(`Command "${commandId}" not found in Action Catalog.`);
      return false;
    }

    if (command.isEnabled && !command.isEnabled()) {
      return false;
    }

    try {
      await command.handler(context);
      return true;
    } catch (error) {
      console.error(`Error executing command "${commandId}":`, error);
      return false;
    }
  }
}
