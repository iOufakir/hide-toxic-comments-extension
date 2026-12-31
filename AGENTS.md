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
