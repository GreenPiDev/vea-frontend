// Pure math for ZoomableImage.tsx's hover magnifier (a rectangular loupe that follows the mouse).
// All coordinates are CSS pixels.

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The rectangle an `object-fit: contain` image actually paints inside its element box (letterboxing excluded). */
export function containRect(box: Rect, naturalWidth: number, naturalHeight: number): Rect | null {
  if (naturalWidth <= 0 || naturalHeight <= 0 || box.width <= 0 || box.height <= 0) return null;
  const scale = Math.min(box.width / naturalWidth, box.height / naturalHeight);
  const width = naturalWidth * scale;
  const height = naturalHeight * scale;
  return {
    left: box.left + (box.width - width) / 2,
    top: box.top + (box.height - height) / 2,
    width,
    height,
  };
}

export interface MagnifierLayout {
  /** Lens top-left, relative to `frame`. */
  lensLeft: number;
  lensTop: number;
  /** CSS `background-size` of the lens. */
  bgWidth: number;
  bgHeight: number;
  /** CSS `background-position` of the lens (negative offsets). */
  bgX: number;
  bgY: number;
}

/**
 * Lens placement for a pointer at (clientX, clientY). Returns null when the pointer is outside the painted
 * image (the lens hides and the normal cursor shows). The lens is centred on the pointer and kept inside
 * `frame`; its background shows the image `zoom`× larger with the pointed-at point under the pointer.
 */
export function magnifierLayout(
  clientX: number,
  clientY: number,
  image: Rect,
  frame: Rect,
  lensWidth: number,
  lensHeight: number,
  zoom: number,
): MagnifierLayout | null {
  const px = clientX - image.left;
  const py = clientY - image.top;
  if (px < 0 || py < 0 || px > image.width || py > image.height) return null;

  const maxLeft = Math.max(0, frame.width - lensWidth);
  const maxTop = Math.max(0, frame.height - lensHeight);
  const lensLeft = Math.min(maxLeft, Math.max(0, clientX - frame.left - lensWidth / 2));
  const lensTop = Math.min(maxTop, Math.max(0, clientY - frame.top - lensHeight / 2));

  // Point under the pointer, in lens-local coordinates (differs from the centre once the lens is clamped).
  const anchorX = clientX - frame.left - lensLeft;
  const anchorY = clientY - frame.top - lensTop;

  return {
    lensLeft,
    lensTop,
    bgWidth: image.width * zoom,
    bgHeight: image.height * zoom,
    bgX: anchorX - px * zoom,
    bgY: anchorY - py * zoom,
  };
}
