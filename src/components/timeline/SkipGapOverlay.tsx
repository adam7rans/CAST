import React from 'react';
import { SKIP_TYPE_META, skipTypeOfGap, type SkipType } from '../../lib/skipTypes';
import { clamp, fmt, type DragKind } from './timelineUtils';
import { useReasonLabels } from '../../lib/skipReasonLabel';
import { SKIP_COLOR_META, skipColorKind } from '../../lib/skipColors';
interface SkipGap { startMs: number; endMs: number; key: string; kind?: 'silence' | 'custom'; label?: string }

function gapType(g: SkipGap): SkipType {
  return skipTypeOfGap(g);
}

interface Props {
  skipGaps: SkipGap[];
  skipGapsEffective: SkipGap[];
  skipGapOverrides: Record<string, { startMs: number; endMs: number }>;
  skipGapDisabled: Record<string, true>;
  selectedGapKey: string | null;
  hoverGapKey: string | null;
  onHoverGap: (key: string | null) => void;
  dragKind: DragKind;
  secToPct: (t: number) => number;
  timeAtClientX: (clientX: number) => number;
  onSelectGap: ((key: string | null) => void) | undefined;
  onPlayheadChange: (playhead: number) => void;
  startDrag: (kind: Exclude<DragKind, null | 'scroll'>) => (e: React.PointerEvent) => void;
  onResetSkipGap: ((key: string) => void) | undefined;
}

export const SkipGapOverlay: React.FC<Props> = ({
  skipGaps, skipGapsEffective, skipGapOverrides, skipGapDisabled,
  selectedGapKey, hoverGapKey, onHoverGap, dragKind,
  secToPct, timeAtClientX, onSelectGap, onPlayheadChange, startDrag, onResetSkipGap,
}) => {
  const reasonLabel = useReasonLabels();
  return (
  <>
    {/* skip gaps (silence + custom/filler cuts) */}
    {skipGaps.map((g) => {
      const startSec = g.startMs / 1000;
      const endSec = g.endMs / 1000;
      const l = clamp(secToPct(startSec), 0, 100);
      const r = clamp(secToPct(endSec), 0, 100);
      if (r <= l) return null;
      const isOverridden = !!skipGapOverrides[g.key];
      const isDisabled = !!skipGapDisabled[g.key];
      const isSelected = selectedGapKey === g.key;
      const isHover = hoverGapKey === g.key;
      const isDraggingThis = !!dragKind && typeof dragKind === 'object'
        && (dragKind.kind === 'gap-start' || dragKind.kind === 'gap-end')
        && dragKind.key === g.key;
      // Each kind of skip has its own colour; turned-off skips go grey.
      const colorKind = skipColorKind(g);
      const stripeColor = isDisabled ? '140,140,140' : `var(${SKIP_COLOR_META[colorKind].rgbVar})`;
      const baseAlpha = isDisabled ? 0.18 : (isHover || isDraggingThis || isSelected) ? 0.7 : 0.45;
      // Handles carry the kind's colour too: on short skips they are most of what shows.
      // An edited skip keeps the bright neutral handle so edits still stand out.
      const handleColor = isDisabled
        ? 'rgba(140,140,140,0.6)'
        : isOverridden ? 'rgba(var(--cut-over-rgb),0.95)' : `rgba(${stripeColor},0.95)`;
      const isCustom = g.kind === 'custom';
      const meta = SKIP_TYPE_META[gapType(g)];
      const kindLabel = colorKind === 'draft' ? 'AI clip skip' : meta.label;
      const typeLabel = isCustom && g.label && gapType(g) !== 'manual' ? `${kindLabel} (${g.label})` : kindLabel;
      const handleLabel = typeLabel;
      return (
        <React.Fragment key={`gap-${g.key}`}>
          <div
            onPointerEnter={() => onHoverGap(g.key)}
            onPointerLeave={() => onHoverGap(null)}
            onContextMenu={(e) => {
              if (isOverridden && onResetSkipGap) {
                e.preventDefault();
                e.stopPropagation();
                onResetSkipGap(g.key);
              }
            }}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.stopPropagation();
              onSelectGap?.(g.key);
              onPlayheadChange(timeAtClientX(e.clientX));
              startDrag('play')(e);
            }}
            title={
              `${typeLabel}: ${fmt(startSec)} – ${fmt(endSec)} (${(g.endMs - g.startMs).toFixed(0)}ms)` +
              (reasonLabel(g.key) ? `\nReason: ${reasonLabel(g.key)}` : g.label ? `\n"${g.label}"` : '') +
              (isDisabled ? '\nDisabled — selected + Delete to restore' : '') +
              (isOverridden ? '\nEdited — right-click to reset' : '\nDrag the edges to adjust')
            }
            style={{
              position: 'absolute',
              left: `${l}%`,
              width: `${r - l}%`,
              top: '25%', bottom: '25%',
              background: isCustom
                ? `repeating-linear-gradient(-45deg, rgba(${stripeColor},${baseAlpha}) 0 3px, rgba(8,20,8,${isDisabled ? 0.3 : 0.55}) 3px 6px)`
                : `repeating-linear-gradient(45deg, rgba(${stripeColor},${baseAlpha}) 0 4px, rgba(20,12,0,${isDisabled ? 0.3 : 0.55}) 4px 8px)`,
              borderLeft: `1px solid rgba(${stripeColor},${isDisabled ? 0.4 : 0.6})`,
              borderRight: `1px solid rgba(${stripeColor},${isDisabled ? 0.4 : 0.6})`,
              outline: isSelected ? `2px solid rgba(${stripeColor},1)` : 'none',
              outlineOffset: -1,
              boxShadow: isSelected ? `0 0 6px rgba(${stripeColor},0.7)` : undefined,
              opacity: isDisabled && !isSelected ? 0.55 : 1,
              cursor: 'pointer',
              zIndex: isSelected ? 5 : 4,
            }}
          />
          {/* edge handles (hidden on disabled gaps) */}
          {!isDisabled && (
            <>
              <div
                onPointerDown={(e) => { e.stopPropagation(); onSelectGap?.(g.key); startDrag({ kind: 'gap-start', key: g.key })(e); }}
                onPointerEnter={() => onHoverGap(g.key)}
                title={`${handleLabel} start: ${fmt(startSec)} — drag to adjust`}
                style={{
                  position: 'absolute',
                  left: `calc(${l}% - 3px)`,
                  top: '20%', bottom: '20%', width: 6,
                  background: handleColor,
                  borderRadius: 2,
                  cursor: 'ew-resize',
                  opacity: (isHover || isDraggingThis || isSelected) ? 1 : 0.55,
                  zIndex: 6,
                }}
              />
              <div
                onPointerDown={(e) => { e.stopPropagation(); onSelectGap?.(g.key); startDrag({ kind: 'gap-end', key: g.key })(e); }}
                onPointerEnter={() => onHoverGap(g.key)}
                title={`${handleLabel} end: ${fmt(endSec)} — drag to adjust`}
                style={{
                  position: 'absolute',
                  left: `calc(${r}% - 3px)`,
                  top: '20%', bottom: '20%', width: 6,
                  background: handleColor,
                  borderRadius: 2,
                  cursor: 'ew-resize',
                  opacity: (isHover || isDraggingThis || isSelected) ? 1 : 0.55,
                  zIndex: 6,
                }}
              />
            </>
          )}
        </React.Fragment>
      );
    })}

    {/* effective skip zones (after padding) — bright solid inner stripe */}
    {skipGapsEffective.map((g) => {
      if (skipGapDisabled[g.key]) return null;
      const startSec = g.startMs / 1000;
      const endSec = g.endMs / 1000;
      const l = clamp(secToPct(startSec), 0, 100);
      const r = clamp(secToPct(endSec), 0, 100);
      if (r <= l) return null;
      const isOverridden = !!skipGapOverrides[g.key];
      const stripeColor = isOverridden ? 'var(--cut-over-rgb)' : `var(${SKIP_COLOR_META[skipColorKind(g)].rgbVar})`;
      return (
        <div
          key={`eff-${g.key}`}
          title={`Effective skip: ${fmt(startSec)} – ${fmt(endSec)}`}
          style={{
            position: 'absolute',
            left: `${l}%`,
            width: `${r - l}%`,
            top: '35%', bottom: '35%',
            background: `repeating-linear-gradient(120deg,rgba(${stripeColor},0.85) 0 2px,#1119 2px 5px)`,
            borderRadius: 2,
            pointerEvents: 'none',
            zIndex: 4,
          }}
        />
      );
    })}
  </>
);
};
