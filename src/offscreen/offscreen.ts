import { type ClassifyCommentsResponse, isOffscreenClassifyCommentsRequest } from "../shared/messages";
import { AbuseDetector } from "./abuse-detector";

const detector = new AbuseDetector();

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isOffscreenClassifyCommentsRequest(message)) {
    return false;
  }
  classify(message.texts).then(sendResponse);
  return true;
});

async function classify(texts: string[]): Promise<ClassifyCommentsResponse> {
  try {
    return { ok: true, abusive: await detector.detectAll(texts) };
  } catch (error) {
    console.error("Abuse detection failed", error);
    return { ok: false, error: String(error) };
  }
}
