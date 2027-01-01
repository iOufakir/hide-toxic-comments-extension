import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import * as esbuild from "esbuild";
import { MODEL_ID } from "../src/shared/config.ts";

const OUTPUT_DIRECTORY = "dist";
const MODEL_SOURCE = join("models", MODEL_ID);
const RUNTIME_SOURCE = join("node_modules", "onnxruntime-web", "dist");
const RUNTIME_FILES = ["ort-wasm-simd-threaded.asyncify.mjs", "ort-wasm-simd-threaded.asyncify.wasm"];
const STYLESHEETS = ["src/content/comment-guard.css", "src/content/sites/youtube-theme.css"];
const isWatchMode = process.argv.includes("--watch");

const sharedOptions = {
  bundle: true,
  platform: "browser",
  target: "chrome116",
  sourcemap: isWatchMode ? "inline" : false,
  minify: !isWatchMode,
  logLevel: "info",
};

const bundles = [
  { entryPoints: ["src/background/service-worker.ts"], outfile: "dist/background/service-worker.js", format: "esm" },
  { entryPoints: ["src/offscreen/offscreen.ts"], outfile: "dist/offscreen/offscreen.js", format: "esm" },
  { entryPoints: ["src/content/youtube.ts"], outfile: "dist/content/youtube.js", format: "iife" },
];

rmSync(OUTPUT_DIRECTORY, { recursive: true, force: true });
copyStaticFiles();
copyRuntimeFiles();
copyModel();

const contexts = await Promise.all(bundles.map((bundle) => esbuild.context({ ...sharedOptions, ...bundle })));
if (isWatchMode) {
  await Promise.all(contexts.map((context) => context.watch()));
} else {
  await Promise.all(contexts.map((context) => context.rebuild()));
  await Promise.all(contexts.map((context) => context.dispose()));
}

function copyStaticFiles() {
  cpSync("public", OUTPUT_DIRECTORY, { recursive: true });
  mkdirSync(join(OUTPUT_DIRECTORY, "content"), { recursive: true });
  STYLESHEETS.forEach((stylesheet) => cpSync(stylesheet, join(OUTPUT_DIRECTORY, "content", basename(stylesheet))));
}

function copyRuntimeFiles() {
  const runtimeOutput = join(OUTPUT_DIRECTORY, "runtime");
  mkdirSync(runtimeOutput, { recursive: true });
  RUNTIME_FILES.forEach((file) => cpSync(join(RUNTIME_SOURCE, file), join(runtimeOutput, file)));
}

function copyModel() {
  if (!existsSync(MODEL_SOURCE)) {
    console.warn(`Model not found in ${MODEL_SOURCE}. Run "npm run model:prepare" before loading the extension.`);
    return;
  }
  cpSync(MODEL_SOURCE, join(OUTPUT_DIRECTORY, "models", MODEL_ID), { recursive: true });
}
