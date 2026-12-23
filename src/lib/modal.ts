import { useEffect, useRef, type RefObject } from 'react';
import { lockScroll } from './smoothScroll';

type Layer = object;
const layers: Layer[] = [];

const FOCUSABLE = 'a[href], button:not([disabled]), input, [tabindex="0"]';

/** Keeps Tab inside the layer. */
function trap(root: HTMLElement, e: KeyboardEvent) {
  const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => n.tabIndex >= 0 && n.getClientRects().length > 0);
  if (!items.length) return e.preventDefault();
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (e.shiftKey ? at <= 0 : at === items.length - 1 || at < 0) {
    e.preventDefault();
    items[e.shiftKey ? items.length - 1 : 0].focus();
  }
}

/**
 * Everything a layer over the page needs while it is open: the page behind stops scrolling, focus
 * moves in and goes back to where it was, and only the topmost layer hears the keyboard (Escape in
 * the picture viewer must not also close the project window under it). `onKey` returns true for a
 * key it used.
 */
export function useModalLayer(open: boolean, root: RefObject<HTMLElement>, onKey: (e: KeyboardEvent) => boolean): void {
  const latest = useRef(onKey);
  latest.current = onKey;
  useEffect(() => {
    if (!open) return;
    const layer: Layer = {};
    layers.push(layer);
    const back = document.activeElement as HTMLElement | null;
    lockScroll(true);
    root.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || layers[layers.length - 1] !== layer) return;
      if (e.key === 'Tab') {
        if (root.current) trap(root.current, e);
      } else if (latest.current(e)) e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      layers.splice(layers.indexOf(layer), 1);
      lockScroll(false);
      back?.focus({ preventScroll: true });
    };
  }, [open, root]);
}
