import { describe, expect, it } from 'vitest';
import { containRect, magnifierLayout } from './magnifier';

describe('containRect', () => {
  it('letterboxes a wide image vertically', () => {
    expect(containRect({ left: 10, top: 20, width: 400, height: 400 }, 2000, 1000)).toEqual({
      left: 10,
      top: 120,
      width: 400,
      height: 200,
    });
  });

  it('pillarboxes a tall image horizontally', () => {
    expect(containRect({ left: 0, top: 0, width: 400, height: 200 }, 500, 1000)).toEqual({
      left: 150,
      top: 0,
      width: 100,
      height: 200,
    });
  });

  it('returns null before the image has loaded', () => {
    expect(containRect({ left: 0, top: 0, width: 400, height: 200 }, 0, 0)).toBeNull();
  });
});

describe('magnifierLayout', () => {
  const frame = { left: 0, top: 0, width: 600, height: 400 };
  const image = { left: 100, top: 0, width: 400, height: 400 };

  it('hides outside the painted image (letterbox area)', () => {
    expect(magnifierLayout(50, 200, image, frame, 200, 100, 3)).toBeNull();
    expect(magnifierLayout(550, 200, image, frame, 200, 100, 3)).toBeNull();
  });

  it('centres the lens on the pointer and shows the pointed-at point under it', () => {
    const l = magnifierLayout(300, 200, image, frame, 200, 100, 3)!;
    expect(l.lensLeft).toBe(200);
    expect(l.lensTop).toBe(150);
    expect(l.bgWidth).toBe(1200);
    expect(l.bgHeight).toBe(1200);
    // Image point (200, 200) × 3 = (600, 600) must land at the lens centre (100, 50).
    expect(l.bgX).toBe(100 - 600);
    expect(l.bgY).toBe(50 - 600);
  });

  it('clamps the lens into the frame and keeps the pointed-at point under the pointer', () => {
    const l = magnifierLayout(110, 5, image, frame, 200, 100, 2)!;
    expect(l.lensLeft).toBe(10);
    expect(l.lensTop).toBe(0);
    // Pointer is at lens-local (100, 5); image point (10, 5) × 2 = (20, 10).
    expect(l.lensLeft + l.bgX + 10 * 2).toBe(110);
    expect(l.lensTop + l.bgY + 5 * 2).toBe(5);
  });
});
