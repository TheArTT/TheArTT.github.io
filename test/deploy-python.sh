#!/usr/bin/env bash
# No network or root required. Stub APT so failed pip cannot modify the host.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -r deploy requirements.txt "$tmp"
printf '#!/bin/sh\necho repair >> "%s/attempts"\nexit 1\n' "$tmp" >"$tmp/apt-get"
chmod +x "$tmp/apt-get"
export PATH="$tmp:$PATH"
bash deploy/python.sh "$tmp"
[[ ! -e $tmp/attempts ]]
# A broken pip configuration can make even local installs fail.
echo 'not a config file' > "$tmp/bad.ini"
PIP_CONFIG_FILE="$tmp/bad.ini" bash deploy/python.sh "$tmp"
[[ -s $tmp/attempts && ! -e $tmp/venv/bin/pip ]]
"$tmp/venv/bin/python" -I -c 'from websockets.asyncio.server import serve'
echo corrupted >> "$tmp"/deploy/*.whl
if bash deploy/python.sh "$tmp"; then echo 'Accepted corrupt wheel' >&2; exit 1; fi
echo 'Offline install, pip recovery and checksum rejection passed'
