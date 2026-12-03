import { Injectable, inject, signal } from '@angular/core';
import { ActionCatalogService } from './action-catalog.service';
import { CommandDefinition } from './command-definition';

export interface KeybindingConflict {
  existingCommand: CommandDefinition;
  chord: string;
}

const STORAGE_KEY = 'microtools:keybindings';

const EDITOR_PASSTHROUGH_CHORDS = new Set([
  'Mod+Z',
  'Mod+Shift+Z',
  'Mod+Y',
  'Mod+C',
  'Mod+V',
  'Mod+X',
  'Mod+A',
  'Mod+F',
  'Mod+H',
]);

@Injectable({
  providedIn: 'root',
})
export class HotkeyRegistryService {
  private readonly catalog = inject(ActionCatalogService);

  /** User-customized keybinding overrides (commandId -> chord) */
  readonly customKeybindings = signal<Record<string, string>>({});

  private isListening = false;
  private keydownListener?: (event: KeyboardEvent) => void;

  constructor() {
    this.loadCustomKeybindings();
    this.attachGlobalListener();
  }

  /** Check if current platform is macOS */
  isMac(): boolean {
    if (typeof navigator === 'undefined') return false;
    return (
      (navigator as any).userAgentData?.platform === 'macOS' ||
      /Mac|iPhone|iPod|iPad/i.test(navigator.platform || navigator.userAgent || '')
    );
  }

  /**
   * Parse a KeyboardEvent into a normalized chord string.
   * On Mac, Cmd is normalized to 'Mod'. On Windows/Linux, Ctrl is normalized to 'Mod'.
   */
  eventToChord(event: KeyboardEvent): string {
    const isMac = this.isMac();
    const parts: string[] = [];

    const isMod = isMac ? event.metaKey : event.ctrlKey;
    const isAlt = event.altKey;
    const isShift = event.shiftKey;
    const isCtrl = isMac ? event.ctrlKey : false;
    const isMeta = !isMac ? event.metaKey : false;

    if (isMod) parts.push('Mod');
    if (isCtrl) parts.push('Ctrl');
    if (isAlt) parts.push('Alt');
    if (isShift) parts.push('Shift');
    if (isMeta) parts.push('Meta');

    // Key normalization
    let key = event.key;
    if (key === 'Control' || key === 'Meta' || key === 'Alt' || key === 'Shift') {
      return parts.join('+');
    }

    if (key.length === 1) {
      key = key.toUpperCase();
    } else if (key === 'ArrowUp') {
      key = 'Up';
    } else if (key === 'ArrowDown') {
      key = 'Down';
    } else if (key === 'ArrowLeft') {
      key = 'Left';
    } else if (key === 'ArrowRight') {
      key = 'Right';
    }

    parts.push(key);
    return parts.join('+');
  }

  /**
   * Normalize any user-supplied or default hotkey chord string into canonical form.
   * e.g. 'ctrl+shift+p' or 'cmd+shift+p' -> 'Mod+Shift+P'
   */
  normalizeChord(chord: string): string {
    const tokens = chord.split('+').map((t) => t.trim());
    const isMac = this.isMac();

    let hasMod = false;
    let hasCtrl = false;
    let hasAlt = false;
    let hasShift = false;
    let hasMeta = false;
    let key = '';

    for (const token of tokens) {
      const lower = token.toLowerCase();
      if (lower === 'mod' || lower === 'cmd' || lower === 'command') {
        hasMod = true;
      } else if (lower === 'ctrl' || lower === 'control') {
        if (isMac) {
          hasCtrl = true;
        } else {
          hasMod = true;
        }
      } else if (lower === 'alt' || lower === 'option') {
        hasAlt = true;
      } else if (lower === 'shift') {
        hasShift = true;
      } else if (lower === 'meta' || lower === 'super' || lower === 'win') {
        if (isMac) {
          hasMod = true;
        } else {
          hasMeta = true;
        }
      } else if (token) {
        key = token.length === 1 ? token.toUpperCase() : token;
      }
    }

    const parts: string[] = [];
    if (hasMod) parts.push('Mod');
    if (hasCtrl) parts.push('Ctrl');
    if (hasAlt) parts.push('Alt');
    if (hasShift) parts.push('Shift');
    if (hasMeta) parts.push('Meta');
    if (key) parts.push(key);

    return parts.join('+');
  }

  /** Get active effective hotkey for a command ID */
  getHotkeyForCommand(commandId: string): string | undefined {
    const custom = this.customKeybindings()[commandId];
    if (custom) return custom;

    const command = this.catalog.getCommand(commandId);
    return command?.defaultHotkey ? this.normalizeChord(command.defaultHotkey) : undefined;
  }

  /** Find the command bound to a specific normalized hotkey chord */
  getCommandForHotkey(chord: string): CommandDefinition | undefined {
    const normalized = this.normalizeChord(chord);
    const custom = this.customKeybindings();

    // Check custom overrides first
    for (const [cmdId, customChord] of Object.entries(custom)) {
      if (this.normalizeChord(customChord) === normalized) {
        return this.catalog.getCommand(cmdId);
      }
    }

    // Check default hotkeys
    for (const command of this.catalog.allCommands()) {
      if (!custom[command.id] && command.defaultHotkey) {
        if (this.normalizeChord(command.defaultHotkey) === normalized) {
          return command;
        }
      }
    }

    return undefined;
  }

  /** Check if binding a chord to a command produces a conflict */
  findConflict(chord: string, forCommandId?: string): CommandDefinition | undefined {
    const existing = this.getCommandForHotkey(chord);
    if (existing && existing.id !== forCommandId) {
      return existing;
    }
    return undefined;
  }

  /** Get the active hotkey for a command (custom override if set, else default) */
  getActiveHotkey(command: CommandDefinition): string | undefined {
    const custom = this.customKeybindings()[command.id];
    if (custom) return custom;
    return command.defaultHotkey;
  }

  /** Check if a command has a customized keybinding */
  isCustomized(commandId: string): boolean {
    return Boolean(this.customKeybindings()[commandId]);
  }

  /** Set custom keybinding for a command */
  setCustomKeybinding(commandId: string, chord: string): void {
    const normalized = this.normalizeChord(chord);
    const updated = { ...this.customKeybindings(), [commandId]: normalized };
    this.customKeybindings.set(updated);
    this.saveCustomKeybindings(updated);
  }

  /** Reset a specific command's keybinding to its default */
  resetKeybinding(commandId: string): void {
    const updated = { ...this.customKeybindings() };
    delete updated[commandId];
    this.customKeybindings.set(updated);
    this.saveCustomKeybindings(updated);
  }

  /** Reset all custom keybindings */
  resetAllKeybindings(): void {
    this.customKeybindings.set({});
    this.saveCustomKeybindings({});
  }

  /** Check if a chord should pass through directly to focused editor elements */
  isEditorPassthrough(event: KeyboardEvent, chord: string): boolean {
    if (!EDITOR_PASSTHROUGH_CHORDS.has(chord)) {
      return false;
    }

    if (typeof document === 'undefined') return false;
    const target = (event.target as HTMLElement) || document.activeElement;
    if (!target) return false;

    const isInput =
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      (target instanceof HTMLElement && target.isContentEditable) ||
      target.closest('.monaco-editor') !== null ||
      target.closest('.inputarea') !== null;

    return isInput;
  }

  /** Handle window keydown events */
  handleKeydown(event: KeyboardEvent): void {
    const chord = this.eventToChord(event);
    if (!chord || chord === 'Mod' || chord === 'Shift' || chord === 'Alt' || chord === 'Ctrl') {
      return;
    }

    // Allow keybinding recorder to capture any chord (including conflicting ones)
    if (
      typeof Element !== 'undefined' &&
      event.target instanceof Element &&
      event.target.closest('.rebind-recorder') !== null
    ) {
      return;
    }

    // Allow text editing commands to pass through to Monaco / text inputs
    if (this.isEditorPassthrough(event, chord)) {
      return;
    }

    const command = this.getCommandForHotkey(chord);
    if (command) {
      if (command.isEnabled && !command.isEnabled()) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      this.catalog.executeCommand(command.id);
    }
  }

  private attachGlobalListener(): void {
    if (typeof window === 'undefined' || this.isListening) return;

    this.keydownListener = (e: KeyboardEvent) => this.handleKeydown(e);
    window.addEventListener('keydown', this.keydownListener, true);
    this.isListening = true;
  }

  private loadCustomKeybindings(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this.customKeybindings.set(parsed);
        }
      }
    } catch (e) {
      console.warn('Failed to load keybindings from localStorage:', e);
    }
  }

  private saveCustomKeybindings(keybindings: Record<string, string>): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(keybindings));
    } catch (e) {
      console.warn('Failed to save keybindings to localStorage:', e);
    }
  }
}
