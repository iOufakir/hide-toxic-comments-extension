#!/usr/bin/env bash
set -euo pipefail

readonly SOURCE_MODEL="textdetox/bert-multilingual-toxicity-classifier"
readonly MODEL_ID="textdetox-bert-multilingual-toxicity"
readonly ONNX_OPSET="18"
readonly VENV_DIRECTORY=".model-venv"
readonly OUTPUT_DIRECTORY="models/${MODEL_ID}"
readonly EXPORT_DIRECTORY="$(mktemp -d)"
trap 'rm -rf "${EXPORT_DIRECTORY}"' EXIT

create_python_environment() {
  if [[ ! -d "${VENV_DIRECTORY}" ]]; then
    python3 -m venv "${VENV_DIRECTORY}"
  fi
  "${VENV_DIRECTORY}/bin/pip" install --quiet --upgrade pip
  "${VENV_DIRECTORY}/bin/pip" install --quiet "optimum-onnx[onnxruntime]"
}

export_to_onnx() {
  "${VENV_DIRECTORY}/bin/optimum-cli" export onnx \
    --model "${SOURCE_MODEL}" \
    --task text-classification \
    --opset "${ONNX_OPSET}" \
    "${EXPORT_DIRECTORY}"
}

quantize_and_package() {
  "${VENV_DIRECTORY}/bin/python" - "${EXPORT_DIRECTORY}" "${OUTPUT_DIRECTORY}" <<'PYTHON'
import json
import shutil
import sys
from pathlib import Path

from onnxruntime.quantization import QuantType, quantize_dynamic

export_directory, output_directory = Path(sys.argv[1]), Path(sys.argv[2])
model_files = ["config.json", "tokenizer.json", "tokenizer_config.json", "special_tokens_map.json", "vocab.txt"]
labels = {"0": "neutral", "1": "toxic"}

shutil.rmtree(output_directory, ignore_errors=True)
(output_directory / "onnx").mkdir(parents=True)
for file in model_files:
    shutil.copy(export_directory / file, output_directory / file)

config_path = output_directory / "config.json"
config = json.loads(config_path.read_text())
config["id2label"] = labels
config["label2id"] = {label: int(index) for index, label in labels.items()}
config_path.write_text(json.dumps(config, indent=2))

quantize_dynamic(
    export_directory / "model.onnx",
    output_directory / "onnx" / "model_quantized.onnx",
    weight_type=QuantType.QInt8,
)
PYTHON
}

create_python_environment
export_to_onnx
quantize_and_package
echo "Model ready in ${OUTPUT_DIRECTORY}"
