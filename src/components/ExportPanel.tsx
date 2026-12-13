import { FramePicker } from './FramePicker';
import { Select as MenuSelect } from './ui/Menu';
import React, { useContext, useMemo } from 'react';
import { planExport } from '../hooks/useExporter.shared';
import { removeDisabled } from '../hooks/useSkipGaps';
import { buildExportBaseName } from '../lib/exporter';
import type { ExportParams } from '../lib/types';
import { ExportContext } from './app/exportJob';
import { fmt } from './timeline/timelineUtils';
import { Toggle, Slider } from './Controls';
import { Icon } from './ui/Icon';
import type { SidebarPanelProps } from './panels/SidebarPanel.types';

function Numeric({
  label,
  value,
  min,
  max,
  change,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  change: (value: number) => void;
}) {
  return (
    <label className="field">
      {label}
      <input
        type="number"
        key={value}
        min={min}
        max={max}
        defaultValue={value}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const input = e.currentTarget;
          if (input.validity.valid && input.value && input.valueAsNumber !== value) change(input.valueAsNumber);
          else input.value = String(value);
        }}
      />
    </label>
  );
}

export function ExportPanel(p: SidebarPanelProps) {
  const job = useContext(ExportContext)!;
  const { activeExportParams: params, cutGaps, cutGapDisabled, jumpCutsEnabled, editorMode } = p;
  const duration = p.videoInfo?.duration ?? p.audioInfo?.duration ?? null;
  const crop = p.cropToGuide ? p.activeGuide : null;
  const { range, width, height, timing, guide } = useMemo(
    () => planExport(params, duration, crop, jumpCutsEnabled, removeDisabled(cutGaps, cutGapDisabled)),
    [params, duration, crop, jumpCutsEnabled, cutGaps, cutGapDisabled],
  );
  const set = (patch: Partial<ExportParams>) => p.setActiveExportParams((prev) => ({ ...prev, ...patch }));
  const title = p.selectedClipName || (editorMode === 'full' ? 'Full video' : 'Current range');
  const filename = buildExportBaseName(params.filenamePrefix, range.start, range.end);
  const target = editorMode === 'full' ? 'Parts' : 'Clips';
  return (
    <div>
      <div className="field">
        <h2 className="title truncate" title={title}>
          {title}
        </h2>
        <MenuSelect
          label="Export range"
          value={editorMode}
          options={[
            { value: 'clips', label: 'Clips' },
            { value: 'full', label: `Full · ${p.fullChunkCount} parts` },
          ]}
          onChange={(v) => p.setEditorMode(v)}
        />
      </div>
      <div className="muted">
        {fmt(timing.duration)}
        {timing.activeGapsForExport.length ? ' after cuts' : ''} · {width} × {height}
      </div>
      {target === 'Parts' && <p>Only the selected part will render. Combine parts in Finalize.</p>}
      <div style={{ marginTop: 16 }}>
        <label className="field">
          Profile
          <MenuSelect
            label="Export profile"
            value={params.exportMode ?? 'web'}
            options={[
              { value: 'web', label: 'YouTube' },
              { value: 'master', label: 'Master (RAW)' },
            ]}
            onChange={(v) => set({ exportMode: v })}
          />
        </label>
        {guide ? (
          <div className="field">
            Crop size
            <FramePicker {...p} sizeLabel={guide.label} />
          </div>
        ) : (
          <>
            <Numeric label="Width" value={width} min={64} max={7680} change={(width) => set({ width })} />
            <Numeric label="Height" value={height} min={64} max={4320} change={(height) => set({ height })} />
          </>
        )}
        <Numeric label="Frame rate (fps)" value={params.fps} min={1} max={120} change={(fps) => set({ fps })} />
        <Toggle
          label="Invert output"
          value={!!params.invertFinalOutput}
          onChange={(invertFinalOutput) => set({ invertFinalOutput })}
        />
      </div>
      {params.outroEnabled && (
        <>
          <Toggle label="5 s outro" value onChange={() => set({ outroEnabled: false })} />
          <Slider label="Outro volume" min={0} max={1} value={p.outroVolume} onChange={p.setOutroVolume} />
        </>
      )}
      <details>
        <summary>Output details</summary>
        <div className="muted" style={{ display: 'grid', gap: 7, overflowWrap: 'anywhere' }}>
          <span>
            Source {fmt(range.start)} – {fmt(range.end)}
          </span>
          <span>
            {timing.total.toLocaleString('en-US')} frames · {params.fps} fps
          </span>
          <span>{p.exportLayerSummary}</span>
          <span>
            {params.exportMode === 'master'
              ? p.bgLayerOn
                ? 'Archival master'
                : 'ProRes 4444 with alpha'
              : 'H.264 · up to 8 Mbps · AAC audio'}
          </span>
          {!p.selectedClipName && editorMode === 'clips' && (
            <label className="field">
              Prefix
              <input value={params.filenamePrefix} onChange={(e) => set({ filenamePrefix: e.target.value })} />
            </label>
          )}
          <span>Frames · {filename}_00001.png …</span>
          <span>CAST combines these frames into a video in the project’s export folder.</span>
        </div>
      </details>
      <button
        className="action primary export-action"
        disabled={job.busy || !p.activeProjectId}
        onClick={() => job.start(title, timing.total)}
      >
        <Icon name="download" />
        {job.busy ? 'Export in progress' : 'Export ' + title}
      </button>
    </div>
  );
}
