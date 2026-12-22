import { useCallback } from 'react';
import { findSkipReason } from './skipReasons';
import { useSkipReasons } from './skipReasonsStore';

/** Returns a lookup from skip key to its reason's label, e.g. "Missed um". */
export function useReasonLabels(): (key: string) => string | null {
  const { reasons } = useSkipReasons();
  return useCallback((key: string) => {
    const r = reasons[key];
    return r ? findSkipReason(r.edit, r.reason)?.label ?? null : null;
  }, [reasons]);
}
