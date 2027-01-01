# AGENTS.md

Guide for AI coding agents working on **Peaceful Comments**, a Manifest V3 Chrome extension that hides toxic comments with an on-device multilingual model. Read this before changing anything, and **update it whenever you learn something non-obvious** (see "Lessons learned").

## Commands

| Task | Command |
|---|---|
| Install | `npm install` |
| Prepare the model (once, needs `curl` and `shasum`) | `npm run model:prepare` |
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

- `src/content/` runs in the web page. `CommentModerator` is site-independent: it finds comments through a `SiteAdapter`, blurs their content area (`data-peaceful-state="pending"`), checks only comments near the viewport, then sets `safe`, `hidden`, `revealed` or `failed`. `hidden` collapses the whole content area (text and attachments) and inserts the notice from `hidden-comment-notice.ts`.
- `src/content/sites/` has one adapter per website: `findCommentText` (what the model reads) and `findCommentContent` (what gets blurred or hidden), plus a theme stylesheet that sets `--peaceful-text-color`. Adding a site means a new adapter, a theme CSS, a new entry file (like `youtube.ts`), entries in `scripts/build.mjs` (bundle and `STYLESHEETS`) and a `content_scripts` entry in `public/manifest.json`.
- User-facing text lives in `public/_locales/{en,fr,ar}/messages.json` and is read with `chrome.i18n.getMessage` (`src/content/notice-labels.ts`). Never hard-code interface text; add the key to every locale.
- `src/background/service-worker.ts` only creates the offscreen document and forwards `classify-comments` requests.
- `src/offscreen/` hosts the model (`transformers.js` + `onnxruntime-web`, WebAssembly). It lives longer than the service worker, so the ~300 MB model is not reloaded constantly. `AbuseDetector` turns the insult, threat and identity_attack scores into a yes/no verdict (`src/shared/abuse-verdict.ts`), and the verdict cache is shared by all tabs.
- `src/shared/config.ts` is the single source of truth for model id, per-label `ABUSE_THRESHOLDS` and limits. Scripts import it directly (`../src/shared/config.ts`, Node type stripping); imports between shared TS files keep the `.ts` extension so Node can load them.
- There is **no backend**. The model ships inside the extension and runs on the user's machine. Chrome only executes the extension; the Chrome Web Store only hosts the download.

## Model pipeline

```
Hugging Face model → npm run model:prepare → models/<MODEL_ID>/ → npm run build → dist/models/<MODEL_ID>/
```

- `models/` is the prepared model: the published ONNX (embeddings quantized to int8), tokenizer, `LICENSE` and `NOTICE`, pinned to one Hugging Face revision and checked against its `SHA256SUMS`. Generated once, gitignored (~300 MB, over GitHub's file limit).
- `dist/` is wiped and rebuilt on every build; the model is copied into it from `models/`.
- Git stores the recipe (`scripts/prepare-model.sh`), never the model files.
- Swapping the model must not require extension code changes: only `SOURCE_MODEL`/`SOURCE_REVISION`/`MODEL_ID` in `prepare-model.sh`, `MODEL_ID` in `src/shared/config.ts` and, if its labels differ, `ABUSE_THRESHOLDS`.

## Fine-tuning plan (roadmap step 6)

The model is a ModernBERT multi-label classifier (`Horizon-Labs/multilingual-toxicity-small`) with public weights, so it can be fine-tuned by continuing training from it with Hugging Face `Trainer`, then exported to ONNX.

Goal: hide bad words, swearing, insults and threats towards individuals while keeping political criticism and harsh opinions visible. Fix known weaknesses (harsh opinions and violent news talk scored as insults or threats, swearing abbreviations such as "tf", Arabic, Moroccan Darija, Arabic in Latin letters) without getting worse elsewhere.

Steps:
1. Collect real comments, prioritising the kinds the model gets wrong.
2. Label each one `toxic` (bad words, swearing, insults or threats) or `neutral` (including political criticism and harsh opinions) by hand. Data quality matters more than training settings.
3. Split into train and test sets. The test set (`tests/fixtures/samples.json` is its seed) must never be used for training and should come from many videos and topics.
4. Train from the Horizon checkpoint, most likely on a rented GPU. Training on an Apple M1 is untested.
5. Compare with `npm run model:evaluate` on the test set. Keep the new model only if it hides fewer harmless comments and catches at least as many toxic ones in every language.
6. Publish the fine-tuned ONNX files with a `SHA256SUMS`, point `SOURCE_MODEL`/`SOURCE_REVISION` in `scripts/prepare-model.sh` at them, run `npm run model:prepare`, then `npm run build` and `npm run test:e2e`.

Rules:
- Mix general examples in all supported languages into the training data, otherwise the model forgets what it knew (catastrophic forgetting).
- Very small datasets get memorised. Expect at least a few hundred labelled examples per weakness (an estimate, to be measured).
- The fine-tuned model is a derivative of Apache-2.0 (Horizon) and MIT (mmBERT) work: keep both notices, state the changes, and keep `THIRD_PARTY_NOTICES.md` up to date.
- Prerequisites are roadmap step 3 (test set) and step 5 (user feedback), because they produce the labelled data.

## Code conventions

- **No code comments.** Write self-explanatory code: clear names, named constants instead of inline selectors or magic values, small private methods.
- Keep functions small and single-purpose. Prefer composition over duplication.
- Tests use **Given / When / Then** sections and assert behaviour, not implementation details.
- TypeScript strict mode. Content scripts must stay free of Node APIs.
- Do not add libraries unless necessary. The build is plain esbuild on purpose.

## Lessons learned

Add an entry whenever something surprised you or cost time. Newest first. Format: `YYYY-MM-DD: lesson (evidence)`.

- 2026-12-31: Policy confirmed by the user: "hide bad words, swearing, insults and threats towards individuals"; political criticism and harsh opinions stay visible. Swearing is to be hidden even when it is not aimed at anyone (an earlier agent got this wrong). Horizon's `obscene` score fits swearing ("fuck this game" 0.83, "Damn this song slaps" 0.86, "Holy shit" 0.82, "Putain c'est incroyable" 0.61; political comments ≤ 0.01), but mild words are borderline ("What the hell is this" 0.50, "Merde alors" 0.45) and abbreviations are missed ("tf" 0.01). `obscene` is not in `ABUSE_THRESHOLDS` yet because the user has not chosen whether mild words are hidden (cutoff ~0.45) or only strong swearing (~0.6); ask before adding it.
- 2026-12-31: Broad social criticism can score above direct abuse: Horizon scores "We are becoming IDIOCRACY" 0.697 for insult, above two French insults (0.511 and 0.559). On the 39-example seed set, raising only the insult cutoff to 0.7 leaves this comment visible but misses both French insults and still hides two neutral comments. No combination of these three label cutoffs eliminates all false positives on this set while preserving both insults.
- 2026-12-31: Switched to Horizon with insult, identity_attack and threat all at 0.5 (toxicity and obscene ignored), as the user approved. Stricter per-label limits were measured but not adopted: insult 0.6 and threat 0.7 cut the live 6-video check from 22 to 8 hidden of ~780, but missed the French insults "Ferme ta gueule connard" (0.51) and "T'es vraiment un abruti" (0.56). At 0.5, undirected profanity ("Holy shit" 0.51–0.57, "Damn this song slaps" 0.52) and violent news talk (threat 0.57–0.58) are hidden; real threats score 0.74–0.96 in en/fr/es/ar. No threshold separates these, which is fine-tuning work; do not change thresholds without asking the user. Some threats score near 0 whatever the threshold ("Watch your back, we know where you live" 0.02, "Tu mérites de crever" 0.03).
- 2026-12-31: Balanced benchmarks hide the real problem. On 759 real comments scraped from 22 YouTube videos (politics, Gaza, Cuba, abortion debate, football, Minecraft, music, cooking, French and Arabic news), the textdetox model at 0.8 hid 61 comments (8%), of which only about 6 were personal abuse; the rest were political opinions, undirected profanity ("Holy shit this is insane"), rickroll jokes and gaming chat. Its 5 highest scores (≥ 0.99) were all harmless, so no threshold fixes it. On the same comments, `Horizon-Labs/multilingual-toxicity-small` with max(insult, threat, identity_attack) ≥ 0.5 hid 13 (1.7%), about half of them real insults, and caught as many of the real insults as the textdetox model. It still flags undirected profanity (~0.52–0.57 insult). Real YouTube comments contain very little strong abuse, so false-positive rate on real pages matters more than balanced precision.
- 2026-12-31: The general toxicity model mistakes political criticism (score 0.919) and an off-topic Bitcoin comment (0.988) for toxic. Raising the threshold to 0.99 removes current false positives but misses 2 of 8 known toxic samples (scores 0.9797 and 0.9574), so threshold tuning trades away abuse detection; evaluation tracks precision and these neutral cases. The false positives are not caused by int8 quantization: the original fp32 model scores them the same or higher (political criticism 0.987, Bitcoin 0.997, villain 0.982), so the model's idea of "toxic" differs from ours.
- 2026-12-31: `Horizon-Labs/multilingual-toxicity-small` exposes separate insult and threat scores and correctly leaves the political and Bitcoin examples visible, but it is not a safe drop-in. On the 28 project examples, insult/threat/identity at 0.7 had 0 false positives but missed a known Arabic insult; at 0.3 it caught all 8 insults but falsely flagged 2 harmless examples. On a deterministic 4,000-item balanced TextDetox sample, the same labels at 0.5 had 92.9% precision but only 46.6% recall (Arabic: 77.8% precision, 23.8% recall). This public corpus is not an independent head-to-head because the textdetox model was trained on it. The candidate's quantized ONNX is 268 MB plus a 34 MB tokenizer, so the switch was only made after the real-comment check above.
- 2026-12-31: YouTube no longer exposes `--yt-spec-*` colour variables, and comment text colour is set on the text element, not its parent, so `color: inherit` gave black text in dark mode. Theme colours are set per site (`youtube-theme.css`, switching on `html[dark]`; measured #0f0f0f light, #f1f1f1 dark).
- 2026-12-31: YouTube comments can carry image attachments (`ytw-comment-image-attachment-view-model`) next to `#content-text` inside `#expander`. Hide `#expander`, not only the text, or the image stays visible.
- 2026-12-31: Headless Chromium on macOS ignores `--lang`, so `chrome.i18n` stays English. To check another locale, test a copy of `dist/` that keeps only that `_locales` folder and sets it as `default_locale`. Force YouTube dark mode with the cookie `PREF=f6=400`.
- 2026-12-31: Hidden comments use `display: none`, so Playwright `waitForSelector` must use `state: "attached"` when it can match a hidden comment. YouTube sometimes does not load comments in headless mode; the e2e test reloads up to 3 times.
- 2026-12-31: The textdetox model gave very high toxic scores to harmless internet slang ("First rickroll of the year" = 0.99). Threshold changes cannot fix this; it is a fine-tuning problem. Real toxic samples scored ≥ 0.957, so its threshold was 0.8 (textdetox model, since replaced).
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
- WebGPU: the Horizon ONNX quantizes only embeddings (no `MatMulInteger` expected), so WebGPU may work; untested.
- Store release: bundle the ~300 MB model or download it on first run.
