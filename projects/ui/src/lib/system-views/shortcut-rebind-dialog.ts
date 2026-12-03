import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { CommandDefinition, HotkeyRegistryService } from '@microtools/core';

@Component({
  selector: 'microtools-shortcut-rebind-dialog',
  templateUrl: './shortcut-rebind-dialog.html',
  styleUrl: './shortcut-rebind-dialog.css',
})
export class ShortcutRebindDialog {
  private readonly hotkeyRegistry = inject(HotkeyRegistryService);

  readonly command = input.required<CommandDefinition>();
  readonly initialChord = input<string>('');
  readonly isCustomized = input<boolean>(false);

  readonly save = output<string>();
  readonly resetDefault = output<void>();
  readonly closeDialog = output<void>();

  /** Currently captured key chord in rebind dialog */
  readonly recordedChord = linkedSignal(() => this.initialChord());

  /** Detected conflict for the captured chord */
  readonly conflictCommand = computed<CommandDefinition | undefined>(() => {
    const chord = this.recordedChord();
    const cmd = this.command();
    if (!chord) return undefined;
    return this.hotkeyRegistry.findConflict(chord, cmd.id);
  });

  onRecordKeydown(event: KeyboardEvent): void {
    event.preventDefault();
    event.stopPropagation();

    if (event.key === 'Escape') {
      this.closeDialog.emit();
      return;
    }

    if (event.key === 'Enter') {
      if (this.recordedChord()) {
        this.saveRebind();
      }
      return;
    }

    const chord = this.hotkeyRegistry.eventToChord(event);
    if (chord && chord !== 'Mod' && chord !== 'Shift' && chord !== 'Alt' && chord !== 'Ctrl') {
      this.recordedChord.set(chord);
    }
  }

  saveRebind(): void {
    const chord = this.recordedChord();
    if (chord) {
      this.save.emit(chord);
    }
  }

  onResetToDefault(): void {
    this.resetDefault.emit();
    this.closeDialog.emit();
  }
}
