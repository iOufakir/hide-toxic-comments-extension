import { env, pipeline, type TextClassificationPipeline } from "@huggingface/transformers";
import {
  CLASSIFICATION_CACHE_LIMIT,
  MAX_COMMENT_CHARACTERS,
  MODEL_DEVICE,
  MODEL_DTYPE,
  MODEL_ID,
  TOXIC_LABEL,
} from "../shared/config";
import { ScoreCache } from "./score-cache";

const MODELS_PATH = "models/";
const RUNTIME_PATH = "runtime/";
const SINGLE_THREAD = 1;

interface LabelScore {
  label: string;
  score: number;
}

export class ToxicityClassifier {
  private readonly cache = new ScoreCache(CLASSIFICATION_CACHE_LIMIT);
  private model: Promise<TextClassificationPipeline> | null = null;

  async scoreAll(texts: string[]): Promise<number[]> {
    const prepared = texts.map(prepareText);
    const uncached = [...new Set(prepared.filter((text) => this.cache.get(text) === undefined))];
    await this.scoreUncached(uncached);
    return prepared.map((text) => this.cache.get(text) ?? 0);
  }

  private async scoreUncached(texts: string[]): Promise<void> {
    for (const text of texts) {
      this.cache.set(text, await this.scoreOne(text));
    }
  }

  private async scoreOne(text: string): Promise<number> {
    const model = await this.loadModel();
    const [labelScores] = (await model([text], { top_k: null })) as LabelScore[][];
    return toxicScoreOf(labelScores);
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

function toxicScoreOf(labelScores: LabelScore[]): number {
  return labelScores.find(({ label }) => label === TOXIC_LABEL)?.score ?? 0;
}
