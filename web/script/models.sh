#!/bin/sh
set -eu
for model in all-MiniLM-L6-v2 whisper-tiny.en; do
  files="config.json tokenizer.json tokenizer_config.json"
  if [ "$model" = whisper-tiny.en ]; then
    files="$files preprocessor_config.json generation_config.json onnx/encoder_model_quantized.onnx onnx/decoder_model_merged_quantized.onnx"
  else
    files="$files onnx/model_quantized.onnx"
  fi
  mkdir -p "models/$model/onnx"
  for f in $files; do
    curl --retry 2 -fsSL "https://huggingface.co/Xenova/$model/resolve/main/$f" -o "models/$model/$f" &
  done
  wait
  for f in $files; do test -s "models/$model/$f" || echo "Missing: $model/$f"; done
done
