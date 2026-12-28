#!/bin/bash
# Called with the absolute path of a fresh release directory.
set -euo pipefail
cd "$1"
wheel=deploy/websockets-16.0-py3-none-any.whl
echo "1637db62fad1dc833276dded54215f2c7fa46912301a24bd94d45d46a011ceec  $wheel" | sha256sum -c -
verify() {
    venv/bin/python -I -c 'from websockets.asyncio.server import serve, broadcast
from websockets.exceptions import ConnectionClosed
import websockets
assert websockets.__version__ == "16.0"'
}
install_offline() {
    /usr/bin/python3 -m venv --clear venv &&
        venv/bin/python -Im pip --isolated install --disable-pip-version-check \
            --no-index --no-cache-dir --find-links deploy -r requirements.txt &&
        verify
}
if ! install_offline; then
    echo "Repairing Python packages and retrying offline installation..." >&2
    apt-get install -y --reinstall python3-venv python3-pip python3-pip-whl || true
    if ! install_offline; then
        echo "Using the verified pure-Python wheel without pip." >&2
        /usr/bin/python3 -m venv --clear --without-pip venv
        # This specific wheel contains only purelib files, with no external dependencies.
        venv/bin/python -I -m zipfile -e "$wheel" "$(venv/bin/python -Ic 'import sysconfig; print(sysconfig.get_path("purelib"))')"
        verify
    fi
fi
