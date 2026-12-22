/** What the Taste page shows: counts only, never words or titles. */
export interface TasteSection {
  id: 'detection' | 'cleanup' | 'timing' | 'selection';
  title: string;
  /** Labelled examples so far. */
  count: number;
  /** Rough number of examples before a trained model is worth testing. */
  target: number;
  stage: 'learning' | 'ready';
  detail: string;
  /** Count per reason id, where the section learns from reasons. */
  breakdown: Record<string, number>;
}

export interface TasteSummary {
  sections: TasteSection[];
  /** Reasons that teach your taste (bad take, not interesting...). */
  taste: Record<string, number>;
  labelled: number;
}
