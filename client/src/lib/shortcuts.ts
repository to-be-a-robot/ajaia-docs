const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

const MAC: Record<string, string> = { Mod: '⌘', Alt: '⌥', Shift: '⇧' };
const OTHER: Record<string, string> = { Mod: 'Ctrl', Alt: 'Alt', Shift: 'Shift' };

/** "Mod-Shift-8" → "⌘⇧8" on Mac, "Ctrl+Shift+8" elsewhere. */
export function formatShortcut(keys: string): string {
  const names = isMac ? MAC : OTHER;
  const parts = keys.split('-').map((k) => names[k] ?? k.toUpperCase());
  return parts.join(isMac ? '' : '+');
}
