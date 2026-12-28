#!/usr/bin/env bash
# Exercise activation in a disposable tree with stubbed system services.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
sed '/^main "\$@"/d' install.sh >"$tmp/functions"
cp -r deploy "$tmp"
set +e
(
    source "$tmp/functions"
    base=$tmp
    unit=$tmp/hoptown.service
    site=$tmp/hoptown.conf
    host=example.com
    systemctl() { echo "$*" >>"$base/events"; }
    nginx() { return 0; }
    curl() { echo 'Hoptown room relay is reachable. <html data-hoptown-relay>'; }
    mkdir "$base/release.old"
    echo original >"$site"
    echo original >"$unit"
    ln -s "$base/release.old" "$base/current"
    previous=$base/release.old
    release=$base/release.new
    mkdir -p "$release/venv/bin"
    cp -r "$base/deploy" "$release"
    cp "$release/deploy/nginx.conf" "$release/site.conf"
    printf "#!/bin/sh\nexit 1\n" >"$release/venv/bin/python"
    chmod +x "$release/venv/bin/python"
    cd "$release"
    trap cleanup EXIT
    activate
) # expected failure
rc=$?
set -e
[[ $rc == 1 && $tmp/current -ef $tmp/release.old && ! -e $tmp/release.new ]]
grep -qx original "$tmp/hoptown.conf"
grep -qx original "$tmp/hoptown.service"
[[ $(grep -c '^restart hoptown' "$tmp/events") == 2 ]]
echo 'Failed activation restored the previous release, unit and site'
