const OVERFLOW_SCROLL_REG = /scroll|auto|overlay/i;

/**
 * Find the nearest scrollable ancestor element (starting with `el` itself),
 * falling back to `window` when the page itself is the scroll container.
 */
export function getScrollParent(el: HTMLElement): HTMLElement | Window {
  let node: HTMLElement | null = el;

  while (node && node !== document.body && node !== document.documentElement) {
    const { overflowY } = window.getComputedStyle(node);
    if (OVERFLOW_SCROLL_REG.test(overflowY)) {
      return node;
    }
    node = node.parentElement;
  }

  return window;
}

/**
 * Read the current vertical scroll offset from either an element or `window`.
 */
export function getScrollTop(scroller: HTMLElement | Window): number {
  if (scroller === window) {
    return Math.max(
      window.scrollY || 0,
      document.documentElement?.scrollTop || 0,
      document.body?.scrollTop || 0,
    );
  }
  return (scroller as HTMLElement).scrollTop;
}
