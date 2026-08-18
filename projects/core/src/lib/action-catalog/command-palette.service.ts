import { Injectable, signal } from '@angular/core';

export type CommandPaletteMode = 'tools' | 'commands' | 'shortcuts';

@Injectable({
  providedIn: 'root',
})
export class CommandPaletteService {
  private readonly _isOpen = signal<boolean>(false);
  private readonly _initialQuery = signal<string>('');

  /** Whether the Command Palette modal overlay is currently open */
  readonly isOpen = this._isOpen.asReadonly();

  /** Initial query passed when opening the modal */
  readonly initialQuery = this._initialQuery.asReadonly();

  /** Open the Command Palette with an optional query string */
  open(query = ''): void {
    this._initialQuery.set(query);
    this._isOpen.set(true);
  }

  /** Open the Command Palette in Commands mode (query starts with '>') */
  openCommands(): void {
    this.open('>');
  }

  /** Open the Command Palette in Shortcuts cheat sheet mode (query starts with '?') */
  openShortcuts(): void {
    this.open('?');
  }

  /** Close the Command Palette modal */
  close(): void {
    this._isOpen.set(false);
    this._initialQuery.set('');
  }

  /** Toggle the Command Palette open state */
  toggle(query = ''): void {
    if (this._isOpen()) {
      this.close();
    } else {
      this.open(query);
    }
  }
}
