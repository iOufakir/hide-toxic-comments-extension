export const CLASSIFY_COMMENTS = "classify-comments";
export const OFFSCREEN_CLASSIFY_COMMENTS = "offscreen-classify-comments";

export interface ClassifyCommentsRequest {
  type: typeof CLASSIFY_COMMENTS;
  texts: string[];
}

export interface OffscreenClassifyCommentsRequest {
  type: typeof OFFSCREEN_CLASSIFY_COMMENTS;
  texts: string[];
}

export type ClassifyCommentsResponse =
  | { ok: true; toxicityScores: number[] }
  | { ok: false; error: string };

export function isClassifyCommentsRequest(message: unknown): message is ClassifyCommentsRequest {
  return hasType(message, CLASSIFY_COMMENTS);
}

export function isOffscreenClassifyCommentsRequest(message: unknown): message is OffscreenClassifyCommentsRequest {
  return hasType(message, OFFSCREEN_CLASSIFY_COMMENTS);
}

function hasType(message: unknown, type: string): boolean {
  return typeof message === "object" && message !== null && (message as { type?: unknown }).type === type;
}
