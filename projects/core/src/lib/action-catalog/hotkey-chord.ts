/** Returns true when running on macOS/iOS platforms. */
export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    (navigator as { userAgentData?: { platform?: string } }).userAgentData?.platform === 'macOS' ||
    /Mac|iPhone|iPod|iPad/i.test(navigator.platform || navigator.userAgent || '')
  );
}

/**
 * Normalize a hotkey chord string into canonical form.
 * e.g. 'ctrl+shift+p' or 'cmd+shift+p' -> 'Mod+Shift+P'
 */
export function normalizeChord(chord: string, isMac = isMacPlatform()): string {
  const tokens = chord.split('+').map((t) => t.trim());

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
