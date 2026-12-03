import { Injectable, signal, OnDestroy } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class NetworkStatusService implements OnDestroy {
  private readonly _isOnline = signal<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  private readonly _hasOfflineBeenSeen = signal<boolean>(false);

  readonly isOnline = this._isOnline.asReadonly();
  readonly hasOfflineBeenSeen = this._hasOfflineBeenSeen.asReadonly();

  private onlineListener?: () => void;
  private offlineListener?: () => void;

  constructor() {
    if (typeof window !== 'undefined') {
      this.onlineListener = () => this.setIsOnline(true);
      this.offlineListener = () => this.setIsOnline(false);

      window.addEventListener('online', this.onlineListener);
      window.addEventListener('offline', this.offlineListener);
    }
  }

  setIsOnline(online: boolean): void {
    this._isOnline.set(online);
    if (!online) {
      this._hasOfflineBeenSeen.set(true);
    }
  }

  ngOnDestroy(): void {
    if (typeof window !== 'undefined') {
      if (this.onlineListener) {
        window.removeEventListener('online', this.onlineListener);
      }
      if (this.offlineListener) {
        window.removeEventListener('offline', this.offlineListener);
      }
    }
  }
}
