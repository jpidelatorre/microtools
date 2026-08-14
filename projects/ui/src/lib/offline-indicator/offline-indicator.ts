import { Component, inject, signal } from '@angular/core';
import { NetworkStatusService } from '@microtools/core';

@Component({
  selector: 'microtools-offline-indicator',
  templateUrl: './offline-indicator.html',
  styleUrl: './offline-indicator.css',
})
export class OfflineIndicator {
  private readonly networkService = inject(NetworkStatusService);
  readonly isOnline = this.networkService.isOnline;

  protected readonly isDismissed = signal<boolean>(false);

  dismiss(): void {
    this.isDismissed.set(true);
  }
}
