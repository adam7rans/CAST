import type React from 'react';
import { useEffect } from 'react';
import type { AudioSource } from '../lib/AudioSource';
import type { MusicPlayer } from '../lib/MusicPlayer';
import type { ExportParams, MicroTimeline } from '../lib/types';
import type { JumpCutGap } from './useJumpCuts';
import { createSkipPlayer } from './skipPlayback';
import { getDraftPreview, previewGaps, stopDraftPreview, PREVIEW_SLACK_SEC } from '../lib/draftPreview';

export interface PlayheadTickRefs {
  exportingRef: React.MutableRefObject<boolean>;
  mediaElRef: React.MutableRefObject<HTMLMediaElement | null>;
  audioSourceRef: React.MutableRefObject<AudioSource | null>;
  musicPlayerRef: React.MutableRefObject<MusicPlayer | null>;
  outroAudioRef: React.MutableRefObject<HTMLAudioElement>;
  playingRef: React.MutableRefObject<boolean>;
  playheadRef: React.MutableRefObject<number>;
  playingInClipRef: React.MutableRefObject<boolean>;
  selectedClipRef: React.MutableRefObject<MicroTimeline | null>;
  activeExportParamsRef: React.MutableRefObject<ExportParams>;
  jumpCutsEnabledRef: React.MutableRefObject<boolean>;
  jumpCutGapListRef: React.MutableRefObject<JumpCutGap[]>;
}

/**
 * Runs a RAF loop that keeps the playhead in sync with the media element's
 * currentTime, handles skips (with click-free fades), clip boundaries, and the
 * outro audio trigger.
 */
export function usePlayheadTick(
  refs: PlayheadTickRefs,
  videoInfo: { duration: number } | null,
  audioInfo: { duration: number } | null,
  outroVolume: number,
  setPlaying: React.Dispatch<React.SetStateAction<boolean>>,
  setPlayheadSecond: React.Dispatch<React.SetStateAction<number>>,
) {
  useEffect(() => {
    const {
      mediaElRef, audioSourceRef, musicPlayerRef, outroAudioRef,
      playingRef, playheadRef, playingInClipRef,
      selectedClipRef, activeExportParamsRef,
      jumpCutsEnabledRef, jumpCutGapListRef,
    } = refs;

    const v = mediaElRef.current;
    const totalDuration = videoInfo?.duration ?? audioInfo?.duration ?? null;
    if (!v || !totalDuration) return;
    let raf: number | null = null;
    let lastT = performance.now();
    const skipper = createSkipPlayer(v, () => audioSourceRef.current);
    let wasPlaying = playingRef.current;

    const tick = () => {
      const clip = selectedClipRef.current;
      const params = activeExportParamsRef.current;
      const outroDuration = params.outroEnabled ? 5 : 0;
      const insideClip = clip && playingInClipRef.current;
      const clipEnd = insideClip ? clip.endSecond : totalDuration;
      const vTime = v.currentTime || 0;

      // A draft preview plays only the draft: stop it if the owner paused or seeked elsewhere.
      let preview = getDraftPreview();
      if (preview && wasPlaying && !playingRef.current) { stopDraftPreview(); preview = null; }
      if (preview && !v.seeking && (vTime < preview.startMs / 1000 - PREVIEW_SLACK_SEC || vTime > preview.endMs / 1000 + PREVIEW_SLACK_SEC)) {
        stopDraftPreview();
        preview = null;
      }
      wasPlaying = playingRef.current;
      const limit = preview ? preview.endMs / 1000 : clipEnd;

      const now = performance.now();
      const dt = (now - lastT) / 1000;
      lastT = now;

      const isOutroRange = !insideClip && clip && outroDuration > 0 && playheadRef.current >= clipEnd && playheadRef.current < limit - 0.02;
      const shouldPlayOutro = !preview && playingRef.current && isOutroRange;

      if (shouldPlayOutro) {
        if (outroAudioRef.current.paused) {
          outroAudioRef.current.volume = outroVolume;
          outroAudioRef.current.play().catch(() => {});
        }
      } else {
        if (!outroAudioRef.current.paused) {
          outroAudioRef.current.pause();
          outroAudioRef.current.currentTime = 0;
        }
      }

      if (playingRef.current) {
        let nextP: number;
        nextP = vTime;

        // Skips: jump over them, with a short fade out before and in after (no click).
        if (preview && !v.seeking) {
          const jumped = skipper.step(nextP, previewGaps(preview, jumpCutGapListRef.current, jumpCutsEnabledRef.current));
          if (jumped !== null) nextP = jumped;
        } else if (jumpCutsEnabledRef.current && !v.seeking && !shouldPlayOutro) {
          const jumped = skipper.step(nextP, jumpCutGapListRef.current);
          if (jumped !== null) nextP = jumped;
        } else if (!v.seeking) {
          skipper.reset();
        }

        if (nextP >= limit - 0.01) {
          nextP = limit;
          v.pause();
          if (musicPlayerRef.current) musicPlayerRef.current.stop();
          if (outroAudioRef.current) {
            outroAudioRef.current.pause();
            outroAudioRef.current.currentTime = 0;
          }
          setPlaying(false);
          playingRef.current = false;
          wasPlaying = false;
          if (preview) stopDraftPreview();
        }
        if (Math.abs(nextP - playheadRef.current) > 0.001) {
          setPlayheadSecond(nextP);
          playheadRef.current = nextP;
        }
      } else {
        skipper.reset();
        if (!refs.exportingRef.current && !v.seeking && Math.abs(vTime - playheadRef.current) > 0.02) {
          setPlayheadSecond(vTime);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      skipper.dispose();
    };
  }, [videoInfo, audioInfo, outroVolume]);
}
