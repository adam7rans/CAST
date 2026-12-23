import React from 'react';
import { MOUTH_SOUND_CLASSES } from '../../lib/skipTypes';
import { Section } from '../Controls';
import { useMouthDetectProgress } from '../../hooks/useMouthSoundDetect';
import { confirmDialog } from '../ui/Dialog';

interface Props {
  mouthCutCount: number;
  hasMedia: boolean;
  showMouthCuts: boolean;
  setShowMouthCuts: React.Dispatch<React.SetStateAction<boolean>>;
  mouthDetectClasses: string[];
  setMouthDetectClasses: React.Dispatch<React.SetStateAction<string[]>>;
  mouthDetecting: boolean;
  mouthDetectError: string | null;
  onDetectMouthSounds: () => void;
  onClearMouthCuts: () => void;
}

export const MouthSoundsSection: React.FC<Props> = ({
  mouthCutCount, hasMedia, showMouthCuts, setShowMouthCuts,
  mouthDetectClasses, setMouthDetectClasses,
  mouthDetecting, mouthDetectError, onDetectMouthSounds, onClearMouthCuts,
}) => {
  const progress = useMouthDetectProgress();
  return (
  <Section
    title="Mouth sounds"
    help="Choose sounds to detect in the whole recording, then review the results in Cuts."
    enabled={showMouthCuts}
    onToggle={mouthCutCount > 0 || hasMedia ? setShowMouthCuts : undefined}
  >
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
      {MOUTH_SOUND_CLASSES.map((cls) => {
        const on = mouthDetectClasses.includes(cls);
        const isLast = on && mouthDetectClasses.length === 1;
        return (
          <button
            key={cls}
            onClick={() => {
              if (isLast) return; // keep at least one type selected
              setMouthDetectClasses((prev) =>
                prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls],
              );
            }}
            title={isLast ? 'Keep at least one type selected' : `${on ? 'Skipping' : 'Keeping'} ${cls.toLowerCase()} sounds; click to ${on ? 'keep' : 'skip'} them`}
            className="action quiet" aria-pressed={on}
          >
            {cls}
          </button>
        );
      })}
    </div>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
      <button
        onClick={onDetectMouthSounds}
        disabled={!hasMedia || mouthDetecting}
        className="action"
      >
        {mouthDetecting ? '◌ Analyzing…' : 'Detect mouth sounds'}
      </button>
      <span style={{ color: 'var(--muted)', fontSize: 12 }}>
        {mouthDetecting
          ? progress != null
            ? `listening… ${Math.round(progress * 100)}% (about 1½ min per hour of video, first time only)`
            : 'listening for coughs, throat clearing… (first run on a video takes a minute or two)'
          : mouthCutCount > 0
            ? `${mouthCutCount} mouth sound${mouthCutCount === 1 ? '' : 's'}`
            : 'no mouth sounds yet'}
      </span>
      {mouthCutCount > 0 && !mouthDetecting && (
        <button onClick={() => { void confirmDialog({ title: 'Clear mouth sound cuts?', message: 'Removes all mouth sound cuts across this project. Undo (Cmd+Z) brings them back.', confirmLabel: 'Clear cuts', danger: true, done: 'Mouth sound cuts cleared.' }).then((ok) => ok && onClearMouthCuts()); }} className="action quiet">
          Clear mouth sounds
        </button>
      )}
    </div>
    {mouthDetectError && !mouthDetecting && (
      <div style={{ color: 'var(--danger)', fontSize: 12 }}>{mouthDetectError}</div>
    )}
  </Section>
  );
};
