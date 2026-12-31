# Peaceful Comments

A Chrome extension that hides toxic comments using an AI model that runs **entirely on your computer**. Comments are never sent to a server.

> **Status:** v2, Step 1 (experimental). YouTube only. Loaded as an unpacked extension; not yet published on the Chrome Web Store.

![A toxic YouTube comment replaced by "Hidden: may be offensive · Show"](docs/youtube-hidden-comment.png)

## How it works

```
YouTube page                      Extension background               Offscreen document
┌──────────────────────┐  message  ┌────────────────────┐  message  ┌───────────────────────────┐
│ content/youtube.ts   │ ────────▶ │ service-worker.ts  │ ────────▶ │ toxicity-classifier.ts    │
│ blur → check → hide  │ ◀──────── │ starts offscreen   │ ◀──────── │ transformers.js + ONNX    │
└──────────────────────┘  scores   └────────────────────┘  scores   │ (WebAssembly, on device)  │
                                                                     └───────────────────────────┘
```

1. New comments are **blurred immediately** so you never see toxic text before it is checked.
2. Only comments near the visible area are checked, a few at a time.
3. The model scores each comment. A score of **0.8 or higher** collapses the comment (text and attached images) into one line, **"Hidden: may be offensive · Show"**; anything lower is unblurred.
4. **Show** brings the full comment back.
5. If the model fails, comments are unblurred. The extension never hides everything because of an error.

**Model:** [`textdetox/bert-multilingual-toxicity-classifier`](https://huggingface.co/textdetox/bert-multilingual-toxicity-classifier), converted to ONNX and compressed to 8-bit (179 MB). It supports 14 languages, including English, French, Spanish, German and Arabic.

### How the extension uses the model

The model file is **data, not code**: about 178 million numbers learned during training. It cannot run by itself; an engine reads it and does the calculations. There is **no backend**. Everything below runs inside the user's Chrome, on their computer.

```
User scrolls YouTube   (does nothing special)
        │
        ▼
Our extension code      "Here's a comment, is it toxic?"
        │
        ▼
transformers.js         Library: turns text into tokens and calls the engine
        │
        ▼
ONNX Runtime            Engine (WebAssembly): does the calculations
        │                reading the numbers from ↓
        ▼
model_quantized.onnx    The model file: the learned numbers
        │
        ▼
Result: toxic 0.97 → our code hides the comment
```

If you know Java, it works like a database:

| Java + database | This extension |
|---|---|
| Your code | Our extension code |
| JDBC driver / Hibernate | **transformers.js** |
| Database engine (PostgreSQL) | **ONNX Runtime** |
| Data on disk | **The model file** |

## Getting started

Requirements: Node.js 22.18+ (scripts import TypeScript directly), Python 3.10+ (only to prepare the model), Chrome 116+.

```bash
npm install
npm run model:prepare   # downloads and converts the model into models/ (~1 min, needs ~2 GB temporary space)
npm run build           # creates dist/
```

Then in Chrome:
1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `dist/` folder.
3. Open any YouTube video and scroll to the comments.

After code changes, run `npm run build` again (or `npm run watch`) and click the reload icon on the extension card.

## Languages

The interface follows Chrome's language: **English**, **French** and **Arabic** (`public/_locales/`). To add one, copy `public/_locales/en/messages.json` into a new folder named with the language code and translate the `message` values. The model itself understands 14 languages regardless of the interface language.

## Scripts

| Command | What it does |
|---|---|
| `npm run build` | Bundles the extension into `dist/` (code, WebAssembly runtime and model) |
| `npm run watch` | Rebuilds the code on every change |
| `npm test` | Unit tests (Vitest + jsdom) |
| `npm run typecheck` | TypeScript checks |
| `npm run model:prepare` | Downloads, converts and compresses the model into `models/` |
| `npm run model:evaluate` | Scores `eval/samples.json` and prints accuracy per language |
| `npm run e2e:install` | One-time download of the Chromium used by the browser test |
| `npm run test:e2e` | Loads the extension in Chromium, opens a real YouTube video and checks that a toxic comment is hidden and can be revealed |

## Measured so far

On an Apple M1, in Chromium, with WebAssembly:

| Measure | Result |
|---|---|
| Model load (first comment) | ~0.9–2 s |
| Short comment | ~120 ms |
| Long comment (~80 tokens) | ~400 ms |
| One screen of YouTube comments | ~2 s including model load |
| Extension size | ~203 MB (179 MB is the model) |

Evaluation on the 26 samples in `eval/samples.json`: every toxic sample is caught. 5 harmless English comments would still be hidden (see limitations).

## Known limitations

- **False positives on internet slang.** "First rickroll of the year" scores 0.99 toxic. Raising the threshold cannot fix this; it needs fine-tuning on our own data (roadmap step 6).
- **Weak Arabic dialects.** The model's authors report an Arabic F1 of only 0.51. Moroccan Darija and Arabic written in Latin letters are likely worse.
- **The model is bundled with the extension.** That is fine for testing, but the store release needs a decision on downloading it at first run instead.
- **Desktop only.** Chrome on Android does not support extensions.
- **Images are not checked.** A comment is judged on its text only; attached images are hidden or shown together with it.

## Project structure

```
public/                  Copied to dist/ as is (manifest, icons, offscreen.html, translations)
  _locales/              Interface text in English, French and Arabic
src/
  background/            Service worker: creates the offscreen document and forwards requests
  offscreen/             Loads the model and scores comments (with a shared cache)
  content/               Runs on YouTube: finds, blurs, hides and reveals comments
    hidden-comment-notice  The "Hidden: may be offensive · Show" line
    sites/               One adapter (and theme colours) per website
  shared/                Settings and message types used everywhere
scripts/                 Build, model preparation and evaluation
eval/samples.json        Labelled comments used to measure the model
tests/                   Unit tests and the browser (e2e) test
models/                  Prepared model (generated, not committed)
dist/                    Built extension (generated, not committed)
```

## Roadmap

1. ✅ **Base:** on-device model, YouTube support, blur until checked
2. **Measure:** memory use, real Chrome (not only Chromium), WebGPU
3. **Test set:** 300–500 real labelled comments (English, French, Arabic, Darija)
4. **v1 release:** X/Twitter, sensitivity slider, popup counter, Chrome Web Store
5. **Feedback:** opt-in "wrong decision" reports
6. **Fine-tuning:** train on our own data to fix slang and Arabic dialects
7. **Swap:** use the fine-tuned model once it beats the current one on the test set

## Licence of the model

The model is released under **OpenRAIL++**. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for what that means for this project.
