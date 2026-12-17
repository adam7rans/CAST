import { useState, type DragEvent } from 'react';
import type { PipelineStage } from '../../lib/pipeline/types';

/** Both lists use stage IDs so a drop stays local to the pipeline being edited. */
export function useStageDrag(stages: PipelineStage[], move: (from: number, to: number) => void) {
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  function stop() {
    setDrag(null);
    setOver(null);
  }
  return (id: string, index: number) => ({
    handle: {
      draggable: true,
      onDragStart(e: DragEvent) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', id);
        setDrag(id);
      },
      onDragEnd: stop,
    },
    target: {
      'data-drag': drag === id,
      'data-over': over === id,
      onDragOver(e: DragEvent) {
        if (!drag) return;
        e.preventDefault();
        if (over !== id) setOver(id);
      },
      onDrop(e: DragEvent) {
        if (!drag) return;
        e.preventDefault();
        move(stages.findIndex((s) => s.id === drag), index);
        stop();
      },
    },
  });
}
