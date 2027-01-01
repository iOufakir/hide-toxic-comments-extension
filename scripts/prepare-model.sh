#!/usr/bin/env bash
set -euo pipefail

readonly SOURCE_MODEL="Horizon-Labs/multilingual-toxicity-small"
readonly SOURCE_REVISION="2e6aef102fa920269f578611c9259c9b0335d383"
readonly MODEL_ID="horizon-multilingual-toxicity-small"
readonly OUTPUT_DIRECTORY="models/${MODEL_ID}"
readonly DOWNLOAD_DIRECTORY="$(mktemp -d)"
readonly MODEL_FILES=(
  "config.json"
  "tokenizer.json"
  "tokenizer_config.json"
  "special_tokens_map.json"
  "onnx/model_quantized.onnx"
  "LICENSE"
  "NOTICE"
  "SHA256SUMS"
)
trap 'rm -rf "${DOWNLOAD_DIRECTORY}"' EXIT

download_model_files() {
  for file in "${MODEL_FILES[@]}"; do
    curl --fail --location --silent --show-error --create-dirs \
      --output "${DOWNLOAD_DIRECTORY}/${file}" \
      "https://huggingface.co/${SOURCE_MODEL}/resolve/${SOURCE_REVISION}/${file}"
  done
}

verify_checksums() {
  (cd "${DOWNLOAD_DIRECTORY}" && grep -E " (config|tokenizer|tokenizer_config|special_tokens_map)\.json$| onnx/model_quantized\.onnx$" SHA256SUMS | shasum -a 256 --check --quiet)
}

install_model() {
  rm -rf "${OUTPUT_DIRECTORY}" "${DOWNLOAD_DIRECTORY}/SHA256SUMS"
  mkdir -p "$(dirname "${OUTPUT_DIRECTORY}")"
  mv "${DOWNLOAD_DIRECTORY}" "${OUTPUT_DIRECTORY}"
  chmod -R u=rwX,go=rX "${OUTPUT_DIRECTORY}"
}

download_model_files
verify_checksums
install_model
echo "Model ready in ${OUTPUT_DIRECTORY}"
