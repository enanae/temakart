#!/usr/bin/env bash
# Downloads the two candidate embedding models into ./models/ and pins their
# exact bytes with SHA-256 checksums.
#
# Why npm and not Hugging Face? The cloud sandbox this spike ran in blocks
# huggingface.co, but allows the npm registry. Two npm packages state that
# they carry unmodified copies of Xenova's int8 ONNX files:
#   - Xenova/multilingual-e5-small, onnx/model_quantized.onnx
#   - Xenova/paraphrase-multilingual-MiniLM-L12-v2 (revision 2c4055b1),
#     onnx/model_quantized.onnx
# We could not compare against Hugging Face from the sandbox. Before the
# real app ships a model, download it from Hugging Face and check that the
# sums below match.
#
# In the real app the model files would be served from our own host, next to
# the app, so the browser never needs to talk to anyone else.
set -euo pipefail

cd "$(dirname "$0")/.."
MODELS_DIR="models"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

fetch_package() {
  local package="$1" target="$2"
  echo "Fetching $package"
  (cd "$TMP_DIR" && npm pack --silent "$package" > /dev/null)
  mkdir -p "$TMP_DIR/$target"
  tar -xzf "$TMP_DIR"/*.tgz -C "$TMP_DIR/$target"
  rm "$TMP_DIR"/*.tgz
}

check_sum() {
  local file="$1" expected="$2"
  local actual
  actual="$(sha256sum "$file" | cut -d' ' -f1)"
  if [[ "$actual" != "$expected" ]]; then
    echo "Checksum mismatch for $file" >&2
    exit 1
  fi
}

install_model() {
  local name="$1" source_dir="$2" onnx_file="$3" onnx_sum="$4" tok_sum="$5"
  local dest="$MODELS_DIR/$name"
  mkdir -p "$dest/onnx"
  check_sum "$source_dir/$onnx_file" "$onnx_sum"
  check_sum "$source_dir/tokenizer.json" "$tok_sum"
  cp "$source_dir/$onnx_file" "$dest/onnx/model_quantized.onnx"
  cp "$source_dir/tokenizer.json" "$dest/tokenizer.json"
  cp "model-configs/$name/"*.json "$dest/"
  echo "Installed $dest"
}

fetch_package dsh-plugin-discover-model@0.1.0 e5
install_model multilingual-e5-small "$TMP_DIR/e5/package" model_quantized.onnx \
  f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193 \
  0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39

fetch_package @lemoncat7/dsh-partner-attention-model@1.0.0 minilm
install_model paraphrase-multilingual-MiniLM-L12-v2 "$TMP_DIR/minilm/package" model.onnx \
  66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc \
  b60b6b43406a48bf3638526314f3d232d97058bc93472ff2de930d43686fa441
