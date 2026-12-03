/**
 * Observes container resize events using ResizeObserver throttled via requestAnimationFrame,
 * invoking `onLayout` only when the container has non-zero dimensions.
 * Returns a cleanup function that cancels any pending frame and disconnects the observer.
 */
export function observeMonacoResize(
  container: HTMLElement,
  onLayout: (size: { width: number; height: number }) => void,
): () => void {
  if (typeof ResizeObserver === 'undefined') {
    return () => {};
  }

  let rafId: number | undefined;

  const observer = new ResizeObserver(() => {
    if (rafId !== undefined) {
      cancelAnimationFrame(rafId);
    }
    rafId = requestAnimationFrame(() => {
      rafId = undefined;
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width > 0 && height > 0) {
        onLayout({ width, height });
      }
    });
  });

  observer.observe(container);

  return () => {
    if (rafId !== undefined) {
      cancelAnimationFrame(rafId);
      rafId = undefined;
    }
    observer.disconnect();
  };
}
