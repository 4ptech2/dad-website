/** Nine 5-minute segments, clockwise from 12 o'clock to 9 o'clock. From section 22 of the brief. */
export function dialSegments({ cx = 150, cy = 150, r = 118, gap = 3.2 } = {}): string[] {
  const at = (degrees: number) => {
    const t = ((degrees - 90) * Math.PI) / 180;
    return `${(cx + r * Math.cos(t)).toFixed(2)} ${(cy + r * Math.sin(t)).toFixed(2)}`;
  };
  return Array.from({ length: 9 }, (_, i) => `M${at(i * 30 + gap / 2)}A${r} ${r} 0 0 1 ${at((i + 1) * 30 - gap / 2)}`);
}
