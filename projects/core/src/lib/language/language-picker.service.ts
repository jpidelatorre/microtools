import { Injectable, signal } from '@angular/core';

export type LanguagePickerTarget = 'input' | 'output';

@Injectable({
  providedIn: 'root',
})
export class LanguagePickerService {
  private readonly _isOpen = signal<boolean>(false);
  private readonly _target = signal<LanguagePickerTarget>('input');

  readonly isOpen = this._isOpen.asReadonly();
  readonly target = this._target.asReadonly();

  open(target: LanguagePickerTarget = 'input'): void {
    this._target.set(target);
    this._isOpen.set(true);
  }

  close(): void {
    this._isOpen.set(false);
  }
}
