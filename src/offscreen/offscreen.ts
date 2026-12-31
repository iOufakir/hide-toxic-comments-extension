import { type ClassifyCommentsResponse, isOffscreenClassifyCommentsRequest } from "../shared/messages";
import { ToxicityClassifier } from "./toxicity-classifier";

const classifier = new ToxicityClassifier();

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isOffscreenClassifyCommentsRequest(message)) {
    return false;
  }
  classify(message.texts).then(sendResponse);
  return true;
});

async function classify(texts: string[]): Promise<ClassifyCommentsResponse> {
  try {
    return { ok: true, toxicityScores: await classifier.scoreAll(texts) };
  } catch (error) {
    console.error("Toxicity classification failed", error);
    return { ok: false, error: String(error) };
  }
}
