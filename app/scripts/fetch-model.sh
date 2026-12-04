#!/usr/bin/env bash
# Downloads the embedding model the app ships with and pins its exact bytes.
# Model: paraphrase-multilingual-MiniLM-L12-v2, int8 ONNX (Xenova's copy),
# chosen in the embedding spike (spikes/embedding/README.md).
#
# It comes from an npm package that carries an unmodified copy, because the
# cloud sandbox cannot reach Hugging Face. The checksums are the ones the
# spike pinned. Before using real data, compare them with Hugging Face.
set -euo pipefail

cd "$(dirname "$0")/.."
MODEL_ID="paraphrase-multilingual-MiniLM-L12-v2"
DEST="model-files/$MODEL_ID"
CONFIGS="../spikes/embedding/model-configs/$MODEL_ID"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

check_sum() {
  local actual
  actual="$(sha256sum "$1" | cut -d' ' -f1)"
  if [[ "$actual" != "$2" ]]; then
    echo "Checksum mismatch for $1" >&2
    exit 1
  fi
}

(cd "$TMP_DIR" && npm pack --silent @lemoncat7/dsh-partner-attention-model@1.0.0 > /dev/null && tar -xzf ./*.tgz)
check_sum "$TMP_DIR/package/model.onnx" 66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc
check_sum "$TMP_DIR/package/tokenizer.json" b60b6b43406a48bf3638526314f3d232d97058bc93472ff2de930d43686fa441

mkdir -p "$DEST/onnx"
cp "$TMP_DIR/package/model.onnx" "$DEST/onnx/model_quantized.onnx"
cp "$TMP_DIR/package/tokenizer.json" "$DEST/tokenizer.json"
cp "$CONFIGS"/*.json "$DEST/"
echo "Installed $DEST"
