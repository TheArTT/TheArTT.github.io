#!/usr/bin/env python3
"""Relay Hoptown room messages over WebSockets."""
import argparse
import asyncio
import json
import re
import secrets
import ssl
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


async def run(args):
    tls = None
    if args.cert:
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(args.cert, args.key)
    relay = RoomServer(args.room_size, args.max_clients)
    async with serve(
        relay.handle, args.host, args.port, ssl=tls, origins=args.origin,
        max_size=MAX_MESSAGE, max_queue=8, compression=None,
        open_timeout=10, ping_interval=20, ping_timeout=15, close_timeout=3,
    ):
        scheme = "wss" if tls else "ws"
        print(f"Hoptown room relay listening on {scheme}://{args.host}:{args.port}", flush=True)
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
    args = parser.parse_args()
    if bool(args.cert) != bool(args.key):
        parser.error("--cert and --key must be supplied together")
    if min(args.room_size, args.max_clients) < 1:
        parser.error("Client limits must be positive")
    try:
        asyncio.run(run(args))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
