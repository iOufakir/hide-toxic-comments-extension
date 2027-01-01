import { readFileSync } from "node:fs";
import { env, pipeline } from "@huggingface/transformers";
import { isAbusive } from "../src/shared/abuse-verdict.ts";
import { ABUSE_THRESHOLDS, MODEL_DTYPE, MODEL_ID } from "../src/shared/config.ts";

const SAMPLES_PATH = process.argv[2] ?? "tests/fixtures/samples.json";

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
  const predicted = isAbusive(labelScores) ? "toxic" : "neutral";
  results.push({ ...sample, abuseScores: abuseScoresOf(labelScores), predicted, elapsedMs });
}

printMistakes(results);
printSummaryByLanguage(results);

function printMistakes(rows) {
  const mistakes = rows.filter((row) => row.predicted !== row.expected);
  console.log(`\nMistakes (${mistakes.length}):`);
  mistakes.forEach((row) => console.log(`  [${row.language}] expected ${row.expected}, ${row.abuseScores}: ${row.text}`));
}

function abuseScoresOf(labelScores) {
  return labelScores
    .filter(({ label }) => label in ABUSE_THRESHOLDS)
    .map(({ label, score }) => `${label} ${score.toFixed(2)}`)
    .join(", ");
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
  const truePositives = rows.filter((row) => row.expected === "toxic" && row.predicted === "toxic").length;
  const predictedToxic = truePositives + falsePositives;
  const averageMs = rows.reduce((total, row) => total + row.elapsedMs, 0) / rows.length;
  return {
    language,
    samples: rows.length,
    accuracy: `${((correct / rows.length) * 100).toFixed(0)}%`,
    precision: predictedToxic === 0 ? "n/a" : `${((truePositives / predictedToxic) * 100).toFixed(0)}%`,
    wronglyHidden: falsePositives,
    missedToxic: falseNegatives,
    averageMs: averageMs.toFixed(1),
  };
}
