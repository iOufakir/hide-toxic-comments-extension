# AGENTS.md

Guide for AI coding agents working on **Peaceful Comments**, a Manifest V3 Chrome extension that hides toxic comments with an on-device multilingual model. Read this before changing anything, and **update it whenever you learn something non-obvious** (see "Lessons learned").

## Commands

| Task | Command |
|---|---|
| Install | `npm install` |
| Prepare the model (once, needs Python 3.10+) | `npm run model:prepare` |
| Build into `dist/` | `npm run build` |
| Unit tests | `npm test` |
| Typecheck | `npm run typecheck` |
| Model accuracy per language | `npm run model:evaluate` |
| Real browser test on YouTube | `npm run e2e:install` once, then `npm run test:e2e` (add `-- --headed` to watch) |

## Verification before finishing a change

1. `npm run typecheck && npm test`
2. If the model, threshold or text handling changed: `npm run model:evaluate` and compare with the numbers in README.md.
3. If anything in `src/`, `public/` or `scripts/build.mjs` changed: `npm run test:e2e`. Look at `test-results/youtube-hidden-comment.png`.
4. Re-read every file you touched, plus the files that import it.

## Architecture

- `src/content/` runs in the web page. `CommentModerator` is site-independent: it finds comments through a `SiteAdapter`, blurs them (`data-peaceful-state="pending"`), checks only comments near the viewport, then sets `safe`, `hidden`, `revealed` or `failed`.
- `src/content/sites/` has one adapter per website. Adding a site means a new adapter, a new entry file (like `youtube.ts`), a bundle in `scripts/build.mjs` and a `content_scripts` entry in `public/manifest.json`.
- `src/background/service-worker.ts` only creates the offscreen document and forwards `classify-comments` requests.
- `src/offscreen/` hosts the model (`transformers.js` + `onnxruntime-web`, WebAssembly). It lives longer than the service worker, so the 179 MB model is not reloaded constantly. The score cache is shared by all tabs.
- `src/shared/config.ts` is the single source of truth for model id, threshold and limits. Scripts import it directly (`../src/shared/config.ts`, Node type stripping).
- There is **no backend**. The model ships inside the extension and runs on the user's machine. Chrome only executes the extension; the Chrome Web Store only hosts the download.

## Model pipeline

```
Hugging Face model → npm run model:prepare → models/<MODEL_ID>/ → npm run build → dist/models/<MODEL_ID>/
```

- `models/` is the prepared model (ONNX, int8, label names added). Generated once, gitignored (179 MB, over GitHub's file limit).
- `dist/` is wiped and rebuilt on every build; the model is copied into it from `models/`.
- Git stores the recipe (`scripts/prepare-model.sh`), never the model files.
- Swapping the model must not require extension code changes: only `SOURCE_MODEL` in `prepare-model.sh` and, if the id changes, `MODEL_ID` in `src/shared/config.ts`.

## Fine-tuning plan (roadmap step 6)

The model is a standard `BertForSequenceClassification` with public weights, so it can be fine-tuned by continuing training from `textdetox/bert-multilingual-toxicity-classifier` with Hugging Face `Trainer`.

Goal: fix known weaknesses (internet slang such as "rickroll", Moroccan Darija, Arabic in Latin letters) without getting worse elsewhere.

Steps:
1. Collect real comments, prioritising the kinds the model gets wrong.
2. Label each one `toxic` or `neutral` by hand. Data quality matters more than training settings.
3. Split into train and test sets. The test set (`eval/samples.json` is its seed) must never be used for training and should come from many videos and topics.
4. Train from the textdetox checkpoint, most likely on a rented GPU. Training on an Apple M1 is untested.
5. Compare with `npm run model:evaluate` on the test set. Keep the new model only if it hides fewer harmless comments and catches at least as many toxic ones in every language.
6. Point `SOURCE_MODEL` in `scripts/prepare-model.sh` at the fine-tuned checkpoint (local path or Hugging Face id), run `npm run model:prepare`, then `npm run build` and `npm run test:e2e`.

Rules:
- Mix general examples in all supported languages into the training data, otherwise the model forgets what it knew (catastrophic forgetting).
- Very small datasets get memorised. Expect at least a few hundred labelled examples per weakness (an estimate, to be measured).
- The fine-tuned model is a derivative and stays under **OpenRAIL++**; keep `THIRD_PARTY_NOTICES.md` up to date.
- Prerequisites are roadmap step 3 (test set) and step 5 (user feedback), because they produce the labelled data.

## Code conventions

- **No code comments.** Write self-explanatory code: clear names, named constants instead of inline selectors or magic values, small private methods.
- Keep functions small and single-purpose. Prefer composition over duplication.
- Tests use **Given / When / Then** sections and assert behaviour, not implementation details.
- TypeScript strict mode. Content scripts must stay free of Node APIs.
- Do not add libraries unless necessary. The build is plain esbuild on purpose.

## Lessons learned

Add an entry whenever something surprised you or cost time. Newest first. Format: `YYYY-MM-DD: lesson (evidence)`.

- 2026-12-31: The model gives very high toxic scores to harmless internet slang ("First rickroll of the year" = 0.99). Threshold changes cannot fix this; it is a fine-tuning problem. Real toxic samples score ≥ 0.957, so the threshold is 0.8 (`npm run model:evaluate`).
- 2026-12-31: Score comments **one at a time**. Batching pads every comment to the longest one: 16 mixed comments took 6.4 s batched versus ~3.1 s one by one (measured in Chromium).
- 2026-12-31: 4 WebAssembly threads gave no speed-up (121 ms vs 122 ms per comment). Whether cross-origin isolation was actually active in that test was not confirmed; recheck before trying threads again.
- 2026-12-31: `transformers.js` v4 with `onnxruntime-web` 1.31 loads only `ort-wasm-simd-threaded.asyncify.{mjs,wasm}`. The build copies only those (other variants waste 62 MB). By default it downloads them from a CDN, which the Chrome Web Store forbids, so `wasmPaths` must point to the extension.
- 2026-12-31: Extension pages need `'wasm-unsafe-eval'` in the manifest CSP for WebAssembly.
- 2026-12-31: Content scripts cannot be ES modules; they are bundled as IIFE. The service worker and offscreen page are ESM.
- 2026-12-31: YouTube comments are `ytd-comment-view-model` (older layout: `ytd-comment-renderer`) and the text is `#content-text`. YouTube reuses comment elements, so the moderator re-checks a comment when its text changes.
- 2026-12-31: Branded Chrome ignores `--load-extension`; the e2e test uses Playwright's Chromium (`channel: "chromium"`). Playwright does not report network requests made by the offscreen document.
- 2026-12-31: Node evaluation uses the native ONNX runtime (~6 ms per comment). Browser speed (~120 ms) must be measured in Chromium, not inferred from Node.

## Open questions

- Memory use of the offscreen document in real Chrome.
- WebGPU: int8 models use `MatMulInteger`, which the WebGPU backend may not run; an fp16 export would be needed.
- Store release: bundle the 179 MB model or download it on first run.
