import { describe, expect, test } from 'vitest';
import { dialSegments } from '../../src/lib/dial.ts';

/** Where each segment starts and ends, as degrees clockwise from 12. */
const angles = dialSegments().map((path) => {
  const [x1, y1, , , , , , x2, y2] = path.match(/-?\d+(\.\d+)?/g)!.map(Number) as number[];
  const degrees = (x: number, y: number) => Number((((Math.atan2(x - 150, 150 - y) * 180) / Math.PI + 360) % 360).toFixed(1));
  return [degrees(x1!, y1!), degrees(x2!, y2!)];
});

describe('the 45-minute dial', () => {
  test('has nine five-minute parts', () => {
    expect(angles).toHaveLength(9);
  });

  test('runs clockwise from 12 to 9, with a small gap between parts', () => {
    expect(angles[0]).toEqual([1.6, 28.4]);
    expect(angles[1]).toEqual([31.6, 58.4]);
    expect(angles[8]).toEqual([241.6, 268.4]);
  });
});
