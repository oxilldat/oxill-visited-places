export const MARKER_COLORS = ['purple', 'violet', 'blue', 'sky', 'cyan', 'teal', 'green', 'lime', 'yellow', 'orange', 'red', 'pink', 'brown', 'slate', 'gray'] as const;
export type MarkerColor = typeof MARKER_COLORS[number];
export interface MarkerStyle { color: MarkerColor; icon: string; ink: 'white' | 'black' }
export type MarkerStyles = Record<'wish' | 'visited', MarkerStyle>;
export function normalizeMarkers(value: unknown): MarkerStyles {
  const data = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const read = (key: 'wish' | 'visited', fallback: MarkerStyle): MarkerStyle => {
    const raw = data[key]; const style = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
    return { color: MARKER_COLORS.includes(style.color as MarkerColor) ? style.color as MarkerColor : fallback.color,
      icon: typeof style.icon === 'string' && /^[a-z0-9-]{1,80}$/.test(style.icon) ? style.icon : fallback.icon,
      ink: style.ink === 'black' ? 'black' : 'white' };
  };
  return { wish: read('wish', { color: 'purple', icon: 'bookmark', ink: 'white' }), visited: read('visited', { color: 'green', icon: 'check', ink: 'white' }) };
}
