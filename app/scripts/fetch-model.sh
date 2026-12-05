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

# The Norwegian model (story H7): NB-SBERT v2 base, our own 8-bit browser
# copy of the National Library of Norway's model (Apache-2.0, format
# changed). It was made and checked in the spike (spikes/nb-sbert-onnx,
# workflow run 47362895701) and kept as a release of this repository
# (.github/workflows/nb-sbert-release.yml). Every file is checked here.
NB_ID="nb-sbert-v2-base"
NB_DEST="model-files/$NB_ID"
NB_RELEASE="https://github.com/enanae/temakart/releases/download/nb-sbert-v2-base-onnx-1"
NB_SUMS=(
  "onnx/model_quantized.onnx model_quantized.onnx 1bdb55d2dc71163641b98f58c76cee46e71363ed053600342967d4e57d61e1a4"
  "tokenizer.json tokenizer.json a4a4fa4b10a2a40361529954532f10257fda53cb22177554a862bcc661b7e4d8"
  "tokenizer_config.json tokenizer_config.json 4a302bb545943c2d8b39c9f4709c72e4b815a517cb76c2fcbdf429161df216fe"
  "config.json config.json 9ab917cc50bb37662e528be11515bb1b1c6f00af5c8f34969eb89d506f043287"
  "SOURCE.txt SOURCE.txt 0298dfd618567645ee9921e0a16cd4b85ae6cb03576c88c45d4d71d3bc529b41"
)

# Downloads one release file. Where github.com's download host is blocked
# (some sandboxes), the GitHub command line tool can fetch it instead.
fetch_release_file() {
  if curl -fsSL --retry 3 -o "$2" "$NB_RELEASE/$1"; then return 0; fi
  command -v gh > /dev/null || return 1
  local id
  id="$(gh api repos/enanae/temakart/releases/tags/nb-sbert-v2-base-onnx-1 --jq ".assets[] | select(.name == \"$1\") | .id")" || return 1
  gh api -H "Accept: application/octet-stream" "repos/enanae/temakart/releases/assets/$id" > "$2"
}

mkdir -p "$NB_DEST/onnx"
for entry in "${NB_SUMS[@]}"; do
  read -r target asset sum <<< "$entry"
  if [[ -f "$NB_DEST/$target" ]] && [[ "$(sha256sum "$NB_DEST/$target" | cut -d' ' -f1)" == "$sum" ]]; then continue; fi
  if ! fetch_release_file "$asset" "$TMP_DIR/$asset"; then
    if [[ -n "${CI:-}" ]]; then echo "Could not download $asset" >&2; exit 1; fi
    echo "Could not download $asset, so this build will not offer $NB_ID" >&2
    rm -rf "$NB_DEST"
    exit 0
  fi
  check_sum "$TMP_DIR/$asset" "$sum"
  cp "$TMP_DIR/$asset" "$NB_DEST/$target"
done
echo "Installed $NB_DEST"
