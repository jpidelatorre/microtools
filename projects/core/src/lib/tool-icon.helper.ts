const ICON_MAP: Record<string, string> = {
  'file-text': '📄',
  'git-compare': '🔀',
  'wand-2': '✨',
  'file-code': '💻',
  'activity': '📈',
  'settings': '⚙️',
  'star': '⭐',
  'folder': '📂',
  'json': '{ }',
  'xml': '< >',
  'yaml': '📑',
  'diff': '📊',
  'jwt': '🔑',
};

/**
 * Maps a tool icon identifier or Lucide icon name to a displayable emoji/symbol.
 * If the input is already an emoji or custom symbol, it is returned as is.
 */
export function getToolIcon(iconName: string | undefined): string {
  if (!iconName) return '⚡';

  // If already an emoji (e.g. 🔄, 📊, ⚡), return it
  if (/\p{Extended_Pictographic}/u.test(iconName)) {
    return iconName;
  }

  const normalized = iconName.trim().toLowerCase();
  return ICON_MAP[normalized] || '⚡';
}
