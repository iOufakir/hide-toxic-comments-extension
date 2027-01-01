import { ABUSE_THRESHOLDS } from "./config.ts";

export interface LabelScore {
  label: string;
  score: number;
}

export function isAbusive(labelScores: LabelScore[]): boolean {
  return labelScores.some(({ label, score }) => label in ABUSE_THRESHOLDS && score >= ABUSE_THRESHOLDS[label]);
}
