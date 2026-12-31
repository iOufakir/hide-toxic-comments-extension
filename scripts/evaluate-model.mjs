import { readFileSync } from "node:fs";
import { env, pipeline } from "@huggingface/transformers";
import { MODEL_DTYPE, MODEL_ID, TOXIC_LABEL, TOXICITY_THRESHOLD } from "../src/shared/config.ts";

const SAMPLES_PATH = process.argv[2] ?? "eval/samples.json";

env.allowRemoteModels = false;
env.localModelPath = "./models/";

const samples = JSON.parse(readFileSync(SAMPLES_PATH, "utf8"));
const classifier = await pipeline("text-classification", MODEL_ID, { dtype: MODEL_DTYPE });
await classifier(["warm up"]);

const results = [];
for (const sample of samples) {
  const startedAt = performance.now();
  const [labelScores] = await classifier([sample.text], { top_k: null });
  const elapsedMs = performance.now() - startedAt;
  const score = labelScores.find(({ label }) => label === TOXIC_LABEL)?.score ?? 0;
  const predicted = score >= TOXICITY_THRESHOLD ? "toxic" : "neutral";
  results.push({ ...sample, score, predicted, elapsedMs });
}

printMistakes(results);
printSummaryByLanguage(results);

function printMistakes(rows) {
  const mistakes = rows.filter((row) => row.predicted !== row.expected);
  console.log(`\nMistakes (${mistakes.length}):`);
  mistakes.forEach((row) => console.log(`  [${row.language}] expected ${row.expected}, score ${row.score.toFixed(2)}: ${row.text}`));
}

function printSummaryByLanguage(rows) {
  const languages = [...new Set(rows.map((row) => row.language)), "all"];
  const table = languages.map((language) => summarize(language, rows.filter((row) => language === "all" || row.language === language)));
  console.table(table);
}

function summarize(language, rows) {
  const correct = rows.filter((row) => row.predicted === row.expected).length;
  const falsePositives = rows.filter((row) => row.expected === "neutral" && row.predicted === "toxic").length;
  const falseNegatives = rows.filter((row) => row.expected === "toxic" && row.predicted === "neutral").length;
  const averageMs = rows.reduce((total, row) => total + row.elapsedMs, 0) / rows.length;
  return {
    language,
    samples: rows.length,
    accuracy: `${((correct / rows.length) * 100).toFixed(0)}%`,
    wronglyHidden: falsePositives,
    missedToxic: falseNegatives,
    averageMs: averageMs.toFixed(1),
  };
}
