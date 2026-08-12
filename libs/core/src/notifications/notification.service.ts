export class NotificationService {
  /**
   * Synthesizes a subtle audio chime using Web Audio API.
   */
  static playChime(type: 'success' | 'error' = 'success'): void {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(type === 'success' ? 523.25 : 220, ctx.currentTime); // C5 or A3
      if (type === 'success') {
        osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.15); // E5
      }

      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch {
      // Audio Context disabled or not supported silently handled
    }
  }

  /**
   * Triggers screen reader ARIA announcement.
   */
  static announce(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
    let region = document.getElementById(`aria-live-${priority}`);
    if (!region) {
      region = document.createElement('div');
      region.id = `aria-live-${priority}`;
      region.setAttribute('aria-live', priority);
      region.setAttribute('aria-atomic', 'true');
      region.style.position = 'absolute';
      region.style.width = '1px';
      region.style.height = '1px';
      region.style.overflow = 'hidden';
      region.style.clip = 'rect(1px, 1px, 1px, 1px)';
      document.body.appendChild(region);
    }
    region.textContent = message;
  }
}
