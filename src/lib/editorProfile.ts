/** Only aggregate observations and generated advice cross the API boundary. */
export type EditorProfile = {
  selection: string;
  boundaries: string;
  editing: string;
  guidance: string[];
};
