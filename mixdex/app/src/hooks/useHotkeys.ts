import { useEffect, useRef } from 'react';

const TYPING = 'input:not([type="checkbox"]), textarea, select';

export function useHotkeys(handler: (e: KeyboardEvent) => void) {
  const latest = useRef(handler);
  latest.current = handler;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.activeElement?.matches(TYPING)) return;
      if (document.querySelector('dialog[open]')) return;
      latest.current(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
