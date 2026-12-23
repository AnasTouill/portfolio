/**
 * Smaller copies written by scripts/image-sizes.py next to each original: `name.480.webp` and
 * `name.1280.webp`. Thumbnails and cards load a tiny file instead of decoding a 2560 px picture.
 */
const VARIANTS: { test: RegExp; widths: number[]; full: number }[] = [
  { test: /\/projects\/[^/]+\.webp$/, widths: [480, 1280], full: 2560 },
  { test: /\/cert-[^/]+\.jpg$/, widths: [480, 900], full: 1170 },
  { test: /\/portrait\.webp$/, widths: [480], full: 1600 },
  { test: /\/ain-mizu-cover\.webp$/, widths: [640], full: 1280 },
];

const find = (src: string) => VARIANTS.find((v) => v.test.test(src));
const variant = (src: string, w: number) => src.replace(/\.(webp|jpe?g|png)$/, `.${w}.webp`);

/** The smallest copy, for thumbnails and blurred backdrops. */
export function thumb(src: string): string {
  const v = find(src);
  return v ? variant(src, v.widths[0]) : src;
}

/** Fetches a picture ahead of time (a hover or the first touch comes a moment before the click). */
export function preload(src: string): void {
  new Image().src = src;
}

/** srcset for an <img>: the browser picks the smallest copy that is still sharp at the shown size. */
export function srcSet(src: string): string | undefined {
  const v = find(src);
  return v ? [...v.widths.map((w) => `${variant(src, w)} ${w}w`), `${src} ${v.full}w`].join(', ') : undefined;
}
