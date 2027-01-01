# Third-party notices

## Horizon-Labs/multilingual-toxicity-small

- Source: https://huggingface.co/Horizon-Labs/multilingual-toxicity-small (revision `2e6aef102fa920269f578611c9259c9b0335d383`)
- Authors: Horizon Labs
- Licence: Apache-2.0
- Base model: [`jhu-clsp/mmBERT-small`](https://huggingface.co/jhu-clsp/mmBERT-small), MIT, copyright the mmBERT authors (Johns Hopkins University CLSP). The weights and tokenizer derive from it.

**Modifications made by this project:** none. `scripts/prepare-model.sh` downloads the published ONNX model and tokenizer files and verifies them against the published `SHA256SUMS`.

**Obligations:** the model's `LICENSE` (Apache-2.0) and `NOTICE` (which includes the mmBERT MIT notice) are copied into `dist/models/horizon-multilingual-toxicity-small/` and must ship with every distributed build. Keep this attribution.

A fine-tuned version made by this project is a derivative: it may be distributed under Apache-2.0, must keep both notices and must state that the files were changed.

## Runtime libraries

- `@huggingface/transformers`: Apache-2.0
- `onnxruntime-web`: MIT

## Icons

- "Visibility off" icon in `src/content/hidden-comment-notice.ts`: Material Icons by Google, Apache-2.0 (https://github.com/google/material-design-icons)
