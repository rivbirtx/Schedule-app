const VANISH_MS = 450;

/** Mainkan animasi "hilang" pada sebuah baris; selesai = baris boleh dihapus. */
export function vanish(element) {
  if (!element?.isConnected || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
  element.classList.add('is-vanishing');
  return new Promise((resolve) => setTimeout(resolve, VANISH_MS));
}
