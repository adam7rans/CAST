import React, { useEffect, useState } from 'react';
import { Select as MenuSelect } from '../ui/Menu';
import {
  listQualityTestSources, openExportFolder, runQualityTests,
  type QualityTestResult, type QualityTestSource,
} from '../../lib/projectApi';
import { ApiError } from '../../lib/projectApi.shared';
import { Section } from '../Controls';
import type { Toast } from '../StatusToast';

interface Props {
  projectId: string | null;
  addToast: (message: string, type?: Toast['type'], sticky?: boolean, detail?: string) => number;
}

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

function formatMB(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const ExportTestSection: React.FC<Props> = ({ projectId, addToast }) => {
  const [sources, setSources] = useState<QualityTestSource[]>([]);
  const [sourceName, setSourceName] = useState<string>('');
  // Seconds into the chosen exported clip (not the full recording).
  const [offsetSec, setOffsetSec] = useState<number>(0);
  const [lengthSec, setLengthSec] = useState<number>(5);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<QualityTestResult[] | null>(null);
  const [folder, setFolder] = useState<string | null>(null);
  const [exportId, setExportId] = useState<string | null>(null);
  const [testedSource, setTestedSource] = useState<string>('');

  useEffect(() => {
    if (!projectId) {
      setSources([]);
      return;
    }
    listQualityTestSources(projectId)
      .then((r) => {
        setSources(r.sources);
        setSourceName((prev) => (r.sources.some((s) => s.name === prev) ? prev : (r.sources[0]?.name ?? '')));
      })
      .catch(() => {});
  }, [projectId]);

  const clipSec = sources.find((s) => s.name === sourceName)?.durationSec ?? 0;
  const latestStart = clipSec > 0 ? Math.max(0, Math.floor(clipSec - lengthSec)) : undefined;
  useEffect(() => {
    if (latestStart !== undefined && offsetSec > latestStart) setOffsetSec(latestStart);
  }, [latestStart, offsetSec]);

  const run = async () => {
    if (!projectId || running) return;
    setRunning(true);
    setResults(null);
    setFolder(null);
    try {
      const r = await runQualityTests(projectId, { name: sourceName || undefined, offsetSec, lengthSec });
      setResults(r.results);
      setFolder(r.folder);
      setExportId(r.exportId);
      setTestedSource(`${r.source.name} @ ${r.source.offsetSec.toFixed(0)}s`);
      addToast(`Quality test done: ${r.results.length} variants from ${r.source.name}`, 'success');
    } catch (e) {
      addToast(e instanceof Error ? e.message : 'Quality test failed', 'error', false, e instanceof ApiError ? e.detail : undefined);
    } finally {
      setRunning(false);
    }
  };

  const best = results?.reduce<QualityTestResult | null>(
    (top, r) => (!top || (r.ssim ?? 0) > (top.ssim ?? 0) ? r : top),
    null,
  );

  return (
    <Section title="Export tests">
      {sources.length === 0 ? (
        <div style={{ color: 'var(--muted)', fontSize: 12, lineHeight: 1.5 }}>
          Export a clip first — tests run on finished videos.
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <MenuSelect
              label="Test source"
              value={sourceName}
              disabled={running}
              options={sources.map((s) => ({ value: s.name, label: s.name }))}
              onChange={setSourceName}
              style={{ flex: 2, minWidth: 140 }}
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--muted)', fontSize: 'var(--fs-sm)' }}>
              Start at
              <input
                type="number"
                min={0}
                max={latestStart}
                step={1}
                value={offsetSec}
                onChange={(e) => setOffsetSec(Math.min(latestStart ?? Infinity, Math.max(0, Number(e.target.value) || 0)))}
                disabled={running}
                className="text-field"
                style={{ width: 64 }}
              />
              s{clipSec > 0 && <> of {clock(clipSec)}</>}
            </label>
            <MenuSelect
              label="Test length"
              value={lengthSec}
              disabled={running}
              options={[{ value: 5, label: '5s' }, { value: 10, label: '10s' }]}
              onChange={setLengthSec}
            />
            <button type="button" className="action" onClick={run} disabled={running || !sourceName}>
              {running ? '◌ Testing…' : '▶ Test quality'}
            </button>
          </div>
          {running && (
            <div style={{ color: 'var(--muted)', fontSize: 12 }}>
              Cutting segment + encoding 4 variants + scoring… takes a few minutes.
            </div>
          )}
          {results && (
            <>
              <div style={{ color: 'var(--muted)', fontSize: 11 }}>
                {testedSource} · GB/hour = extrapolated file size for one hour · SSIM closer to 1 = cleaner
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr style={{ color: 'var(--muted)', textAlign: 'left', fontSize: 10, letterSpacing: 0.8 }}>
                    <th style={{ padding: '4px 6px' }}>Profile</th>
                    <th style={{ padding: '4px 6px', textAlign: 'right' }}>Size</th>
                    <th style={{ padding: '4px 6px', textAlign: 'right' }}>GB/hr</th>
                    <th style={{ padding: '4px 6px', textAlign: 'right' }}>SSIM</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr
                      key={r.key}
                      title={r.detail}
                      style={{
                        borderTop: '1px solid var(--edge)',
                        background: best?.key === r.key ? 'var(--raised)' : 'transparent',
                      }}
                    >
                      <td style={{ padding: '5px 6px', color: best?.key === r.key ? 'var(--text)' : 'var(--text)' }}>
                        {r.label}{best?.key === r.key ? ' ★' : ''}
                      </td>
                      <td style={{ padding: '5px 6px', textAlign: 'right', color: 'var(--muted)', fontVariantNumeric: 'tabular-nums' }}>
                        {formatMB(r.sizeBytes)}
                      </td>
                      <td style={{ padding: '5px 6px', textAlign: 'right', color: 'var(--muted)', fontVariantNumeric: 'tabular-nums' }}>
                        {r.gbPerHour.toFixed(1)}
                      </td>
                      <td style={{ padding: '5px 6px', textAlign: 'right', color: 'var(--muted)', fontVariantNumeric: 'tabular-nums' }}>
                        {r.ssim === null ? '—' : r.ssim.toFixed(3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {folder && exportId && projectId && (
                <button
                  type="button"
                  className="action quiet"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={() => openExportFolder(projectId, exportId).catch(() => addToast('Could not open folder', 'error'))}
                >
                  Open test files
                </button>
              )}
            </>
          )}
        </>
      )}
    </Section>
  );
};
