// Smaller copies of backend images (vea-api's GET /files?key=…&size=…), so a
// page full of cards doesn't download 2048 px originals.

/** Longest edge in px — mirrors vea-api's IMAGE_SIZES (files.controller.ts) by hand. */
export type ImageSize = 480 | 960;

/** The image at `size`; a URL that isn't one of ours is returned as it is. */
export function sizedImageUrl(url: string, size: ImageSize): string {
  return /\/files\?key=/.test(url) ? `${url}&size=${size}` : url;
}

/** `srcset` for an image of ours, undefined for any other URL. */
export function imageSrcSet(url: string): string | undefined {
  const small = sizedImageUrl(url, 480);
  return small === url ? undefined : `${small} 480w, ${sizedImageUrl(url, 960)} 960w`;
}
