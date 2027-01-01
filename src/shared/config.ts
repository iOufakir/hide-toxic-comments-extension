export const MODEL_ID = "horizon-multilingual-toxicity-small";
export const MODEL_DTYPE = "q8";
export const MODEL_DEVICE = "wasm";
export const ABUSE_THRESHOLDS: Readonly<Record<string, number>> = {
  insult: 0.5,
  identity_attack: 0.5,
  threat: 0.5,
};
export const MAX_COMMENT_CHARACTERS = 1000;
export const COMMENTS_PER_REQUEST = 8;
export const CLASSIFICATION_CACHE_LIMIT = 5000;
