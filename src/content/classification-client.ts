import { CLASSIFY_COMMENTS, type ClassifyCommentsRequest, type ClassifyCommentsResponse } from "../shared/messages";

const MISSING_RESPONSE_ERROR = "The extension background did not respond";

export async function scoreComments(texts: string[]): Promise<number[]> {
  const request: ClassifyCommentsRequest = { type: CLASSIFY_COMMENTS, texts };
  const response: ClassifyCommentsResponse | undefined = await chrome.runtime.sendMessage(request);
  if (!response) {
    throw new Error(MISSING_RESPONSE_ERROR);
  }
  if (!response.ok) {
    throw new Error(response.error);
  }
  return response.toxicityScores;
}
