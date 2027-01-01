# Peaceful Comments

<img src="docs/logo.svg" alt="Peaceful Comments logo" width="80" height="80">

A Chrome extension that hides toxic comments using an AI model that runs **entirely on your computer**. Comments are never sent to a server.

> **Status:** v2, Step 1 (experimental). YouTube only. Loaded as an unpacked extension; not yet published on the Chrome Web Store.

![A toxic YouTube comment replaced by "Hidden: may be offensive · Show"](docs/youtube-hidden-comment.png)

## How it works

```
YouTube page                      Extension background               Offscreen document
┌──────────────────────┐  message  ┌────────────────────┐  message  ┌───────────────────────────┐
│ content/youtube.ts   │ ────────▶ │ service-worker.ts  │ ────────▶ │ abuse-detector.ts         │
│ blur → check → hide  │ ◀──────── │ starts offscreen   │ ◀──────── │ transformers.js + ONNX    │
└──────────────────────┘ verdicts  └────────────────────┘ verdicts  │ (WebAssembly, on device)  │
                                                                     └───────────────────────────┘
```

1. New comments are **blurred immediately** so you never see toxic text before it is checked.
2. Only comments near the visible area are checked, a few at a time.
3. The model scores each comment for insult, threat and identity attack. A comment is hidden when its **insult**, **identity attack** or **threat** score is **≥ 0.5** (`ABUSE_THRESHOLDS` in `src/shared/config.ts`). It collapses (text and attached images) into one line, **"Hidden: may be offensive · Show"**; anything else is unblurred.
4. **Show** brings the full comment back.
5. If the model fails, comments are unblurred. The extension never hides everything because of an error.

The policy is to hide bad words, swearing, insults and threats towards individuals. Political criticism, harsh opinions about society and off-topic remarks stay visible. Swearing (the model's `obscene` score) is not hidden yet: the cutoff for mild words such as "hell", "damn" and "merde" is still to be decided. The general `toxicity` score is ignored because it also fires on political criticism. The model still makes mistakes in both directions; evaluation examples track them, and a model score is not a guarantee that a comment is abusive.

**Model:** [`Horizon-Labs/multilingual-toxicity-small`](https://huggingface.co/Horizon-Labs/multilingual-toxicity-small) (ModernBERT, based on `jhu-clsp/mmBERT-small`), used as published in its 8-bit ONNX version (268 MB model + 34 MB tokenizer). It gives separate scores for toxicity, severe toxicity, obscene, threat, insult, identity attack and sexual content, and is multilingual (English, French, Spanish and Arabic are tested here).

### How the extension uses the model

The model file is **data, not code**: about 141 million numbers learned during training. It cannot run by itself; an engine reads it and does the calculations. There is **no backend**. Everything below runs inside the user's Chrome, on their computer.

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
Result: insult 0.96 → our code hides the comment
```

If you know Java, it works like a database:

| Java + database | This extension |
|---|---|
| Your code | Our extension code |
| JDBC driver / Hibernate | **transformers.js** |
| Database engine (PostgreSQL) | **ONNX Runtime** |
| Data on disk | **The model file** |

## Getting started

Requirements: Node.js 22.18+ (scripts import TypeScript directly), `curl` and `shasum` (to prepare the model), Chrome 116+.

```bash
npm install
npm run model:prepare   # downloads the pinned model into models/ and checks its SHA-256 sums (~300 MB)
npm run build           # creates dist/
```

Then in Chrome:
1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `dist/` folder.
3. Open any YouTube video and scroll to the comments.

After code changes, run `npm run build` again (or `npm run watch`) and click the reload icon on the extension card.

## Languages

The interface follows Chrome's language: **English**, **French** and **Arabic** (`public/_locales/`). To add one, copy `public/_locales/en/messages.json` into a new folder named with the language code and translate the `message` values. The model is multilingual regardless of the interface language.

## Scripts

| Command | What it does |
|---|---|
| `npm run build` | Bundles the extension into `dist/` (code, WebAssembly runtime and model) |
| `npm run watch` | Rebuilds the code on every change |
| `npm test` | Unit tests (Vitest + jsdom) |
| `npm run typecheck` | TypeScript checks |
| `npm run model:prepare` | Downloads the pinned model revision into `models/` and verifies its checksums |
| `npm run model:evaluate` | Scores `tests/fixtures/samples.json` and prints accuracy per language |
| `npm run e2e:install` | One-time download of the Chromium used by the browser test |
| `npm run test:e2e` | Loads the extension in Chromium, opens a real YouTube video and checks that a toxic comment is hidden and can be revealed |

## Measured so far

On an Apple M1, in Chromium, with WebAssembly:

| Measure | Result |
|---|---|
| One screen of YouTube comments | ~1–1.7 s including model load |
| New comment after load | ~200 ms until hidden or shown |
| Extension size | ~318 MB (289 MB is the model and tokenizer) |

Evaluation on the 39 samples in [tests/fixtures/samples.json](tests/fixtures/samples.json): 85% accuracy and 74% precision. The model wrongly hides 5 of 24 neutral comments and catches 14 of 15 comments that should be hidden ("Holy shit this is actually insane" only because its insult score is 0.57). This small set includes known mistakes and is not representative of real-world comments.

On 759 real comments from 22 YouTube videos, 13 (1.7%) were hidden, roughly half of them real insults. A live check on 6 videos (politics, Gaza, Cuba, a debate, a podcast, Rick Astley) hid 22 of ~780 loaded comments (~3%). The previous model (`textdetox/bert-multilingual-toxicity-classifier`) hid 8% of 759 real comments, mostly political opinions, jokes and undirected profanity.

## Known limitations

- **Harsh opinions can be hidden as insults.** "We are becoming IDIOCRACY" scores 0.697 for insult. Raising only the insult cutoff to 0.7 keeps it visible but misses two French insults the current setting catches and still hides two neutral comments about violence. The scores overlap; fixing this needs fine-tuning on our policy (roadmap steps 3 and 6).
- **Swearing is not hidden yet.** The `obscene` score detects it ("fuck this game" 0.83, "Holy shit" 0.82, "Putain c'est incroyable" 0.61; political comments ≤ 0.01), but mild words are borderline ("What the hell is this" 0.50, "Merde alors" 0.45) and abbreviations are missed ("tf" 0.01).
- **Some threats are missed at any threshold** ("Watch your back, we know where you live", 0.02).
- **Weak Arabic.** "اسكت يا حمار يا تافه" scores only 0.42 insult. Moroccan Darija and Arabic written in Latin letters are likely worse.
- **The model is bundled with the extension.** That is fine for testing, but the store release needs a decision on downloading it at first run instead.
- **Desktop only.** Chrome on Android does not support extensions.
- **Images are not checked.** A comment is judged on its text only; attached images are hidden or shown together with it.

## Project structure

```
public/                  Copied to dist/ as is (manifest, icons, offscreen.html, translations)
  _locales/              Interface text in English, French and Arabic
src/
  background/            Service worker: creates the offscreen document and forwards requests
  offscreen/             Loads the model and decides which comments are abusive (with a shared cache)
  content/               Runs on YouTube: finds, blurs, hides and reveals comments
    hidden-comment-notice  The "Hidden: may be offensive · Show" line
    sites/               One adapter (and theme colours) per website
  shared/                Settings and message types used everywhere
scripts/                 Build, model preparation and evaluation
tests/                   Unit tests and the browser (e2e) test
  fixtures/samples.json  Labelled comments used to measure the model
models/                  Prepared model (generated, not committed)
dist/                    Built extension (generated, not committed)
```

Edit the logo in [docs/logo.svg](docs/logo.svg) and regenerate the Chrome icons with `rsvg-convert` (librsvg):

```bash
for size in 16 32 48 128; do
  rsvg-convert --width "$size" --height "$size" --output "public/images/icon-$size.png" docs/logo.svg || break
done
```

## Roadmap

1. ✅ **Base:** on-device model, YouTube support, blur until checked
2. **Measure:** memory use, real Chrome (not only Chromium), WebGPU
3. **Test set:** 300–500 real labelled comments (English, French, Arabic, Darija)
4. **v1 release:** X/Twitter, sensitivity slider, popup counter, Chrome Web Store
5. **Feedback:** opt-in "wrong decision" reports
6. **Fine-tuning:** train on our own data to fix harsh opinions, French insults and Arabic dialects
7. **Swap:** use the fine-tuned model once it beats the current one on the test set

## Licence of the model

The model is released under **Apache-2.0** (its base model under MIT). Its `LICENSE` and `NOTICE` files ship with the extension. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
