import React from 'react';
import { MOUTH_SOUND_CLASSES, SKIP_TYPE_META } from '../../lib/skipTypes';
import { Section } from '../Controls';
import { useMouthDetectProgress } from '../../hooks/useMouthSoundDetect';
import { MOUTH_COLORS } from '../../lib/skipSubtypes';

const buttonStyle: React.CSSProperties = {
  background: '#1a1a1a',
  color: '#ddd',
  border: '1px solid #2a2a2a',
  padding: '6px 10px',
  borderRadius: 3,
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: 12,
};

const primaryButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  background: '#1f6feb22',
  borderColor: '#1f6feb',
  color: '#fff',
};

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
    colorDot={SKIP_TYPE_META.mouth.hex}
    enabled={showMouthCuts}
    onToggle={mouthCutCount > 0 || hasMedia ? setShowMouthCuts : undefined}
  >
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
      <span style={{ color: '#777', fontSize: 11 }} title="Each kind has its own color on the timeline">Skip:</span>
      {MOUTH_SOUND_CLASSES.map((cls) => {
        const on = mouthDetectClasses.includes(cls);
        const col = MOUTH_COLORS[cls]?.hex ?? '#ff6e82';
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
            style={{
              background: on ? `${col}22` : 'transparent',
              border: `1px solid ${on ? col : '#3a3a3a'}`,
              color: on ? col : '#777',
              borderRadius: 999, padding: '2px 10px', fontSize: 11,
              fontFamily: 'inherit', cursor: mouthDetecting ? 'default' : 'pointer',
              opacity: mouthDetecting && !on ? 0.5 : 1,
            }}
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
        style={{ ...primaryButtonStyle, opacity: hasMedia && !mouthDetecting ? 1 : 0.5, cursor: hasMedia && !mouthDetecting ? 'pointer' : 'not-allowed' }}
      >
        {mouthDetecting ? '◌ Analyzing…' : '✂ Detect mouth sounds'}
      </button>
      <span style={{ color: '#888', fontSize: 12 }}>
        {mouthDetecting
          ? progress != null
            ? `listening… ${Math.round(progress * 100)}% (about 1½ min per hour of video, first time only)`
            : 'listening for coughs, throat clearing… (first run on a video takes a minute or two)'
          : mouthCutCount > 0
            ? `${mouthCutCount} mouth sound${mouthCutCount === 1 ? '' : 's'}`
            : 'no mouth sounds yet'}
      </span>
      {mouthCutCount > 0 && !mouthDetecting && (
        <button onClick={onClearMouthCuts} style={buttonStyle}>
          Clear mouth sounds
        </button>
      )}
    </div>
    {mouthDetectError && !mouthDetecting && (
      <div style={{ color: '#ff8b84', fontSize: 12 }}>{mouthDetectError}</div>
    )}
  </Section>
  );
};
