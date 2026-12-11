import { useEffect, useRef, type RefObject } from 'react';

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  // Note: avoid :not(...) pseudo-selectors so lightweight DOM test harnesses match all controls cleanly.
  const candidates = Array.from(
    container.querySelectorAll<HTMLElement>(
      'button, a[href], input, select, textarea, [tabindex]'
    )
  );
  return candidates.filter((el) => {
    const maybeDisabled = el as HTMLButtonElement;
    if (maybeDisabled.disabled || el.hasAttribute('disabled')) return false;
    if (el.getAttribute('aria-hidden') === 'true') return false;
    const tabindex = el.getAttribute('tabindex');
    if (tabindex === '-1') return false;
    return true;
  });
}

/**
 * Traps keyboard focus inside an open modal/drawer, handles Escape,
 * and restores focus to the triggering element on close.
 */
export function useModalFocusTrap(
  isOpen: boolean,
  containerRef: RefObject<HTMLElement | null>,
  onClose?: () => void,
  allowEscape = true
): void {
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    if (isOpen && !wasOpenRef.current) {
      previousFocusRef.current = (document.activeElement as HTMLElement | null) || null;
      wasOpenRef.current = true;
      const focusables = getFocusableElements(containerRef.current);
      if (focusables.length > 0 && typeof focusables[0].focus === 'function') {
        focusables[0].focus();
      } else if (containerRef.current && typeof containerRef.current.focus === 'function') {
        containerRef.current.focus();
      }
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && typeof prev.focus === 'function') {
        prev.focus();
      }
    }
  }, [isOpen, containerRef]);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (allowEscape && onCloseRef.current) {
          onCloseRef.current();
        }
        return;
      }

      if (e.key !== 'Tab') return;
      const focusables = getFocusableElements(containerRef.current);
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (!active || active === first || !containerRef.current?.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (!active || active === last || !containerRef.current?.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, containerRef, allowEscape]);

  useEffect(() => {
    return () => {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        const prev = previousFocusRef.current;
        previousFocusRef.current = null;
        if (prev && typeof prev.focus === 'function') {
          prev.focus();
        }
      }
    };
  }, []);
}
