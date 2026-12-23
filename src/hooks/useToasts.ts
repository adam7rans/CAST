import { useCallback, useEffect, useRef, useState } from 'react';
import { TOAST_EVENT } from '../components/ui/announce';
import type { Toast } from '../components/StatusToast';

export function useToasts() {
  const toastCounter = useRef(0);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((message: string, type: Toast['type'] = 'info', sticky = false, detail?: string) => {
    const id = ++toastCounter.current;
    setToasts(t => [...t.slice(-4), { id, message, type, sticky, detail }]);
    return id;
  }, []);

  const updateToast = useCallback((id: number, message: string, type: Toast['type']) => {
    setToasts(t => t.map(x => x.id === id ? { ...x, message, type, sticky: false } : x));
  }, []);

  // Success messages announced from anywhere, such as a confirmed dialog.
  useEffect(() => {
    const show = (e: Event) => { const { message, type } = (e as CustomEvent).detail; addToast(message, type); };
    window.addEventListener(TOAST_EVENT, show);
    return () => window.removeEventListener(TOAST_EVENT, show);
  }, [addToast]);

  const dismissToast = useCallback((id: number) => setToasts(t => t.filter(x => x.id !== id)), []);

  return { toasts, addToast, updateToast, dismissToast };
}
