export interface UserSettings {
  layoutMode: 'side-by-side' | 'top-bottom';
  reducedMotion: 'system' | 'enabled' | 'disabled';
  themeMode: 'system' | string;
  uiFont: {
    family: string;
    size: number;
    letterSpacing: string;
  };
  editorFont: {
    family: string;
    size: number;
    letterSpacing: string;
  };
}

export const DEFAULT_SETTINGS: UserSettings = {
  layoutMode: 'side-by-side',
  reducedMotion: 'system',
  themeMode: 'system',
  uiFont: {
    family: 'Inter, sans-serif',
    size: 14,
    letterSpacing: '0px'
  },
  editorFont: {
    family: 'Fira Code, monospace',
    size: 14,
    letterSpacing: '0px'
  }
};

const SETTINGS_KEY = 'microtools_user_settings';
const FAVORITES_KEY = 'microtools_favorites';
const PINS_KEY = 'microtools_pins';

export class UserSettingsService {
  private static settings: UserSettings = { ...DEFAULT_SETTINGS };
  private static favorites = new Set<string>();
  private static pins = new Set<string>();
  private static listeners = new Set<(settings: UserSettings) => void>();

  static init(): void {
    try {
      const savedSettings = localStorage.getItem(SETTINGS_KEY);
      if (savedSettings) {
        this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(savedSettings) };
      }

      const savedFavorites = localStorage.getItem(FAVORITES_KEY);
      if (savedFavorites) {
        this.favorites = new Set(JSON.parse(savedFavorites));
      }

      const savedPins = localStorage.getItem(PINS_KEY);
      if (savedPins) {
        this.pins = new Set(JSON.parse(savedPins));
      }
    } catch {
      this.settings = { ...DEFAULT_SETTINGS };
    }
  }

  static getSettings(): UserSettings {
    return { ...this.settings };
  }

  static updateSettings(partial: Partial<UserSettings>): void {
    this.settings = { ...this.settings, ...partial };
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {}
    this.notifyListeners();
  }

  static toggleFavorite(toolId: string): boolean {
    const isFav = this.favorites.has(toolId);
    if (isFav) {
      this.favorites.delete(toolId);
    } else {
      this.favorites.add(toolId);
    }
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(Array.from(this.favorites)));
    } catch {}
    return !isFav;
  }

  static isFavorite(toolId: string): boolean {
    return this.favorites.has(toolId);
  }

  static getFavorites(): string[] {
    return Array.from(this.favorites);
  }

  static togglePin(toolId: string): boolean {
    const isPinned = this.pins.has(toolId);
    if (isPinned) {
      this.pins.delete(toolId);
    } else {
      this.pins.add(toolId);
    }
    try {
      localStorage.setItem(PINS_KEY, JSON.stringify(Array.from(this.pins)));
    } catch {}
    return !isPinned;
  }

  static isPinned(toolId: string): boolean {
    return this.pins.has(toolId);
  }

  static getPins(): string[] {
    return Array.from(this.pins);
  }

  static onChange(fn: (settings: UserSettings) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private static notifyListeners(): void {
    for (const fn of this.listeners) {
      fn(this.settings);
    }
  }
}
