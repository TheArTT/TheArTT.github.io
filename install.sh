#!/usr/bin/env bash
# Keep execution inside a function so a truncated download cannot start installation.
set -Eeuo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
export DEBIAN_FRONTEND=noninteractive
umask 022
base=/opt/hoptown
site=/etc/nginx/conf.d/hoptown.conf
unit=/etc/systemd/system/hoptown.service
previous=
release=
switching=no
restart=no

fail() { echo "Hoptown: $*" >&2; exit 1; }

cleanup() {
    local rc=$?
    trap - EXIT
    set +e
    if [[ $rc != 0 ]]; then
        echo "Hoptown installation failed. Check the errors above." >&2
        if [[ -n $release && -f $release/old-site && $switching == no ]]; then
            cp "$release/old-site" "$site"
            nginx -t && systemctl reload nginx
        fi
        if [[ $switching == yes ]]; then
            echo "Restoring previous configuration..." >&2
            cp "$release/old-site" "$site"
            if [[ -n $previous ]]; then
                ln -sfn "$previous" "$base/current"
                cp "$release/old-unit" "$unit"
            else
                systemctl disable --now hoptown.service
                rm -f "$unit" "$base/current"
            fi
            systemctl daemon-reload
            if [[ -n $previous && $restart == yes ]]; then systemctl restart hoptown; fi
            nginx -t && systemctl reload nginx
        fi
        if [[ -n $release && ! $release -ef $base/current ]]; then rm -rf -- "$release"; fi
    fi
    exit "$rc"
}

address() {
    local value=$1
    if [[ -z $value && -n $previous ]]; then value=$(cat "$previous/host"); fi
    if [[ -z $value ]]; then
        value=$(curl -4fsS --max-time 8 https://api.ipify.org ||
                curl -4fsS --max-time 8 https://checkip.amazonaws.com) ||
            fail "Cannot detect IPv4. Supply --host YOUR_PUBLIC_IP."
        [[ $value =~ ^[0-9.]+$ ]] || fail "Invalid IPv4 lookup. Supply --host."
    fi
    host=${value,,}
    python3 -I - "$host" <<'PY' || fail "Use a public IPv4 address or a DNS name without scheme, path or port."
import ipaddress, re, sys
host = sys.argv[1]
if re.fullmatch(r'[0-9.]+', host):
    try:
        ip = ipaddress.IPv4Address(host)
    except ValueError:
        sys.exit(1)
    valid = ip.is_global and not ip.is_multicast and not ip.is_reserved
else:
    valid = (len(host) <= 240 and '.' in host and
             all(re.fullmatch(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?', s)
                 for s in host.split('.')))
sys.exit(0 if valid else 1)
PY
    echo "Deploying Hoptown for $host"
}

prepare() {
    [[ $EUID == 0 ]] || fail "Run with sudo bash or as root."
    source /etc/os-release
    case "$ID" in
        ubuntu) dpkg --compare-versions "$VERSION_ID" ge 22.04 || fail "Requires Ubuntu 22.04+" ;;
        debian) dpkg --compare-versions "$VERSION_ID" ge 12 || fail "Requires Debian 12+" ;;
        *) fail "Requires Ubuntu 22.04+ or Debian 12+" ;;
    esac
    [[ -d /run/systemd/system ]] || fail "Requires a running systemd."
    exec 9>/run/hoptown-install.lock
    flock -n 9 || fail "Another installer is running."
    if [[ -L $base/current ]]; then
        previous=$(readlink -f "$base/current")
        [[ $previous == "$base"/release.* && -f $previous/host && -f $unit ]] || fail "Unknown existing installation."
    elif [[ -e $base/current || -e $unit ]]; then
        fail "Existing Hoptown files conflict with installation."
    fi
    apt-get -o Acquire::Retries=3 update
    apt-get -o Acquire::Retries=3 install -y --no-install-recommends python3 python3-venv curl ca-certificates openssl iproute2
    # Debian's venv seeds its own pip. A missing system pip3 needn't block the game.
    apt-get -o Acquire::Retries=3 install -y --no-install-recommends python3-pip ||
        echo "System pip3 unavailable. Continuing with the isolated installer." >&2
    python3 -Ic 'import sys; sys.exit(sys.version_info < (3,10))' || fail "Requires Python 3.10+"
    address "$1"
    if [[ -e $site ]]; then
        grep -qx '# Managed by Hoptown' "$site" || fail "Unmanaged Nginx configuration at $site"
    elif [[ -n $previous ]]; then
        fail "Missing managed Nginx site."
    elif [[ -n $(ss -H -ltn 'sport = :80 or sport = :443') ]]; then
        fail "Ports 80 and 443 must be free on first install. No existing service was stopped."
    fi
    if [[ -z $previous && -n $(ss -H -ltn 'sport = :8765') ]]; then fail "Relay port 8765 is busy."; fi
    install -d -m 755 "$base"
    release=$(mktemp -d "$base/release.XXXXXXXX")
    echo "Downloading the game..."
    curl -fsSL --retry 3 https://codeload.github.com/TheArTT/TheArTT.github.io/tar.gz/refs/heads/main -o "$release/game.tar.gz"
    tar -xzf "$release/game.tar.gz" -C "$release" --strip-components=1 --no-same-owner
    cd "$release"
    [[ -s dist/game.js && -s room_server.py && -s deploy/hoptown.service ]] || fail "Incomplete game download."
    mkdir public
    mv index.html style.css dist assets fonts public/
    sed -i 's/<html /<html data-hoptown-relay /' public/index.html
    grep -q 'data-hoptown-relay' public/index.html || fail "Cannot configure game."
    printf '%s\n' "$host" >host
    printf 'ORIGIN=https://%s\n' "$host" >relay.env
    bash deploy/python.sh "$release"
    rm -f game.tar.gz
    chmod 755 "$release"
    sed "s/@HOST@/$host/g" deploy/nginx.conf >site.conf
}

certificate() {
    apt-get -o Acquire::Retries=3 install -y snapd
    systemctl enable --now snapd.socket
    timeout 180 snap wait system seed.loaded || fail "snapd did not initialize. Check systemctl status snapd."
    if [[ ! -x /snap/bin/certbot ]]; then snap install --classic certbot; fi
    local certbot=/snap/bin/certbot
    if ! dpkg --compare-versions "$("$certbot" --version | awk '{print $2}')" ge 5.4; then
        snap refresh certbot
    fi
    dpkg --compare-versions "$("$certbot" --version | awk '{print $2}')" ge 5.4 || fail "Certbot 5.4+ required."
    install -d /etc/nginx/conf.d /var/www/hoptown-acme
    # Keep a working HTTPS site live while validating a new address.
    if [[ ! -e $site || -z $previous ]]; then
        sed '/^# HTTPS/,$d' site.conf >"$site"
    elif [[ $(cat "$previous/host") != "$host" ]]; then
        cp "$site" old-site
        sed '/^# HTTPS/,$d' site.conf >> "$site"
    fi
    apt-get -o Acquire::Retries=3 install -y nginx
    nginx -t
    systemctl enable --now nginx
    systemctl reload nginx
    if command -v ufw >/dev/null && LC_ALL=C ufw status | grep '^Status: active' >/dev/null; then
        ufw allow 80/tcp
        ufw allow 443/tcp
    fi
    local -a names=(-d "$host")
    if [[ $host =~ ^[0-9.]+$ ]]; then names=(--ip-address "$host" --preferred-profile shortlived); fi
    echo "Requesting HTTPS certificate. Your provider must allow inbound TCP 80 and 443."
    "$certbot" certonly --non-interactive --agree-tos --keep-until-expiring \
        --webroot -w /var/www/hoptown-acme --cert-name "hoptown-$host" "${names[@]}" \
        --deploy-hook 'nginx -t && systemctl reload nginx' ||
        fail "Check DNS, public IP and inbound port 80, then rerun the installer."
    systemctl is-active --quiet snap.certbot.renew.timer || fail "Certbot renewal timer is inactive."
}

activate() {
    [[ -f old-site ]] || cp "$site" old-site
    if [[ -n $previous ]]; then cp "$unit" old-unit; fi
    switching=yes
    install -m 644 site.conf "$site"
    nginx -t
    install -m 644 deploy/hoptown.service "$unit"
    ln -s "$release" next
    mv -Tf next "$base/current"
    systemctl daemon-reload
    systemctl enable hoptown.service
    restart=yes
    systemctl restart hoptown.service
    systemctl reload nginx
    curl -fsS --retry 8 --retry-all-errors --retry-delay 1 --max-time 3 \
        --noproxy '*' --connect-to "$host:443:127.0.0.1:443" "https://$host/healthz" | grep -F 'Hoptown room relay is reachable.'
    curl -fsS --noproxy '*' --connect-to "$host:443:127.0.0.1:443" "https://$host/" | grep 'data-hoptown-relay' >/dev/null
    venv/bin/python -I deploy/check.py "$host"
    switching=no
    rm -f old-site old-unit
    if [[ -n $previous ]]; then rm -rf -- "$previous"; fi
    printf '\nHoptown is ready. Local HTTPS and two-player relay checks passed.\nPlay: https://%s/\nRelay: wss://%s/rooms\nHealth: https://%s/healthz\nRestart: sudo systemctl restart hoptown\nLogs: sudo journalctl -u hoptown -f\n' "$host" "$host" "$host"
}

main() {
    local host='' agree=no
    while (( $# )); do
        case "$1" in
            --host) host=${2:?Missing hostname or IP}; shift ;;
            --agree-tos) agree=yes ;;
            *) fail "Usage: bash install.sh --agree-tos [--host IP_OR_DOMAIN]" ;;
        esac
        shift
    done
    [[ $agree == yes ]] || fail "Pass --agree-tos to accept the Let's Encrypt Subscriber Agreement."
    trap cleanup EXIT
    prepare "$host"
    certificate
    activate
}

main "$@" </dev/null
