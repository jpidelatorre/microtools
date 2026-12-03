import { Injectable, signal, computed, Signal } from '@angular/core';
import { CommandCategory, CommandDefinition, CommandScope } from './command-definition';

@Injectable({
  providedIn: 'root',
})
export class ActionCatalogService {
  private readonly commandsMap = signal<Map<string, CommandDefinition>>(new Map());

  /** All currently registered commands as a computed array */
  readonly allCommands = computed<CommandDefinition[]>(() =>
    Array.from(this.commandsMap().values()),
  );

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
