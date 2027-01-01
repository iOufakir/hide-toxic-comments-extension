import { env, pipeline, type TextClassificationPipeline } from "@huggingface/transformers";
import { isAbusive, type LabelScore } from "../shared/abuse-verdict";
import { CLASSIFICATION_CACHE_LIMIT, MAX_COMMENT_CHARACTERS, MODEL_DEVICE, MODEL_DTYPE, MODEL_ID } from "../shared/config";
import { VerdictCache } from "./verdict-cache";

const MODELS_PATH = "models/";
const RUNTIME_PATH = "runtime/";
const SINGLE_THREAD = 1;

export class AbuseDetector {
  private readonly cache = new VerdictCache(CLASSIFICATION_CACHE_LIMIT);
  private model: Promise<TextClassificationPipeline> | null = null;

  async detectAll(texts: string[]): Promise<boolean[]> {
    const prepared = texts.map(prepareText);
    const unchecked = [...new Set(prepared.filter((text) => this.cache.get(text) === undefined))];
    await this.detectUnchecked(unchecked);
    return prepared.map((text) => this.cache.get(text) ?? false);
  }

  private async detectUnchecked(texts: string[]): Promise<void> {
    for (const text of texts) {
      this.cache.set(text, await this.detectOne(text));
    }
  }

  private async detectOne(text: string): Promise<boolean> {
    const model = await this.loadModel();
    const [labelScores] = (await model([text], { top_k: null })) as LabelScore[][];
    return isAbusive(labelScores);
  }

  private loadModel(): Promise<TextClassificationPipeline> {
    this.model ??= createPipeline();
    return this.model;
  }
}

function createPipeline(): Promise<TextClassificationPipeline> {
  configureLocalRuntime();
  return pipeline("text-classification", MODEL_ID, { dtype: MODEL_DTYPE, device: MODEL_DEVICE });
}

function configureLocalRuntime(): void {
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = chrome.runtime.getURL(MODELS_PATH);
  const wasm = env.backends.onnx.wasm!;
  wasm.wasmPaths = chrome.runtime.getURL(RUNTIME_PATH);
  wasm.numThreads = SINGLE_THREAD;
}

function prepareText(text: string): string {
  return text.trim().slice(0, MAX_COMMENT_CHARACTERS);
}
