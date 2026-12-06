#!/bin/sh
# Starts temakart on this computer only. Needs Python 3.
cd "$(dirname "$0")" || exit 1
exec python3 serve.py "$@"
