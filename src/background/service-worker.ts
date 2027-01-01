import {
  type ClassifyCommentsResponse,
  isClassifyCommentsRequest,
  OFFSCREEN_CLASSIFY_COMMENTS,
  type OffscreenClassifyCommentsRequest,
} from "../shared/messages";
import { ensureOffscreenDocument } from "./offscreen-document";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isClassifyCommentsRequest(message)) {
    return false;
  }
  forwardToOffscreen(message.texts).then(sendResponse);
  return true;
});

async function forwardToOffscreen(texts: string[]): Promise<ClassifyCommentsResponse> {
  try {
    await ensureOffscreenDocument();
    const request: OffscreenClassifyCommentsRequest = { type: OFFSCREEN_CLASSIFY_COMMENTS, texts };
    return await chrome.runtime.sendMessage(request);
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}
