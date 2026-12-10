/**
 * Colors for the charts and the 3D view (dark surface).
 * The series colors are the first three categorical slots of the reference
 * data visualization palette. They pass the color-vision checks as a set.
 */
export const SERIES_COLORS = ['#338ced', '#e76624', '#00a888'] as const;

/** One-hue ramp for levels: dark blue = low level, light blue = high level. */
const LEVEL_RAMP = [
  '#0e3d7e',
  '#0f4a96',
  '#1757ac',
  '#1b64be',
  '#2370cd',
  '#257de0',
  '#338ced',
  '#519ced',
  '#6aabf1',
  '#84b9f3',
  '#9dc8f7',
  '#b6d5f8',
  '#cce3fd',
].map(hexToRgb);

function hexToRgb(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Color for a position on the level ramp. t = 0 is the lowest level, t = 1 the highest. */
export function levelColor(t: number): [number, number, number] {
  const clamped = Math.min(1, Math.max(0, t));
  const position = clamped * (LEVEL_RAMP.length - 1);
  const index = Math.min(Math.floor(position), LEVEL_RAMP.length - 2);
  const fraction = position - index;
  const a = LEVEL_RAMP[index];
  const b = LEVEL_RAMP[index + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * fraction),
    Math.round(a[1] + (b[1] - a[1]) * fraction),
    Math.round(a[2] + (b[2] - a[2]) * fraction),
  ];
}

export function levelColorCss(t: number): string {
  const [r, g, b] = levelColor(t);
  return `rgb(${r}, ${g}, ${b})`;
}
