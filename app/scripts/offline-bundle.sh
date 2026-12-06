#!/usr/bin/env bash
# Packs the offline copy of temakart: the built app (npm run build --
# --offline), its embedding models, a small Python server that listens on
# this computer only, start files, a README and SHA-256 checksums, in one
# zip for a release. For secure environments with no internet (TSD,
# Educloud) and university-managed laptops.
#
#   npm run build -- --offline && scripts/offline-bundle.sh
set -euo pipefail
cd "$(dirname "$0")/.."

ID="$(node -e "const v = require('./dist/version.json'); if (!v.offline) { console.error('Build with --offline first.'); process.exit(1); } console.log(v.id)")"
NAME="temakart-offline-$ID"
OUT="bundle"
rm -rf "$OUT"
mkdir -p "$OUT/$NAME"
cp -R dist "$OUT/$NAME/app"
cp offline/serve.py offline/start-windows.bat offline/start-mac-linux.sh offline/README.txt "$OUT/$NAME/"
chmod +x "$OUT/$NAME/start-mac-linux.sh"
(cd "$OUT/$NAME" && find . -type f ! -name SHA256SUMS.txt | sort | sed 's|^\./||' | xargs sha256sum > SHA256SUMS.txt)
(cd "$OUT" && zip -qr -X "$NAME.zip" "$NAME")
(cd "$OUT" && sha256sum "$NAME.zip" > "$NAME.zip.sha256")
echo "$OUT/$NAME.zip"
