#!/usr/bin/env python3
"""Relay Hoptown room messages over WebSockets."""
import argparse
import asyncio
from http import HTTPStatus
import ipaddress
import json
from pathlib import Path
import re
import secrets
import ssl
import sys
import subprocess
from tempfile import TemporaryDirectory
from urllib.parse import parse_qs, urlsplit

from websockets.asyncio.server import broadcast, serve
from websockets.exceptions import ConnectionClosed

MAX_MESSAGE = 64 * 1024
MAX_BACKLOG = 256 * 1024


class RoomServer:
    def __init__(self, room_size, max_clients):
        self.rooms = {}
        self.room_size = room_size
        self.max_clients = max_clients
        self.clients = 0

    @staticmethod
    def deliver(peers, message):
        frame = json.dumps(message, separators=(",", ":"), allow_nan=False)
        ready = []
        for socket in peers:
            if socket.transport.get_write_buffer_size() > MAX_BACKLOG:
                socket.transport.abort()  # A stalled reader cannot block the room.
            else:
                ready.append(socket)
        broadcast(ready, frame)

    async def handle(self, socket):
        codes = parse_qs(urlsplit(socket.request.path).query).get("room", [])
        if len(codes) != 1 or not re.fullmatch(r"[A-Z0-9]{1,12}", codes[0]):
            await socket.close(1008, "Invalid room code")
            return
        code = codes[0]
        if self.clients >= self.max_clients or len(self.rooms.get(code, {})) >= self.room_size:
            await socket.close(1013, "Server or room is full")
            return

        room = self.rooms.setdefault(code, {})
        player = "W" + secrets.token_hex(12)
        self.deliver([socket], {"op": "welcome", "version": 1, "id": player, "peers": list(room)})
        self.deliver(room.values(), {"op": "join", "id": player})
        room[player] = socket
        self.clients += 1
        # The game sends movement snapshots frequently. Allow bursts but limit
        # traffic from clients that exceed the normal message rate.
        clock = asyncio.get_running_loop().time
        last = clock()
        tokens = 240
        try:
            async for raw in socket:
                now = clock()
                tokens = min(240, tokens + (now - last) * 120) - 1
                last = now
                if tokens < 0:
                    await socket.close(1008, "Message rate exceeded")
                    break
                if not isinstance(raw, str):
                    continue
                try:
                    msg = json.loads(raw)
                    if not isinstance(msg, dict):
                        continue
                    kind, target = msg.get("t"), msg.get("to")
                    if not isinstance(kind, str) or not re.fullmatch(r"[a-z0-9_]{1,24}", kind):
                        continue
                    if target is None:
                        peers = [peer for pid, peer in room.items() if pid != player]
                    elif isinstance(target, str) and target != player and target in room:
                        peers = [room[target]]
                    else:
                        continue
                    self.deliver(peers, {"op": "message", "from": player, "t": kind, "d": msg.get("d")})
                except (ValueError, RecursionError):
                    continue
        except ConnectionClosed:
            pass
        finally:
            del room[player]
            self.clients -= 1
            if room:
                self.deliver(room.values(), {"op": "leave", "id": player})
            else:
                del self.rooms[code]


def certificate_name(value):
    try:
        address = ipaddress.ip_address(value)
    except ValueError:
        label = r"[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?"
        if len(value) > 253 or not all(re.fullmatch(label, part) for part in value.split(".")):
            raise argparse.ArgumentTypeError("Use the server hostname or IP address without a scheme, port or path")
        return f"DNS:{value}", value
    if address.is_unspecified or getattr(address, "scope_id", None):
        raise argparse.ArgumentTypeError("Use the server address players will connect to, without a zone ID")
    return f"IP:{address}", f"[{address}]" if address.version == 6 else str(address)


def temporary_certificate(directory, san):
    ca = directory / "trust-ca.pem"
    ca_key = directory / "ca-key.pem"
    key = directory / "server-key.pem"
    csr = directory / "server.csr"
    cert = directory / "server.pem"
    extensions = directory / "server.ext"
    extensions.write_text(
        f"subjectAltName={san}\nbasicConstraints=critical,CA:FALSE\n"
        "keyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n",
        encoding="ascii",
    )
    subprocess.run([
        "openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "7",
        "-subj", "/CN=Hoptown Temporary Relay CA",
        "-addext", "basicConstraints=critical,CA:TRUE,pathlen:0",
        "-addext", "keyUsage=critical,keyCertSign,cRLSign",
        "-keyout", ca_key, "-out", ca,
    ], check=True, capture_output=True)
    subprocess.run([
        "openssl", "req", "-new", "-newkey", "rsa:2048", "-nodes",
        "-subj", "/CN=Hoptown Room Relay", "-keyout", key, "-out", csr,
    ], check=True, capture_output=True)
    subprocess.run([
        "openssl", "x509", "-req", "-in", csr, "-CA", ca, "-CAkey", ca_key,
        "-set_serial", f"0x{secrets.token_hex(16)}", "-days", "7",
        "-extfile", extensions, "-out", cert,
    ], check=True, capture_output=True)
    ca_key.unlink()
    return cert, key, ca


def health_check(connection, request):
    if request.path in ("/", "/healthz") and not request.headers.get_all("Upgrade"):
        return connection.respond(HTTPStatus.OK, "Hoptown room relay is reachable.\n")
    return None


class RelayTLS:
    def __init__(self, cert, key):
        self.files = Path(cert), Path(key)
        self.stamps = self.file_stamps()
        self.listener = self.load_context()
        self.current = self.listener
        self.listener.sni_callback = self.select_context

    def load_context(self):
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(*self.files)
        return context

    def file_stamps(self):
        # Follow Certbot's symlinks to detect a newly issued pair.
        return tuple((info.st_dev, info.st_ino, info.st_mtime_ns)
                     for info in (path.stat() for path in self.files))

    def select_context(self, connection, _hostname, _listener):
        # The callback also runs for clients connecting by IP without SNI.
        connection.context = self.current

    async def watch(self, interval=60):
        last_error = None
        while True:
            await asyncio.sleep(interval)
            try:
                stamps = self.file_stamps()
                if stamps != self.stamps:
                    self.current = self.load_context()
                    self.stamps = stamps
                    print("Relay TLS certificate reloaded.", flush=True)
                last_error = None
            except OSError as error:
                if str(error) != last_error:
                    print(f"Could not reload relay TLS certificate: {error}",
                          file=sys.stderr, flush=True)
                    last_error = str(error)


async def run(args, trust_ca=None):
    tls = RelayTLS(args.cert, args.key) if args.cert else None
    relay = RoomServer(args.room_size, args.max_clients)
    async with serve(
        relay.handle, args.host, args.port, ssl=tls.listener if tls else None, origins=args.origin,
        process_request=health_check,
        max_size=MAX_MESSAGE, max_queue=8, compression=None,
        open_timeout=10, ping_interval=20, ping_timeout=15, close_timeout=3,
    ):
        scheme = "wss" if tls else "ws"
        print(f"Hoptown room relay listening on {scheme}://{args.host}:{args.port}", flush=True)
        if trust_ca:
            print(f"Game server address: wss://{args.temporary_cert[1]}:{args.port}", flush=True)
            print(f"Browser check: https://{args.temporary_cert[1]}:{args.port}/healthz", flush=True)
            print(f"Client trust certificate: {trust_ca}", flush=True)
        if tls and not trust_ca:
            await tls.watch()
        else:
            await asyncio.Future()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--room-size", type=int, default=16)
    parser.add_argument("--max-clients", type=int, default=128)
    parser.add_argument("--origin", action="append", help="Allowed website origin. Repeat to allow multiple.")
    parser.add_argument("--cert", help="TLS certificate or full chain PEM")
    parser.add_argument("--key", help="TLS private key PEM")
    parser.add_argument("--temporary-cert", type=certificate_name, metavar="HOSTNAME_OR_IP",
                        help="Generate seven-day TLS credentials for the address players will use")
    args = parser.parse_args()
    if bool(args.cert) != bool(args.key):
        parser.error("--cert and --key must be supplied together")
    if args.temporary_cert and args.cert:
        parser.error("--temporary-cert cannot be combined with --cert or --key")
    if min(args.room_size, args.max_clients) < 1:
        parser.error("Client limits must be positive")
    try:
        if args.temporary_cert:
            with TemporaryDirectory(prefix="hoptown-tls-") as directory:
                args.cert, args.key, ca = temporary_certificate(Path(directory), args.temporary_cert[0])
                asyncio.run(run(args, ca))
        else:
            asyncio.run(run(args))
    except FileNotFoundError as error:
        if error.filename == "openssl":
            parser.exit(1, "Install OpenSSL to use --temporary-cert.\n")
        raise
    except subprocess.CalledProcessError as error:
        parser.exit(1, f"Could not generate temporary TLS credentials: {error.stderr.decode(errors='replace')}\n")
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
