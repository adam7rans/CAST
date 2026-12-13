import type React from 'react';
import { useEffect, useRef } from 'react';
import type { AudioSource } from '../lib/AudioSource';
import type { MusicPlayer, MusicParams } from '../lib/MusicPlayer';
import type { MicroTimeline } from '../lib/types';
import { clamp } from '../lib/layoutUtils';
import { shortcutsBlocked } from '../lib/shortcutsBlocked';

export interface PlaybackRefs {
  exportingRef: React.MutableRefObject<boolean>;
  mediaElRef: React.MutableRefObject<HTMLMediaElement | null>;
  audioSourceRef: React.MutableRefObject<AudioSource | null>;
  musicElRef: React.MutableRefObject<HTMLAudioElement | null>;
  musicPlayerRef: React.MutableRefObject<MusicPlayer | null>;
  playingInClipRef: React.MutableRefObject<boolean>;
}

export interface PlaybackState {
  music: MusicParams;
  musicLayerOn: boolean;
  hasTimelineMusic?: boolean;
  videoInfo: { name: string; duration: number; w: number; h: number } | null;
  audioInfo: { name: string; duration: number } | null;
  selectedClip: MicroTimeline | null;
}

export interface PlaybackSetters {
  setPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  setPlayheadSecond: React.Dispatch<React.SetStateAction<number>>;
  setPlaybackStartMs: React.Dispatch<React.SetStateAction<number | undefined>>;
  setMuted: React.Dispatch<React.SetStateAction<boolean>>;
}

export function createTogglePlay(refs: PlaybackRefs, state: PlaybackState, setters: PlaybackSetters) {
  return () => {
    if (refs.exportingRef.current) return;
    const { mediaElRef, audioSourceRef, musicElRef, musicPlayerRef, playingInClipRef } = refs;
    const { music, musicLayerOn, hasTimelineMusic, videoInfo, audioInfo, selectedClip } = state;
    const { setPlaying, setPlayheadSecond, setPlaybackStartMs } = setters;

    const v = mediaElRef.current;
    if (!v) {
      // No speech media — play music standalone if loaded.
      const m = musicElRef.current;
      if (m) {
        if (m.paused) {
          musicPlayerRef.current?.ensureGraph();
          musicPlayerRef.current?.resume();
          musicPlayerRef.current?.setVolume(music.volume, music.muted || !musicLayerOn);
          m.play().catch(() => {});
          setPlaying(true);
        } else {
          m.pause();
          setPlaying(false);
        }
      }
      return;
    }
    const totalDuration = videoInfo?.duration ?? audioInfo?.duration ?? v.duration;
    if (v.paused) {
      audioSourceRef.current?.ensureGraph();
      audioSourceRef.current?.resume();
      musicPlayerRef.current?.ensureGraph();
      musicPlayerRef.current?.resume();
      musicPlayerRef.current?.setVolume(music.volume, music.muted || !musicLayerOn);
      const cur = v.currentTime || 0;
      let target = cur;
      const clip = selectedClip;
      if (clip) {
        const insideClip = cur >= clip.startSecond && cur < clip.endSecond - 0.001;
        target = insideClip ? cur : clip.startSecond;
        playingInClipRef.current = true;
      } else {
        playingInClipRef.current = false;
        if (cur >= totalDuration - 0.001) target = 0;
      }
      setPlayheadSecond(target);
      setPlaybackStartMs(target * 1000);
      const clipStart = clip?.startSecond ?? 0;
      const startPlayback = () => {
        const p = v.play();
        if (p && typeof p.catch === 'function') p.catch(() => setPlaying(false));
        const mEl = musicElRef.current;
        if (mEl && musicLayerOn && !hasTimelineMusic) {
          if (mEl.duration > 0) {
            mEl.currentTime = (target - clipStart) % mEl.duration;
          }
          mEl.play().catch(() => {});
        }
        setPlaying(true);
      };
      if (Math.abs((v.currentTime || 0) - target) > 0.001) {
        const onSeeked = () => { v.removeEventListener('seeked', onSeeked); startPlayback(); };
        v.addEventListener('seeked', onSeeked);
        v.currentTime = target;
      } else {
        startPlayback();
      }
    } else {
      v.pause();
      musicElRef.current?.pause();
      setPlaying(false);
    }
  };
}

export function createHandleSeekPlayhead(refs: PlaybackRefs, state: PlaybackState, setters: PlaybackSetters) {
  return (second: number) => {
    if (refs.exportingRef.current) return;
    const v = refs.mediaElRef.current;
    if (!v) return;
    const totalDuration = state.videoInfo?.duration ?? state.audioInfo?.duration ?? v.duration;
    const target = clamp(second, 0, totalDuration);
    v.currentTime = target;
    setters.setPlayheadSecond(target);
    setters.setPlaybackStartMs(target * 1000);
  };
}

export const PLAYBACK_RATE_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4] as const;
const ARROW_SEEK_MULTITAP_WINDOW_MS = 350;
const ARROW_SEEK_SECONDS = [5, 15, 30] as const;

export function stepPlaybackRate(current: number, direction: 1 | -1): number {
  // Find the closest step, then move by `direction`. Stay within bounds.
  let idx = 0;
  let best = Infinity;
  for (let i = 0; i < PLAYBACK_RATE_STEPS.length; i++) {
    const d = Math.abs(PLAYBACK_RATE_STEPS[i] - current);
    if (d < best) { best = d; idx = i; }
  }
  const next = Math.max(0, Math.min(PLAYBACK_RATE_STEPS.length - 1, idx + direction));
  return PLAYBACK_RATE_STEPS[next];
}

/**
 * Keyboard shortcuts: space = play/pause, m = mute/unmute, f = fullscreen,
 * ',' = decrease playback rate, '.' = increase playback rate,
 * left/right arrows = seek backward/forward with multi-tap acceleration.
 * Uses a togglePlayRef to always call the latest togglePlay closure.
 */
export function usePlaybackKeyboard(
  mediaElRef: React.MutableRefObject<HTMLMediaElement | null>,
  previewWrapRef: React.MutableRefObject<HTMLDivElement | null>,
  togglePlayRef: React.MutableRefObject<() => void>,
  seekPlayhead: (second: number) => void,
  setMuted: React.Dispatch<React.SetStateAction<boolean>>,
  setPlaybackRate?: React.Dispatch<React.SetStateAction<number>>,
) {
  const arrowSeekStateRef = useRef<{ direction: -1 | 1; tapCount: number; resetId: number | null } | null>(null);

  useEffect(() => {
    // Text fields always keep their keys. Other controls (buttons, sliders,
    // checkboxes) keep Space and arrows only when reached with the keyboard;
    // after a mouse click, Space still plays and arrows still seek.
    // Chrome can switch a clicked control to :focus-visible on the next key,
    // so remember how focus arrived instead of checking at key time.
    const TEXT_INPUT_TYPES = new Set([
      'text', 'search', 'url', 'tel', 'email', 'password',
      'number', 'date', 'datetime-local', 'month', 'week', 'time',
    ]);
    const isTextEntry = (el: HTMLElement) =>
      el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' ||
      (el instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(el.type.toLowerCase()));
    let keyboardFocused: EventTarget | null = null;
    const onFocus = (e: FocusEvent) => {
      keyboardFocused = e.target instanceof Element && e.target.matches(':focus-visible') ? e.target : null;
    };
    const onPointer = () => { keyboardFocused = null; };
    // macOS opens a focused native <select> on Space before JS sees it.
    const onSelectChange = (e: Event) => {
      if (e.target instanceof HTMLSelectElement) e.target.blur();
    };
    const handlesKey = (e: KeyboardEvent) => {
      const el = e.target;
      if (!(el instanceof HTMLElement)) return false;
      if (isTextEntry(el)) return true;
      // Open menus and popovers own the keyboard until they close.
      if (el.closest('[role="menu"], .pop-content')) return true;
      const navKey = e.code === 'Space' || e.code === 'ArrowLeft' || e.code === 'ArrowRight';
      return navKey && el === keyboardFocused;
    };
    const clearArrowSeekState = () => {
      const active = arrowSeekStateRef.current;
      if (active?.resetId) window.clearTimeout(active.resetId);
      arrowSeekStateRef.current = null;
    };
    const scheduleArrowSeekReset = (direction: -1 | 1, tapCount: number) => {
      const resetId = window.setTimeout(() => {
        if (
          arrowSeekStateRef.current?.direction === direction &&
          arrowSeekStateRef.current?.tapCount === tapCount
        ) {
          arrowSeekStateRef.current = null;
        }
      }, ARROW_SEEK_MULTITAP_WINDOW_MS);
      arrowSeekStateRef.current = { direction, tapCount, resetId };
    };
    const handleArrowSeek = (direction: -1 | 1) => {
      const mediaEl = mediaElRef.current;
      if (!mediaEl) return;
      const prior = arrowSeekStateRef.current;
      const isContinuing = prior?.direction === direction;
      const nextTapCount = isContinuing ? Math.min(prior.tapCount + 1, ARROW_SEEK_SECONDS.length) : 1;
      const previousOffset = isContinuing ? ARROW_SEEK_SECONDS[Math.max(0, prior.tapCount - 1)] : 0;
      const nextOffset = ARROW_SEEK_SECONDS[nextTapCount - 1];
      const delta = direction * (nextOffset - previousOffset);
      seekPlayhead(mediaEl.currentTime + delta);
      scheduleArrowSeekReset(direction, nextTapCount);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (shortcutsBlocked()) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (handlesKey(e)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        togglePlayRef.current();
      } else if (e.key === 'm' || e.key === 'M') {
        if (!mediaElRef.current) return;
        e.preventDefault();
        setMuted((m) => !m);
      } else if (e.key === 'f' || e.key === 'F') {
        const preview = previewWrapRef.current;
        if (!preview) return;
        e.preventDefault();
        if (document.fullscreenElement === preview) {
          void document.exitFullscreen();
        } else if (!document.fullscreenElement) {
          void preview.requestFullscreen();
        }
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        if (!mediaElRef.current) return;
        e.preventDefault();
        if (e.repeat) return;
        handleArrowSeek(e.code === 'ArrowRight' ? 1 : -1);
      } else if (setPlaybackRate && !e.shiftKey && (e.key === ',' || e.key === '.' || e.code === 'Comma' || e.code === 'Period')) {
        if (!mediaElRef.current) return;
        e.preventDefault();
        const isUp = e.key === '.' || e.code === 'Period';
        setPlaybackRate((r) => stepPlaybackRate(r, isUp ? 1 : -1));
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (shortcutsBlocked()) return;
      if (e.code !== 'Space') return;
      if (handlesKey(e)) return;
      // Prevent buttons/links from firing their click on Space keyup.
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('focusin', onFocus, true);
    window.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    document.addEventListener('change', onSelectChange, true);

    return () => {
      document.removeEventListener('change', onSelectChange, true);
      clearArrowSeekState();
      window.removeEventListener('focusin', onFocus, true);
      window.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [mediaElRef, previewWrapRef, togglePlayRef, seekPlayhead, setMuted, setPlaybackRate]);
}
