export interface MusicAsset {
  id: string;
  filename: string;
  originalName: string;
}

export interface Project {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  videoFile?: string;
  originalVideoName?: string;
  audioFile?: string;
  originalAudioName?: string;
  mediaType?: 'video' | 'audio';
  importedAt?: string;
  videoOptimization?: {
    status: 'pending' | 'completed' | 'failed' | 'ineffective';
    sourceFile: string;
    error?: string;
  };
  videoOptimizationResult?: {
    originalBytes: number;
    optimizedBytes: number;
    profile: 'bw-crf28' | 'phone-bw' | 'phone-bw-h264' | 'phone-bw-hevc';
  };
  /** Recorded by CAST for iPhone and delivered by the phone receiver. */
  phoneRecording?: { id: string; recordedAt?: string; seenAt?: string | null };
  /**
   * A dropped video still in its original location (e.g. ~/Downloads). The
   * project plays it from there until the compressed copy replaces it, so a
   * big file is never duplicated into the project folder.
   */
  linkedSource?: { path: string; size: number };
  captionFile?: string;
  transcriptFile?: string;
  musicFile?: string;
  originalMusicName?: string;
  musicFiles?: MusicAsset[];
}

export interface Settings {
  preparation?: import('../src/lib/preparation.js').Preparation;
  customCutsClearedAt?: number | null;
  background?: any;
  backgroundDither?: any;
  video?: any;
  audioReactivity?: any;
  music?: {
    volume: number;
    muted: boolean;
    sidechain?: {
      enabled: boolean;
      threshold: number;
      amount: number;
      attackMs: number;
      releaseMs: number;
    };
  };
  musicLibraryDurations?: Record<string, number>;
  musicTimelineClips?: any[];
  limiter?: any;
  jumpCuts?: {
    enabled?: boolean;
    gapMs?: number;
    paddingMs?: number;
    customPaddingMs?: number;
    showSilence?: boolean;
    showFiller?: boolean;
    showMouth?: boolean;
    showManual?: boolean;
    fillerCategories?: string[];
    overrides?: Record<string, { startMs: number; endMs: number }>;
    disabled?: Record<string, true>;
  };
  captionMode?: 'line' | 'word';
  captionStyle?: any;
  captionShader?: any;
  compositionMode?: 'video' | 'audio';
  visualizer?: any;
  captionStyleByGuide?: Record<string, any>;
  captionShaderByGuide?: Record<string, any>;
  captionClipEdits?: Record<string, any>;
  microTimelines?: any[];
  selectedClipId?: string | null;
  customCuts?: any[];
  layers?: {
    background: boolean;
    video: boolean;
    captions: boolean;
    music: boolean;
  };
  activeGuide?: string;
  cropToGuide?: boolean;
  exportBackground?: any;
  exportVideo?: any;
  ui?: {
    mainTab?: string;
    bgSubTab?: string;
    videoSubTab?: string;
    audioSubTab?: string;
    showAudioTracks?: boolean;
    muted?: boolean;
    mediaVolume?: number;
    presetId?: string | null;
  };
}
