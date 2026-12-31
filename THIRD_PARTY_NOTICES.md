# Third-party notices

## textdetox/bert-multilingual-toxicity-classifier

- Source: https://huggingface.co/textdetox/bert-multilingual-toxicity-classifier
- Authors: the TextDetox team
- Licence: OpenRAIL++, as declared on the model card (`license: openrail++`)

**Modifications made by this project** (`scripts/prepare-model.sh`):
- Converted from PyTorch to ONNX (opset 18).
- Compressed weights to 8-bit (dynamic int8 quantization).
- Added label names (`0 = neutral`, `1 = toxic`) to `config.json`.

**Obligations before public distribution** (Chrome Web Store release):
- Include a full copy of the OpenRAIL++ licence with the extension.
- Add the licence's use restrictions to the extension's terms of use and tell users the model is covered by them.
- Keep this notice and the authors' attribution.

The use restrictions forbid, among other things, using the model to harass, defame, discriminate against or profile people. Hiding comments from the user's own view is allowed. Do not build features that score, label or publish lists of specific users.

## Runtime libraries

- `@huggingface/transformers`: Apache-2.0
- `onnxruntime-web`: MIT

## Icons

- "Visibility off" icon in `src/content/hidden-comment-notice.ts`: Material Icons by Google, Apache-2.0 (https://github.com/google/material-design-icons)
